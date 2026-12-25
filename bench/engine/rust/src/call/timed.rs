//! Moves made by the clock (§9.6), and offers of waiting lists that lapse (§9.24).

use crate::db::{P, Res, cast};
use crate::effect::{Change, Moved};
use crate::model::{Model, entry};
use crate::run::{Env, Run};
use crate::value::{T, Val};
use std::collections::HashSet;
use std::sync::Arc;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Which {
    /// Lifecycle and its entry of `timed`.
    Timed(usize, usize),
    /// An offer of the waiting list.
    Lapse(usize),
}

/// A move that is due.
#[derive(Clone, Debug)]
pub struct Due {
    pub which: Which,
    pub id: i64,
    pub at: i64,
}

pub fn has_any(m: &Model) -> bool {
    m.lifecycles.iter().any(|l| !l.timed.is_empty()) || m.waitings.iter().any(|w| w.offer.is_some())
}

impl Run<'_> {
    /// The earliest move due, but for those that this call already made or that were refused.
    pub fn next_due(&self, done: &HashSet<(Which, i64)>) -> Res<Option<Due>> {
        // At equal instants the order is that of the names `T.f`, then the id, then the order of the entries.
        let mut best: Option<(i64, String, i64, usize, Due)> = None;
        let mut offer = |at: i64, name: &str, id: i64, n: usize, which: Which| {
            if best.as_ref().is_none_or(|b| (at, name, id, n) < (b.0, b.1.as_str(), b.2, b.3)) {
                best = Some((at, name.to_string(), id, n, Due { which, id, at }));
            }
        };
        for (l, lifecycle) in self.m.lifecycles.iter().enumerate() {
            let t = self.ty(lifecycle.ty);
            let name = format!("{}.{}", t.name, t.fields[lifecycle.field].name);
            for (n, timed) in lifecycle.timed.iter().enumerate() {
                let which = Which::Timed(l, n);
                if timed.kept {
                    let column = format!("\"due${}\"", timed.index);
                    if let Some((id, at)) = self.first_due(&t.table, &column, "", which, done)? {
                        offer(at, &name, id, n, which);
                    }
                    continue;
                }
                let sql = format!("SELECT {} FROM {} WHERE {} = ANY ({})", self.columns(lifecycle.ty), t.table, self.state_column(l), cast(1, "text[]"));
                for r in self.records(lifecycle.ty, &self.db.query(&sql, &[P::Texts(timed.from.clone())])?)? {
                    if done.contains(&(which, r.id())) {
                        continue;
                    }
                    if let Some(Val::Time(at)) = crate::effect::row::lenient(self.eval(&timed.at, &Env::row(&r)))? {
                        if at <= self.now {
                            offer(at, &name, r.id(), n, which);
                        }
                    }
                }
            }
        }
        for (w, _) in self.m.waitings.iter().enumerate().filter(|(_, w)| w.offer.is_some()) {
            let t = self.ty(self.m.waitings[w].entry_ty);
            if let Some((id, at)) = self.first_due(&t.table, "offer_until", " AND state = 'offered'", Which::Lapse(w), done)? {
                offer(at, &format!("{}.state", t.name), id, 0, Which::Lapse(w));
            }
        }
        Ok(best.map(|b| b.4))
    }

    fn first_due(&self, table: &str, column: &str, and: &str, which: Which, done: &HashSet<(Which, i64)>) -> Res<Option<(i64, i64)>> {
        let but: Vec<i64> = done.iter().filter(|d| d.0 == which).map(|d| d.1).collect();
        let sql = format!("SELECT id, {column} FROM {table} WHERE {column} <= $1::timestamptz AND id <> ALL ($2::bigint[]){and} ORDER BY {column}, id LIMIT 1");
        let Some(row) = self.db.first(&sql, &[P::Time(self.now), P::Ints(but)])? else { return Ok(None) };
        Ok(if let Val::Time(at) = row.value(1, &T::Time)? { Some((row.id(0)?, at)) } else { None })
    }

    /// Makes one move, with everything tied to it. `self` has the instant of the move as its clock and no caller.
    pub fn make_due(&self, due: &Due) -> Res<()> {
        match due.which {
            Which::Lapse(w) => {
                let ty = self.m.waitings[w].entry_ty;
                if let Some(r) = self.record(ty, due.id)? {
                    self.write_field(&r, entry::STATE, Val::text("lapsed"))?;
                }
            }
            Which::Timed(l, n) => {
                let lifecycle = &self.m.lifecycles[l];
                let Some(r) = self.record(lifecycle.ty, due.id)? else { return Ok(()) };
                let to = &lifecycle.timed[n].to;
                let from = r.vals[lifecycle.field].as_str().map(String::from);
                let mut new = (*r).clone();
                new.vals[lifecycle.field] = Val::text(to);
                let moves = vec![Moved { lifecycle: l, from, to: to.clone() }];
                let c = self.store(Change { ty: r.ty, rec: Some(r), new: Arc::new(new), moves, action: None, input: None, by_clock: true })?;
                self.follow(&c)?;
                self.check_uniques()?;
            }
        }
        self.give_places()
    }

    pub fn describe(&self, due: &Due) -> String {
        match due.which {
            Which::Lapse(w) => format!("{} {} to lapsed", self.ty(self.m.waitings[w].entry_ty).name, due.id),
            Which::Timed(l, n) => format!("{} {} to {}", self.ty(self.m.lifecycles[l].ty).name, due.id, self.m.lifecycles[l].timed[n].to),
        }
    }
}
