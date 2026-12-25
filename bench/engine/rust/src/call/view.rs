//! Views (§9.23).

use super::input::Given;
use crate::db::{P, Res, refuse};
use crate::expr::ir::{Fold, SortKey};
use crate::json::Json;
use crate::model::{Part, Piece, Shape, View};
use crate::run::select::{Where, count};
use crate::run::{Env, Run, legal};
use crate::value::{R, T, TyId, Val};

impl Run<'_> {
    /// `pages`: the page asked for in each part that has pages, in the order of the parts.
    pub fn view(&self, v: &View, given: &Given, pages: &[i64]) -> Res<Json> {
        let input: R = std::sync::Arc::new(given.rec.clone());
        let env = Env { input: Some(input.clone()), ..Env::default() };
        let mut pages = pages.iter();
        let mut all = Vec::with_capacity(v.parts.len());
        for (name, part) in &v.parts {
            let value = match part {
                Part::One { ty, find, shape } => {
                    let values = self.find_values(*ty, find, &input)?;
                    match self.found(*ty, &values)? {
                        Some(r) if self.in_reach(*ty, r.id())? => self.shown(shape, &[r])?.pop().unwrap_or(Json::Null),
                        _ => return refuse("not_found"),
                    }
                }
                Part::List { ty, pieces, latest, sort, shape, page } => {
                    let page = page.as_ref().map(|(size, _)| (*size, pages.next().copied().unwrap_or(1)));
                    let rows = self.rows(*ty, &sent(pieces, self, given), latest.as_ref(), sort, page, &env)?;
                    Json::Arr(self.shown(shape, &rows)?)
                }
                Part::Total { ty, pieces, fold, field } => {
                    let found = self.reached(*ty, &sent(pieces, self, given), &env)?;
                    let t = match (fold, field) {
                        (Fold::Count | Fold::CountDistinct, _) | (_, None) => T::Int,
                        (_, Some(f)) => self.m.field(*ty, *f).ty().clone(),
                    };
                    let v = if *fold == Fold::Count { count(found.len()) } else { self.fold(&found, *fold, *field)? };
                    legal(&t, v)?.to_json()
                }
            };
            if v.single {
                return Ok(value);
            }
            all.push((name.clone(), value));
        }
        Ok(Json::Obj(all))
    }

    fn shown(&self, shape: &Shape, rows: &[R]) -> Res<Vec<Json>> {
        self.prefetch(shape, rows)?;
        rows.iter().map(|r| self.masked(&self.out(shape, r, None)?)).collect()
    }

    /// The rows in reach that satisfy all these pieces.
    fn reached(&self, ty: TyId, pieces: &[&Piece], env: &Env) -> Res<Vec<R>> {
        let mut w = Where { exact: true, ..Where::default() };
        for p in pieces {
            self.narrow(&mut w, &p.filter, env)?;
        }
        let mut found = self.reachable(ty, &w.sql, w.params)?;
        if !w.exact {
            for p in pieces {
                found = self.sift(found, &p.filter, env)?;
            }
        }
        Ok(found)
    }

    fn rows(&self, ty: TyId, pieces: &[&Piece], latest: Option<&(Vec<SortKey>, Vec<SortKey>)>, sort: &[SortKey], page: Option<(usize, i64)>, env: &Env) -> Res<Vec<R>> {
        if let Some((by, order)) = latest {
            let mut found = self.latest(self.reached(ty, &[], env)?, by, order)?;
            for p in pieces {
                found = self.sift(found, &p.filter, env)?;
            }
            return Ok(cut(self.sorted(found, sort)?, page));
        }
        if let Some(page) = page {
            if let Some(rows) = self.page_in_database(ty, pieces, sort, page, env)? {
                return Ok(rows);
            }
        }
        Ok(cut(self.sorted(self.reached(ty, pieces, env)?, sort)?, page))
    }

    /// One page read alone, if PostgreSQL can decide everything about it: the reach, the filter and the order.
    fn page_in_database(&self, ty: TyId, pieces: &[&Piece], sort: &[SortKey], (size, page): (usize, i64), env: &Env) -> Res<Option<Vec<R>>> {
        let (Some(rules), Some(order)) = (self.reach_rules(ty), self.order_in_database(ty, sort)) else { return Ok(None) };
        if rules.len() > 1 {
            return Ok(None);
        }
        let mut w = Where { exact: true, ..Where::default() };
        for f in rules.into_iter().chain(pieces.iter().map(|p| &p.filter)) {
            self.narrow(&mut w, f, env)?;
        }
        if !w.exact {
            return Ok(None);
        }
        let size = i64::try_from(size).unwrap_or(i64::MAX);
        w.params.extend([P::Int(size), P::Int((page - 1).saturating_mul(size))]);
        let n = w.params.len();
        let sql = format!("{}{order} LIMIT ${}::bigint OFFSET ${n}::bigint", w.sql, n - 1);
        self.reachable(ty, &sql, w.params).map(Some)
    }

    /// Of each group with equal `by` only the last in `order`.
    fn latest(&self, found: Vec<R>, by: &[SortKey], order: &[SortKey]) -> Res<Vec<R>> {
        let mut groups: Vec<Vec<R>> = Vec::new();
        let mut index = std::collections::HashMap::new();
        for r in found {
            let mut key = String::new();
            for k in by {
                let v = self.eval(&k.ex, &Env::row(&r))?;
                // Durations are equal by their length, not by their text.
                let v = if let Val::Dur(d) = v { Val::int(d.nominal()) } else { v };
                key.push_str(&v.to_json().to_string());
                key.push(',');
            }
            let g = *index.entry(key).or_insert_with(|| {
                groups.push(Vec::new());
                groups.len() - 1
            });
            groups[g].push(r);
        }
        let mut all = Vec::with_capacity(groups.len());
        for g in groups {
            all.extend(self.extreme(g, order, true)?);
        }
        Ok(all)
    }
}

/// A piece that names a parameter that was not sent, and that has no default, does not filter.
fn sent<'p>(pieces: &'p [Piece], run: &Run, given: &Given) -> Vec<&'p Piece> {
    let is_there = |f: &usize| given.sent[*f] || !run.m.field(given.rec.ty, *f).default.is_null();
    pieces.iter().filter(|p| p.params.iter().all(is_there)).collect()
}

fn cut(rows: Vec<R>, page: Option<(usize, i64)>) -> Vec<R> {
    let Some((size, page)) = page else { return rows };
    let skip = usize::try_from(page - 1).unwrap_or(usize::MAX).saturating_mul(size);
    rows.into_iter().skip(skip).take(size).collect()
}
