//! Works out expressions (§5). Exact numbers, left to right, `null` as the norm says.

use super::{Env, Run, legal};
use crate::db::{Res, fault, refuse};
use crate::expr::ir::{Ex, Src};
use crate::expr::parse::Op;
use crate::model::Source;
use crate::num::{self, Num};
use crate::time::{self, Duration, Unit};
use crate::value::{R, T, Val};
use std::cmp::Ordering;

const WEEKDAYS: [&str; 7] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
/// The argument of `minutes`, `hours`, `days` and `months` (§3.4).
const MAX_DURATION: i64 = 999_999_999;

pub fn day_value(d: i64) -> Res<Val> {
    if time::day_ok(d) { Ok(Val::Day(d)) } else { refuse("overflow") }
}
pub fn time_value(t: i64) -> Res<Val> {
    if time::time_ok(t) { Ok(Val::Time(t)) } else { refuse("overflow") }
}

/// Two values that an exact key, `=` or a group takes as the same. `null` is never equal to anything.
pub fn same(a: &Val, b: &Val) -> bool {
    a.compare(b) == Some(Ordering::Equal)
}

fn holds(op: Op, rank: Option<&Vec<String>>, a: &Val, b: &Val) -> bool {
    if a.is_null() || b.is_null() {
        return op == Op::Ne && a.is_null() != b.is_null();
    }
    let order = match (rank, a.as_str(), b.as_str()) {
        (Some(words), Some(a), Some(b)) => {
            let rank = |w: &str| words.iter().position(|o| o == w);
            rank(a).cmp(&rank(b))
        }
        _ => match a.compare(b) {
            Some(o) => o,
            None => return op == Op::Ne,
        },
    };
    match op {
        Op::Eq => order.is_eq(),
        Op::Ne => order.is_ne(),
        Op::Lt => order.is_lt(),
        Op::Le => order.is_le(),
        Op::Gt => order.is_gt(),
        Op::Ge => order.is_ge(),
    }
}

