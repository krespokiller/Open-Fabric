//! Interval booking (§9.12) and Unit assignment (§9.13): things that are kept for a stretch.

use super::row::{WITHOUT_END, ends};
use super::Change;
use crate::db::{P, Res, Stop, refuse};
use crate::model::{Assign, Interval};
use crate::num::{self, Num};
use crate::refusal::Refusal;
use crate::run::{Env, Run};
use crate::sql::column;
use crate::value::{Rec, Val};
use num_traits::{Signed, Zero};
use std::collections::HashSet;
use std::sync::Arc;

type Stretch = (i64, i64);

impl Run<'_> {
    fn counts(&self, e: &Interval, r: &Rec) -> bool {
        e.counts_in.as_ref().is_none_or(|s| self.in_states(r, s)) && !r.vals[e.resource].is_null() && !r.vals[e.from].is_null()
    }
    /// The stretch with `before` and `after` that a booking keeps, if it counts. `bad_stretch` if it has no sense.
    pub fn interval_stretch(&self, e: &Interval, r: &Rec) -> Res<Option<Stretch>> {
        if !self.counts(e, r) {
            return Ok(None);
        }
        let (from, to) = (&r.vals[e.from], &r.vals[e.to]);
        sensible(from, to)?;
        Ok(ends(&self.moved(from, e.before.neg())?, &self.moved(to, e.after)?))
    }

    pub fn book(&self, c: &Change) -> Res<()> {
        for (i, e) in self.m.intervals.iter().enumerate().filter(|(_, e)| e.ty == c.ty) {
            if !self.counts(e, &c.new) {
                continue;
            }
            let amount = |r: &Rec| e.amount.as_ref().map_or(Ok(Some(num::int(1))), |ex| self.number(ex, &Env::row(&Arc::new(r.clone()))));
            if let Some(rec) = c.rec.as_ref().filter(|r| self.counts(e, r)) {
                let same = [e.resource, e.from, e.to].iter().all(|f| rec.vals[*f] == c.new.vals[*f]);
                if same && amount(rec)? == amount(&c.new)? {
                    continue;
                }
            }
            let Some((lo, hi)) = self.interval_stretch(e, &c.new)? else { continue };
            let resource = c.new.vals[e.resource].as_ref().unwrap_or(0);
            let capacity = match (&e.capacity, self.record(e.resource_ty, resource)?) {
                (None, _) => Some(num::int(1)),
                (Some(ex), Some(r)) => self.number(ex, &Env::row(&r))?,
                (Some(_), None) => None,
            };
            let (Some(amount), Some(capacity)) = (amount(&c.new)?, capacity) else { return refuse("no_value") };
            if amount.is_negative() {
                return refuse("bad_amount");
            }
            let others = self.overlapping(i, e, resource, (lo, hi), c.new.id())?;
            if fullest(&others, (lo, hi)) + amount > capacity {
                return Err(Stop::Refuse(Refusal::of("no_room", &e.spec)));
            }
        }
        Ok(())
    }

    fn overlapping(&self, i: usize, e: &Interval, resource: i64, (lo, hi): Stretch, but: i64) -> Res<Vec<(Stretch, Num)>> {
        let t = self.ty(e.ty);
        let sql = format!(
            "SELECT id, \"lo${i}\", \"hi${i}\" FROM {} WHERE {} = $1::bigint AND \"lo${i}\" < $2::bigint AND \"hi${i}\" > $3::bigint AND id <> $4::bigint",
            t.table, column(&t.fields[e.resource].name)
        );
        let rows = self.db.query(&sql, &[P::Int(resource), P::Int(hi), P::Int(lo), P::Int(but)])?;
        let ids: Vec<i64> = rows.iter().map(|r| r.id(0)).collect::<Res<_>>()?;
        if e.amount.is_some() {
            self.load(e.ty, &ids)?;
        }
        let mut all = Vec::with_capacity(rows.len());
        for (r, id) in rows.iter().zip(ids) {
            let amount = match (&e.amount, if e.amount.is_some() { self.record(e.ty, id)? } else { None }) {
                (Some(ex), Some(b)) => self.number(ex, &Env::row(&b))?.unwrap_or_else(Num::zero),
                _ => num::int(1),
            };
            all.push(((r.id(1)?, r.id(2)?), amount));
        }
        Ok(all)
    }

    // ---- Unit assignment.

    /// The stretch for which the record keeps a unit, if its state is one of `keep.states`.
    pub fn kept_stretch(&self, e: &Assign, r: &Rec) -> Res<Option<Stretch>> {
        if !self.in_states(r, &e.keep) {
            return Ok(None);
        }
        let Some((from, to)) = e.stretch else { return Ok(Some((0, WITHOUT_END))) };
        let (from, to) = (&r.vals[from], &r.vals[to]);
        sensible(from, to)?;
        Ok(ends(from, to))
    }

    pub fn assign(&self, c: &mut Change) -> Res<()> {
        for (i, e) in self.m.assigns.iter().enumerate().filter(|(_, e)| e.ty == c.ty) {
            let kept = |r: &Rec| Ok::<_, Stop>(if r.vals[e.into].is_null() { None } else { self.kept_stretch(e, r)? });
            let before = match &c.rec {
                Some(r) => super::row::lenient(kept(r))?.flatten(),
                None => None,
            };
            let env = Env { input: c.input.clone(), ..c.env() };
            let entry = c.action.and_then(|a| e.by_action.get(&a));
            if let (Some(stretch), None, Some((applies, filter))) = (self.kept_stretch(e, &c.new)?, before, entry) {
                if self.applies(applies, &env)? {
                    let units = self.sorted(self.all(e.pool, filter.as_ref(), &env)?, &e.order)?;
                    let taken = self.taken(i, e, stretch, c.new.id())?;
                    let unit = units.iter().map(|u| u.id()).find(|u| !taken.contains(u));
                    if unit.is_none() && !e.leave_null {
                        return Err(Stop::Refuse(Refusal::of("no_unit", &e.spec)));
                    }
                    c.new = Arc::new(self.write_field(&c.new, e.into, unit.map_or(Val::Null, Val::Ref))?);
                    continue;
                }
            }
            if c.new.vals[e.into].is_null() && self.m.field(c.ty, e.into).required {
                return refuse("bad_record");
            }
            let Some(stretch) = kept(&c.new)? else { continue };
            let unit = c.new.vals[e.into].as_ref().unwrap_or(0);
            let same = before == Some(stretch) && c.rec.as_ref().is_some_and(|r| r.vals[e.into] == c.new.vals[e.into]);
            if !same && self.taken(i, e, stretch, c.new.id())?.contains(&unit) {
                return refuse("unit_taken");
            }
        }
        Ok(())
    }

    /// The units that other records keep at some moment of the stretch.
    fn taken(&self, i: usize, e: &Assign, (lo, hi): Stretch, but: i64) -> Res<HashSet<i64>> {
        let t = self.ty(e.ty);
        let sql = format!("SELECT DISTINCT {} FROM {} WHERE \"klo${i}\" < $1::bigint AND \"khi${i}\" > $2::bigint AND id <> $3::bigint", column(&t.fields[e.into].name), t.table);
        self.db.query(&sql, &[P::Int(hi), P::Int(lo), P::Int(but)])?.iter().map(|r| r.id(0)).collect()
    }
}

