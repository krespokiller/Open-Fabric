//! Calculations and Rate tables (§9.17, §9.18).

use super::eval::same;
use super::{Env, Run, legal};
use crate::db::{Res, Stop, refuse};
use crate::expr::ir::{Calc, Rate, RateKey, RateRow, RateRows, RecordKey, Step};
use crate::num::{self, Num, Round};
use crate::refusal::Refusal;
use crate::value::{T, Val};
use num_bigint::BigInt;
use num_traits::{Signed, Zero};
use std::cmp::Ordering;
use std::sync::Arc;

/// Days of a step `each_day` (§9.17).
const MAX_DAYS: i64 = 1000;

impl Run<'_> {
    pub fn calc(&self, c: &Calc, env: &Env) -> Res<Val> {
        // `None`: the amount is `null`, and stays so.
        let mut amount = Some(Num::zero());
        for (when, step) in &c.steps {
            if !self.holds(when.as_ref(), env)? {
                continue;
            }
            let part = self.step(step, amount.clone(), env)?;
            amount = amount.and(part);
        }
        legal(&T::Int, amount.map_or(Val::Null, Val::Num))
    }

    /// The amount after a step. The amount before is `None` when it was `null`.
    fn step(&self, step: &Step, before: Option<Num>, env: &Env) -> Res<Option<Num>> {
        let was = before.unwrap_or_else(Num::zero);
        let plus = |part: Option<Num>| part.map(|p| &was + p);
        Ok(match step {
            Step::Start(ex) => self.number(ex, env)?,
            Step::Add(ex) => plus(self.number(ex, env)?),
            Step::Percent(ex) => self.number(ex, env)?.map(|p| &was * (num::int(100) + p) / num::int(100)),
            Step::Times(f) => Some(&was * f),
            Step::AtLeast(ex) => Some(self.number(ex, env)?.map_or(was.clone(), |n| n.max(was.clone()))),
            Step::AtMost(ex) => Some(self.number(ex, env)?.map_or(was.clone(), |n| n.min(was.clone()))),
            Step::Round(how, to) => Some(num::round(&was, *how, to)),
            Step::Lines { items, of, quantity, prices } => {
                let items = match (self.eval(items, env)?, of) {
                    (Val::List(items), _) => items.to_vec(),
                    (Val::Ref(id), Some(ty)) => self.record(*ty, id)?.into_iter().collect(),
                    _ => Vec::new(),
                };
                let mut sum = Some(Num::zero());
                for item in items {
                    let env = Env { item: Some(item), ..env.clone() };
                    let quantity = self.number(quantity, &env)?;
                    let mut price = None;
                    for p in prices {
                        price = self.number(p, &env)?;
                        if price.is_some() {
                            break;
                        }
                    }
                    sum = match (sum, quantity, price) {
                        (Some(s), Some(q), Some(p)) => Some(s + q * p),
                        _ => None,
                    };
                }
                plus(sum)
            }
            Step::Time { from, to, unit, up, rate } => {
                let (from, to) = (self.eval(from, env)?, self.eval(to, env)?);
                let units = self.elapsed(&from, &to, *unit, *up);
                plus(self.number(rate, env)?.and_then(|r| units.map(|u| r * num::int(u))))
            }
            Step::Length { length, per, up, rate } => {
                let units = self.number(length, env)?.map(|n| {
                    if n.is_negative() { Num::zero() } else { num::round(&(n / num::int(*per)), if *up { Round::Up } else { Round::Down }, &BigInt::from(1)) }
                });
                plus(self.number(rate, env)?.and_then(|r| units.map(|u| r * u)))
            }
            Step::EachDay { from, to, rate } => {
                let (Some(from), Some(to)) = (self.eval(from, env)?.as_day(), self.eval(to, env)?.as_day()) else { return Ok(None) };
                if to - from > MAX_DAYS {
                    return refuse("too_many");
                }
                let mut sum = Some(Num::zero());
                for d in from..to {
                    let v = self.rate(rate, &Env { period: Some(d), ..env.clone() })?;
                    sum = match (sum, v) {
                        (Some(s), Val::Num(n)) => Some(s + n),
                        _ => None,
                    };
                }
                plus(sum)
            }
        })
    }

    // ---- Rate tables.

    pub fn rate(&self, r: &Rate, env: &Env) -> Res<Val> {
        let mut keys = Vec::with_capacity(r.reads.len());
        for ex in &r.reads {
            keys.push(self.eval(ex, env)?);
        }
        let day = if r.by_period { env.period.unwrap_or(self.today) } else { self.today };
        let rows: Arc<Vec<RateRow>>;
        let rows: &[RateRow] = match &r.rows {
            RateRows::List(rows) => rows,
            RateRows::Records(t) => {
                rows = self.rate_rows(t)?;
                &rows
            }
        };
        let band = rows.first().and_then(|r| r.keys.iter().position(|k| matches!(k, RateKey::Band(..))));
        let valid = rows.iter().filter(|row| row.valid_from.is_none_or(|from| from <= day));
        let found = if r.graduated {
            band.and_then(|band| graduated(valid.collect(), &keys, band))
        } else {
            valid.filter(|row| row.keys.iter().zip(&keys).all(|(k, v)| matches(k, v))).max_by_key(|row| row.valid_from).map(|row| row.value.clone())
        };
        let v = match (found, &r.missing) {
            (Some(v), _) => v,
            (None, Some(v)) => v.clone(),
            (None, None) => return Err(Stop::Refuse(Refusal::of("rate_missing", &r.spec))),
        };
        legal(&r.gives, v)
    }

    /// The records of a type as rows of a Rate table.
    pub fn rate_rows(&self, t: &Arc<crate::expr::ir::RateRecords>) -> Res<Arc<Vec<RateRow>>> {
        let which = Arc::as_ptr(t) as usize;
        if let Some(rows) = self.s.seen.borrow().rates.get(&which) {
            return Ok(rows.clone());
        }
        let sql = format!("SELECT {} FROM {}", self.columns(t.ty), self.ty(t.ty).table);
        let records = self.records(t.ty, &self.db.query(&sql, &[])?)?;
        let rows: Arc<Vec<RateRow>> = Arc::new(records.iter().map(|r| rate_row(t, r)).collect());
        self.s.seen.borrow_mut().rates.insert(which, rows.clone());
        Ok(rows)
    }
}