impl Run<'_> {
    pub fn is_true(&self, ex: &Ex, env: &Env) -> Res<bool> {
        Ok(self.eval(ex, env)?.is_true())
    }
    pub fn holds(&self, ex: Option<&Ex>, env: &Env) -> Res<bool> {
        ex.map_or(Ok(true), |ex| self.is_true(ex, env))
    }
    pub fn number(&self, ex: &Ex, env: &Env) -> Res<Option<Num>> {
        Ok(match self.eval(ex, env)? {
            Val::Num(n) => Some(n),
            _ => None,
        })
    }

    fn two_numbers(&self, a: &Ex, b: &Ex, env: &Env, f: impl FnOnce(Num, Num) -> Num) -> Res<Val> {
        let (a, b) = (self.number(a, env)?, self.number(b, env)?);
        Ok(match (a, b) {
            (Some(a), Some(b)) => Val::Num(f(a, b)),
            _ => Val::Null,
        })
    }

    pub fn eval(&self, ex: &Ex, env: &Env) -> Res<Val> {
        Ok(match ex {
            Ex::Lit(v) => v.clone(),
            Ex::Now => Val::Time(self.now),
            Ex::Today => Val::Day(self.today),
            Ex::Period => env.period.map_or(Val::Null, Val::Day),
            Ex::CodeMatches => Val::Bool(env.code_matches),
            Ex::ActorId => self.caller.id.map_or(Val::Null, Val::Ref),
            Ex::ActorRole => self.caller.role.as_deref().map_or(Val::Null, Val::text),
            Ex::IsAdmin => Val::Bool(self.caller.is_admin()),
            Ex::Get(src, f) => return self.get(src, *f, env),
            Ex::Not(a) => Val::Bool(!self.is_true(a, env)?),
            Ex::And(a, b) => Val::Bool(self.is_true(a, env)? && self.is_true(b, env)?),
            Ex::Or(a, b) => Val::Bool(self.is_true(a, env)? || self.is_true(b, env)?),
            Ex::Cmp(op, rank, a, b) => {
                let (a, b) = (self.eval(a, env)?, self.eval(b, env)?);
                Val::Bool(holds(*op, rank.as_deref(), &a, &b))
            }
            Ex::IsNull(a, is) => Val::Bool(self.eval(a, env)?.is_null() == *is),
            Ex::In(a, all) => {
                let a = self.eval(a, env)?;
                Val::Bool(all.iter().any(|v| same(&a, v)))
            }
            Ex::Add(a, b) => self.two_numbers(a, b, env, |a, b| a + b)?,
            Ex::Sub(a, b) => self.two_numbers(a, b, env, |a, b| a - b)?,
            Ex::Mul(a, b) => self.two_numbers(a, b, env, |a, b| a * b)?,
            Ex::Div(a, n) => self.number(a, env)?.map_or(Val::Null, |a| Val::Num(a / n)),
            Ex::Shift(a, b, minus) => {
                let (a, b) = (self.eval(a, env)?, self.eval(b, env)?);
                let Val::Dur(d) = b else { return Ok(Val::Null) };
                return self.shift(&a, if *minus { d.neg() } else { d });
            }
            Ex::If(c, a, b) => return self.eval(if self.is_true(c, env)? { a } else { b }, env),
            Ex::Coalesce(all) => {
                for x in all {
                    let v = self.eval(x, env)?;
                    if !v.is_null() {
                        return Ok(v);
                    }
                }
                Val::Null
            }
            Ex::Extreme(all, max) => {
                let mut best: Option<Val> = None;
                let mut null = false;
                for x in all {
                    let v = self.eval(x, env)?;
                    null |= v.is_null();
                    let better = best.as_ref().is_none_or(|b| v.compare(b) == Some(if *max { Ordering::Greater } else { Ordering::Less }));
                    if better {
                        best = Some(v);
                    }
                }
                if null { Val::Null } else { best.unwrap_or(Val::Null) }
            }
            Ex::HasAny(a, b) | Ex::HasAll(a, b) => {
                let (Val::Words(s), Val::Words(t)) = (self.eval(a, env)?, self.eval(b, env)?) else { return Ok(Val::Bool(false)) };
                Val::Bool(if matches!(ex, Ex::HasAny(..)) { t.iter().any(|w| s.contains(w)) } else { t.iter().all(|w| s.contains(w)) })
            }
            Ex::Size(a) => match self.eval(a, env)? {
                Val::Words(w) => Val::int(i64::try_from(w.len()).unwrap_or(i64::MAX)),
                _ => Val::Null,
            },
            Ex::DayOf(a) => self.day_of(a, env)?.map_or(Val::Null, Val::Day),
            Ex::MonthOf(a) => self.day_of(a, env)?.map_or(Val::Null, |d| Val::Month(time::month_of(d))),
            Ex::YearOf(a) => self.day_of(a, env)?.map_or(Val::Null, |d| Val::int(time::civil(d).0)),
            Ex::WeekdayOf(a) => {
                let Some(d) = self.day_of(a, env)? else { return Ok(Val::Null) };
                Val::text(WEEKDAYS[usize::try_from(time::weekday(d)).unwrap_or(0)])
            }
            Ex::StartOf(unit, a) => return self.start_of(*unit, &self.eval(a, env)?),
            Ex::MakeDur(unit, n) => {
                let Some(n) = self.number(n, env)? else { return Ok(Val::Null) };
                match num::to_i64(&n).filter(|n| n.abs() <= MAX_DURATION) {
                    Some(n) => Val::Dur(Duration { n, unit: *unit }),
                    None => return refuse("overflow"),
                }
            }
            Ex::Elapsed { from, to, unit, up } => {
                let (a, b) = (self.eval(from, env)?, self.eval(to, env)?);
                self.elapsed(&a, &b, *unit, *up).map_or(Val::Null, Val::int)
            }
            Ex::NextOpen(c, t) => {
                let of = self.calendar_of(c, env)?;
                let t = self.eval(t, env)?;
                return self.next_open(c.calendar, of, &t);
            }
            Ex::OpenDays(c, a, b) => {
                let of = self.calendar_of(c, env)?;
                let (a, b) = (self.day_of(a, env)?, self.day_of(b, env)?);
                match (a, b) {
                    (Some(a), Some(b)) => Val::int(self.open_days(c.calendar, of, a, b)?),
                    _ => Val::Null,
                }
            }
            Ex::Calc(c) => return self.calc(c, env),
            Ex::Rate(r) => return self.rate(r, env),
            Ex::Tally(t) => return self.tally(t, env),
            Ex::Balance(b, x) => match self.eval(x, env)?.as_ref() {
                Some(id) => return legal(&T::Int, Val::Num(self.balance(*b, id)?)),
                None => Val::Null,
            },
            Ex::Account(a, x, field) => match self.eval(x, env)?.as_ref() {
                Some(id) => return legal(&T::Int, self.cover(*a, id)?.number(*field)),
                None => Val::Null,
            },
            Ex::Prior { list, key, value, give } => {
                let list = self.eval(list, env)?;
                let value = self.eval(value, env)?;
                let Val::List(items) = list else { return Ok(Val::Null) };
                match items.iter().find(|i| same(&i.vals[*key], &value)) {
                    Some(i) => return self.field(i, *give),
                    None => Val::Null,
                }
            }
        })
    }

    fn shift(&self, v: &Val, d: Duration) -> Res<Val> {
        match v {
            Val::Time(t) => time_value(self.m.zone.add(*t, d)),
            Val::Day(day) => time::add_to_day(*day, d).map_or(Ok(Val::Null), day_value),
            _ => Ok(Val::Null),
        }
    }
    /// A day or an instant with a duration, for the mechanisms that move the ends of a stretch.
    pub fn moved(&self, v: &Val, d: Duration) -> Res<Val> {
        self.shift(v, d)
    }

    pub fn local_day(&self, v: &Val) -> Option<i64> {
        match v {
            Val::Day(d) => Some(*d),
            Val::Time(t) => Some(self.m.zone.day(*t)),
            _ => None,
        }
    }
    fn day_of(&self, ex: &Ex, env: &Env) -> Res<Option<i64>> {
        Ok(self.local_day(&self.eval(ex, env)?))
    }

    fn start_of(&self, unit: Unit, v: &Val) -> Res<Val> {
        if let Val::Num(year) = v {
            let year = num::to_i64(year).filter(|y| (1900..=2999).contains(y));
            return year.map_or_else(|| refuse("overflow"), |y| Ok(Val::Day(time::from_civil(y, 1, 1))));
        }
        let Some(d) = self.local_day(v) else { return Ok(Val::Null) };
        day_value(match unit {
            Unit::Week => d - time::weekday(d),
            Unit::Month => time::month_start(time::month_of(d)),
            _ => time::from_civil(time::civil(d).0, 1, 1),
        })
    }

    pub fn elapsed(&self, a: &Val, b: &Val, unit: Unit, up: bool) -> Option<i64> {
        match (a, b) {
            (Val::Time(a), Val::Time(b)) => Some(self.m.zone.elapsed(*a, *b, unit, up)),
            (Val::Day(a), Val::Day(b)) => Some(time::elapsed_days(*a, *b, unit, up)),
            _ => None,
        }
    }

    // ---- Paths.

    fn get(&self, src: &Src, f: usize, env: &Env) -> Res<Val> {
        let of = match src {
            Src::Rec => &env.rec,
            Src::New => &env.new,
            Src::Row => &env.row,
            Src::Outer => &env.outer,
            Src::Item => &env.item,
            Src::Input => &env.input,
            Src::Of(x, ty) => {
                let r = match self.eval(x, env)? {
                    Val::Ref(id) => self.record(*ty, id)?,
                    _ => None,
                };
                return r.map_or(Ok(Val::Null), |r| self.field(&r, f));
            }
        };
        of.as_ref().map_or(Ok(Val::Null), |r| self.field(r, f))
    }

    /// The value of a field, stored or live.
    pub fn field(&self, r: &R, f: usize) -> Res<Val> {
        let field = self.m.field(r.ty, f);
        match &field.source {
            Source::Column | Source::Children(_) => Ok(r.vals[f].clone()),
            Source::Live(Some(ex)) => {
                // The sheet has no circle of live fields, so this only guards the stack.
                let depth = self.s.depth.get();
                if depth > 200 {
                    return fault("live fields too deep");
                }
                self.s.depth.set(depth + 1);
                let v = self.eval(ex, &Env::row(r));
                self.s.depth.set(depth);
                legal(field.ty(), v?)
            }
            Source::Live(None) => fault("a live field without its value"),
            Source::ChargePaid | Source::ChargeLeft | Source::ChargeStatus => self.charge_field(r, &field.source),
        }
    }
}