/// `to` has to be later than `from`.
fn sensible(from: &Val, to: &Val) -> Res<()> {
    if to.compare(from).is_some_and(std::cmp::Ordering::is_le) { refuse("bad_stretch") } else { Ok(()) }
}

/// The largest sum at one moment of the stretch. It can only begin where one of the others begins, or at `lo`.
fn fullest(others: &[(Stretch, Num)], (lo, hi): Stretch) -> Num {
    let mut events: Vec<(i64, bool, &Num)> = Vec::with_capacity(others.len() * 2);
    for ((from, to), n) in others {
        events.push(((*from).max(lo), true, n));
        events.push(((*to).min(hi), false, n));
    }
    // At one moment what ends goes before what begins.
    events.sort_by_key(|(at, begins, _)| (*at, *begins));
    let (mut now, mut most) = (Num::zero(), Num::zero());
    for (_, begins, n) in events {
        if begins {
            now += n;
            most = most.max(now.clone());
        } else {
            now -= n;
        }
    }
    most
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_fullest_moment() {
        let n = |a, b, n| ((a, b), num::int(n));
        assert_eq!(fullest(&[], (0, 10)), num::int(0));
        assert_eq!(fullest(&[n(0, 5, 2), n(5, 10, 3)], (0, 10)), num::int(3));
        assert_eq!(fullest(&[n(-5, 6, 2), n(5, WITHOUT_END, 3), n(1, 2, 2)], (0, 10)), num::int(5));
    }
}
