//! Finds, sorts and counts the records that a filter lets through (§9.11, §9.23).

use super::eval::same;
use super::{Env, Run, legal};
use crate::db::{P, Res, Stop, cast, param_as};
use crate::expr::ir::{Ex, Fold, SortKey, Src, Tally};
use crate::model::{CREATED, ID};
use crate::num::Num;
use crate::sql::{Bit, Cond, Filter, column, literal};
use crate::value::{R, T, TyId, Val};
use num_traits::Zero;
use std::cmp::Ordering;
use std::collections::HashMap;

/// The end of a query and its parameters: ` AND …`.
#[derive(Default)]
pub struct Where {
    pub sql: String,
    pub params: Vec<P>,
    /// The SQL alone decides.
    pub exact: bool,
}

impl Run<'_> {
    /// Adds what PostgreSQL can decide of a filter.
    pub fn narrow(&self, w: &mut Where, f: &Filter, env: &Env) -> Res<()> {
        let done = match &f.cond {
            Some(c) => self.bind(w, c, env)? && c.exact,
            None => false,
        };
        w.exact &= done;
        Ok(())
    }
    /// If a value cannot be worked out before the query, or has no form there, the engine decides alone.
    fn bind(&self, w: &mut Where, c: &Cond, env: &Env) -> Res<bool> {
        let (mut sql, mut params) = (String::new(), Vec::new());
        for bit in &c.bits {
            match bit {
                Bit::Sql(s) => sql.push_str(s),
                Bit::Param(ex, pg_type) => {
                    let v = match self.eval(ex, env) {
                        Ok(v) => v,
                        Err(Stop::Refuse(_)) => return Ok(false),
                        Err(other) => return Err(other),
                    };
                    let Some(p) = param_as(&v, pg_type) else { return Ok(false) };
                    params.push(p);
                    sql.push_str(&cast(w.params.len() + params.len(), pg_type));
                }
            }
        }
        w.sql.push_str(" AND ");
        w.sql.push_str(&sql);
        w.params.extend(params);
        Ok(true)
    }

    /// All records of a type that satisfy a filter, in order of id. `env` holds the names of the place.
    pub fn all(&self, ty: TyId, filter: Option<&Filter>, env: &Env) -> Res<Vec<R>> {
        let mut w = Where { exact: true, ..Where::default() };
        if let Some(f) = filter {
            self.narrow(&mut w, f, env)?;
        }
        let sql = format!("SELECT {} FROM {} WHERE true{} ORDER BY id", self.columns(ty), self.ty(ty).table, w.sql);
        let found = self.records(ty, &self.db.query(&sql, &w.params)?)?;
        match filter {
            Some(f) if !w.exact => self.sift(found, f, env),
            _ => Ok(found),
        }
    }
    pub fn sift(&self, found: Vec<R>, f: &Filter, env: &Env) -> Res<Vec<R>> {
        let mut all = Vec::with_capacity(found.len());
        for r in found {
            if self.is_true(&f.ex, &Env { row: Some(r.clone()), ..env.clone() })? {
                all.push(r);
            }
        }
        Ok(all)
    }

    // ---- Tallies.

    pub fn tally(&self, t: &Tally, place: &Env) -> Res<Val> {
        let env = Env { outer: place.row.clone(), row: None, item: None, ..place.clone() };
        let v = match t.fold {
            Fold::First | Fold::Last => {
                let found = self.all(t.over, t.filter.as_ref(), &env)?;
                self.extreme(found, &t.order, t.fold == Fold::Last)?.map_or(Val::Null, |r| Val::Ref(r.id()))
            }
            _ => {
                if let Some(v) = self.fold_in_database(t, &env)? {
                    return legal(&t.t, v);
                }
                let found = self.all(t.over, t.filter.as_ref(), &env)?;
                self.fold(&found, t.fold, t.field)?
            }
        };
        legal(&t.t, v)
    }

    /// Lets PostgreSQL count and add if the filter is exact and the field is stored.
    fn fold_in_database(&self, t: &Tally, env: &Env) -> Res<Option<Val>> {
        let field = t.field.map(|f| self.m.field(t.over, f));
        if field.is_some_and(|f| !f.is_column() || matches!(f.ty(), T::Dur | T::Choices(_) | T::List(_))) {
            return Ok(None);
        }
        let mut w = Where { exact: true, ..Where::default() };
        if let Some(f) = &t.filter {
            self.narrow(&mut w, f, env)?;
        }
        if !w.exact {
            return Ok(None);
        }
        let c = field.map(|f| column(&f.name)).unwrap_or_default();
        let (what, result) = match t.fold {
            Fold::Count => ("count(*)".to_string(), T::Int),
            Fold::CountDistinct => (format!("count(DISTINCT {c})"), T::Int),
            Fold::Sum => (format!("coalesce(sum({c}), 0)::text"), T::Dec),
            Fold::Min | Fold::Max => {
                let f = if t.fold == Fold::Min { "min" } else { "max" };
                match &t.t {
                    T::Dec => (format!("{f}({c})::text"), T::Dec),
                    other => (format!("{f}({c})"), other.clone()),
                }
            }
            Fold::First | Fold::Last => return Ok(None),
        };
        let sql = format!("SELECT {what} FROM {} WHERE true{}", self.ty(t.over).table, w.sql);
        self.db.first(&sql, &w.params)?.map(|r| r.value(0, &result)).transpose()
    }

    /// `count`, `count_distinct`, `sum`, `min` and `max` over records in hand.
    pub fn fold(&self, found: &[R], fold: Fold, field: Option<usize>) -> Res<Val> {
        let Some(f) = field.filter(|_| fold != Fold::Count) else { return Ok(count(found.len())) };
        let mut vals = Vec::with_capacity(found.len());
        for r in found {
            let v = self.field(r, f)?;
            if !v.is_null() {
                vals.push(v);
            }
        }
        Ok(match fold {
            Fold::Sum => Val::Num(vals.iter().filter_map(Val::as_num).fold(Num::zero(), |a, b| a + b)),
            Fold::Min | Fold::Max => {
                let want = if fold == Fold::Max { Ordering::Greater } else { Ordering::Less };
                vals.into_iter().reduce(|a, b| if b.compare(&a) == Some(want) { b } else { a }).unwrap_or(Val::Null)
            }
            _ => {
                let mut different: Vec<Val> = Vec::new();
                if vals.iter().all(|v| matches!(v, Val::Dur(_) | Val::Words(_) | Val::Bool(_))) {
                    for v in vals {
                        if !different.iter().any(|d| *d == v || same(d, &v)) {
                            different.push(v);
                        }
                    }
                    return Ok(count(different.len()));
                }
                let mut keys: Vec<String> = vals.iter().map(|v| v.to_json().to_string()).collect();
                keys.sort_unstable();
                keys.dedup();
                count(keys.len())
            }
        })
    }

    // ---- Sorting.

    /// The one that is first, or last as `last` of a Tally understands it.
    pub fn extreme(&self, found: Vec<R>, order: &[SortKey], last: bool) -> Res<Option<R>> {
        if found.len() < 2 {
            return Ok(found.into_iter().next());
        }
        Ok(self.sorted_by(found, order, last)?.into_iter().next())
    }
    pub fn sorted(&self, found: Vec<R>, order: &[SortKey]) -> Res<Vec<R>> {
        self.sorted_by(found, order, false)
    }

    /// `turned`: the whole order is turned round, with the tie by id, but `null` still comes last.
    fn sorted_by(&self, found: Vec<R>, order: &[SortKey], turned: bool) -> Res<Vec<R>> {
        let mut all = Vec::with_capacity(found.len());
        for r in found {
            let env = Env::row(&r);
            let mut keys = Vec::with_capacity(order.len());
            for k in order {
                keys.push(rank(self.eval(&k.ex, &env)?, &k.t));
            }
            all.push((keys, r));
        }
        for (i, k) in order.iter().enumerate() {
            if matches!(k.t, T::Text | T::Words(_)) {
                self.rank_texts(&mut all, i)?;
            }
        }
        all.sort_by(|(a, x), (b, y)| {
            for (i, k) in order.iter().enumerate() {
                let o = match (a[i].is_null(), b[i].is_null()) {
                    (true, true) => Ordering::Equal,
                    (true, false) => Ordering::Greater,
                    (false, true) => Ordering::Less,
                    _ => {
                        let o = a[i].compare(&b[i]).unwrap_or(Ordering::Equal);
                        if k.desc != turned { o.reverse() } else { o }
                    }
                };
                if o.is_ne() {
                    return o;
                }
            }
            if turned { y.id().cmp(&x.id()) } else { x.id().cmp(&y.id()) }
        });
        Ok(all.into_iter().map(|x| x.1).collect())
    }

    /// Puts in the place of each text its rank in the collation of the sheet, which only PostgreSQL knows.
    fn rank_texts(&self, all: &mut [(Vec<Val>, R)], i: usize) -> Res<()> {
        let mut texts: Vec<String> = all.iter().filter_map(|(k, _)| k[i].as_str().map(String::from)).collect();
        texts.sort_unstable();
        texts.dedup();
        if texts.is_empty() {
            return Ok(());
        }
        let sql = "SELECT t, dense_rank() OVER (ORDER BY t COLLATE engine.sorted) FROM unnest($1::text[]) AS t";
        let mut ranks: HashMap<String, i64> = HashMap::new();
        for row in self.db.query(sql, &[P::Texts(texts)])? {
            ranks.insert(row.text(0)?.unwrap_or_default(), row.id(1)?);
        }
        for (keys, _) in all {
            let rank = keys[i].as_str().and_then(|s| ranks.get(s).copied());
            keys[i] = rank.map_or(Val::Null, Val::int);
        }
        Ok(())
    }

    /// ` ORDER BY …` if PostgreSQL can sort so: only stored fields of the record itself.
    pub fn order_in_database(&self, ty: TyId, order: &[SortKey]) -> Option<String> {
        let mut parts = Vec::new();
        for k in order {
            let Ex::Get(Src::Row, f) = &k.ex else { return None };
            let field = self.m.field(ty, *f);
            if !field.is_column() {
                return None;
            }
            let c = column(&field.name);
            let c = match &k.t {
                _ if *f == CREATED => "id".to_string(),
                T::Text => format!("{c} COLLATE engine.sorted"),
                T::Choice(options) => format!("array_position(ARRAY[{}]::text[], {c})", options.iter().map(|o| literal(o)).collect::<Vec<_>>().join(", ")),
                _ => c,
            };
            parts.push(format!("{c} {} NULLS LAST", if k.desc { "DESC" } else { "ASC" }));
            if *f == ID || *f == CREATED {
                break;
            }
        }
        parts.push("id".into());
        Some(format!(" ORDER BY {}", parts.join(", ")))
    }
}

pub fn count(n: usize) -> Val {
    Val::int(i64::try_from(n).unwrap_or(i64::MAX))
}

/// A `choice` sorts by its rank; everything else by itself, and texts later.
fn rank(v: Val, t: &T) -> Val {
    match (t, v.as_str()) {
        (T::Choice(options), Some(w)) => options.iter().position(|o| o == w).map_or(Val::Null, count),
        _ => v,
    }
}
