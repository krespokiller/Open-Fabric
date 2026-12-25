//! Open moments and open days (§9.9).

use super::eval::day_value;
use super::{Env, Run};
use crate::db::{P, Res, refuse};
use crate::expr::ir::CalendarUse;
use crate::sql::column;
use crate::time::{self, DAY_MS};
use crate::value::Val;
use std::collections::{HashMap, HashSet};

/// How far `next_open` looks (§9.9).
const HORIZON: i64 = 366;
/// How many days are read at once when a long stretch has to be open.
const CHUNK: i64 = 400;

/// Which record a Calendar is for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Whose {
    /// One Calendar for all.
    Everyone,
    One(i64),
    /// `null`: everything is closed.
    Nobody,
}

/// What is open in a range of days.
struct Opening {
    /// Without common points, ascending; the end is not included.
    spans: Vec<(i64, i64)>,
    days: HashSet<i64>,
}

impl Opening {
    fn span_at(&self, t: i64) -> Option<(i64, i64)> {
        self.spans.iter().copied().find(|(from, to)| (*from..*to).contains(&t))
    }
}

impl Run<'_> {
    pub fn calendar_of(&self, c: &CalendarUse, env: &Env) -> Res<Whose> {
        Ok(match &c.of {
            None => Whose::Everyone,
            Some(x) => self.eval(x, env)?.as_ref().map_or(Whose::Nobody, Whose::One),
        })
    }

    /// The opening of the days from `lo` to `hi`, with what begins on the day before and goes on.
    fn opening(&self, calendar: usize, whose: Whose, lo: i64, hi: i64) -> Res<Opening> {
        let c = &self.m.calendars[calendar];
        let zone = &self.m.zone;
        let mut spans = Vec::new();
        let mut days = HashSet::new();
        if whose == Whose::Nobody {
            return Ok(Opening { spans, days });
        }
        // Days with exceptions, and if one of them opens the day.
        let mut other: HashMap<i64, bool> = HashMap::new();
        if let Some(e) = &c.exceptions {
            let t = self.ty(e.ty);
            let name = |f: usize| column(&t.fields[f].name);
            let (day, open, close) = (name(e.day), name(e.open), name(e.close));
            let mut params = vec![P::Day(lo - 1), P::Day(hi), P::Time(zone.day_start(lo)), P::Time(zone.day_start(hi + 1))];
            let mut own = String::new();
            if let (Some(of), Whose::One(id)) = (e.of, whose) {
                own = format!(" AND {} = $5::bigint", name(of));
                params.push(P::Int(id));
            }
            let sql = format!("SELECT {day}, {open}, {close} FROM {} WHERE ({day} BETWEEN $1::date AND $2::date OR ({open} < $4::timestamptz AND {close} > $3::timestamptz)){own}", t.table);
            for row in self.db.query(&sql, &params)? {
                let Some(d) = row.value(0, &crate::value::T::Day)?.as_day() else { continue };
                let (open, close) = (row.value(1, &crate::value::T::Time)?, row.value(2, &crate::value::T::Time)?);
                let opens = other.entry(d).or_insert(false);
                if let (Val::Time(open), Val::Time(close)) = (open, close) {
                    if open < close {
                        *opens = true;
                        spans.push((open, close));
                    }
                }
            }
        }
        for d in lo - 1..=hi {
            if let Some(opens) = other.get(&d) {
                if *opens {
                    days.insert(d);
                }
                continue;
            }
            let week = &c.week[usize::try_from(time::weekday(d)).unwrap_or(0)];
            for (open, close) in week {
                days.insert(d);
                let (from, to) = (zone.instant(d, open * 60_000), zone.instant(d, close * 60_000));
                if from < to {
                    spans.push((from, to));
                }
            }
        }
        spans.sort_unstable();
        let mut merged: Vec<(i64, i64)> = Vec::with_capacity(spans.len());
        for (from, to) in spans {
            match merged.last_mut() {
                Some(last) if from <= last.1 => last.1 = last.1.max(to),
                _ => merged.push((from, to)),
            }
        }
        Ok(Opening { spans: merged, days })
    }

    /// Is this moment or this day open?
    pub fn is_open(&self, calendar: usize, whose: Whose, v: &Val) -> Res<bool> {
        let Some(d) = self.local_day(v) else { return Ok(false) };
        let o = self.opening(calendar, whose, d, d)?;
        Ok(if let Val::Time(t) = v { o.span_at(*t).is_some() } else { o.days.contains(&d) })
    }

    /// Is everything open from `from`, included, to `to`, not included?
    pub fn is_whole(&self, calendar: usize, whose: Whose, from: &Val, to: &Val) -> Res<bool> {
        match (from, to) {
            (Val::Time(from), Val::Time(to)) => {
                let mut at = *from;
                while at < *to {
                    let d = self.m.zone.day(at);
                    let o = self.opening(calendar, whose, d, d + CHUNK)?;
                    let Some((_, end)) = o.span_at(at) else { return Ok(false) };
                    if end >= *to {
                        return Ok(true);
                    }
                    // Only a stretch that is still open at the end of what was read can go on.
                    let known = self.m.zone.day_start(d + CHUNK);
                    if end < known {
                        return Ok(false);
                    }
                    at = known;
                }
                Ok(false)
            }
            (Val::Day(from), Val::Day(to)) => {
                let mut at = *from;
                while at < *to {
                    let end = (at + CHUNK).min(*to);
                    let o = self.opening(calendar, whose, at, end - 1)?;
                    if (at..end).any(|d| !o.days.contains(&d)) {
                        return Ok(false);
                    }
                    at = end;
                }
                Ok(from < to)
            }
            _ => Ok(false),
        }
    }

    pub fn next_open(&self, calendar: usize, whose: Whose, v: &Val) -> Res<Val> {
        let Some(d) = self.local_day(v) else { return Ok(Val::Null) };
        let last = d + HORIZON;
        let o = self.opening(calendar, whose, d, last)?;
        let next_day = (d..=last).find(|x| o.days.contains(x));
        let Val::Time(t) = v else { return next_day.map_or(Ok(Val::Null), day_value) };
        if o.span_at(*t).is_some() {
            return Ok(v.clone());
        }
        if !o.days.contains(&d) {
            let (_, ms) = self.m.zone.local(*t);
            return next_day.map_or(Ok(Val::Null), |x| super::eval::time_value(self.m.zone.instant(x, ms)));
        }
        let limit = t + (HORIZON + 1) * DAY_MS;
        Ok(o.spans.iter().find(|(from, _)| from > t && *from < limit).map_or(Val::Null, |(from, _)| Val::Time(*from)))
    }

    pub fn open_days(&self, calendar: usize, whose: Whose, a: i64, b: i64) -> Res<i64> {
        if b <= a {
            return Ok(0);
        }
        if b - a > 1000 {
            return refuse("too_many");
        }
        let o = self.opening(calendar, whose, a, b - 1)?;
        Ok((a..b).filter(|d| o.days.contains(d)).map(|_| 1).sum())
    }
}