pub fn rate_row(t: &crate::expr::ir::RateRecords, r: &crate::value::Rec) -> RateRow {
    let key = |k: &RecordKey| match k {
        RecordKey::Exact(f) => RateKey::Exact(r.vals[*f].clone()),
        RecordKey::Band(from, to) => RateKey::Band(r.vals[*from].clone(), r.vals[*to].clone()),
    };
    RateRow { keys: t.keys.iter().map(key).collect(), value: r.vals[t.value].clone(), valid_from: t.valid_from.and_then(|f| r.vals[f].as_day()) }
}

fn matches(k: &RateKey, v: &Val) -> bool {
    match k {
        RateKey::Exact(x) => same(x, v),
        RateKey::Band(from, to) => {
            matches!(from.compare(v), Some(Ordering::Less | Ordering::Equal)) && (to.is_null() || v.compare(to) == Some(Ordering::Less))
        }
    }
}

/// The sum over the bands from 0 to the value of the only band key. `None`: missing.
fn graduated(valid: Vec<&RateRow>, keys: &[Val], band: usize) -> Option<Val> {
    let end = keys[band].as_num().filter(|n| !n.is_negative())?;
    if end.is_zero() {
        return Some(Val::int(0));
    }
    let fits = |row: &&RateRow| row.keys.iter().zip(keys).all(|(k, v)| matches!(k, RateKey::Band(..)) || matches(k, v));
    let rows: Vec<&RateRow> = valid.into_iter().filter(fits).collect();
    let latest = rows.iter().map(|r| r.valid_from).max()?;
    let mut bands: Vec<(Num, Option<Num>, Num)> = Vec::new();
    for row in rows.into_iter().filter(|r| r.valid_from == latest) {
        if let RateKey::Band(Val::Num(from), to) = &row.keys[band] {
            bands.push((from.clone(), to.as_num().cloned(), row.value.as_num()?.clone()));
        }
    }
    bands.sort();
    let (mut at, mut sum) = (Num::zero(), Num::zero());
    for (from, to, value) in bands {
        let from = from.max(Num::zero());
        let to = to.map_or(end.clone(), |t| t.min(end.clone()));
        if to <= from {
            continue;
        }
        if from > at {
            return None;
        }
        sum += (&to - &from) * value;
        at = to;
    }
    (at >= *end).then_some(Val::Num(sum))
}
