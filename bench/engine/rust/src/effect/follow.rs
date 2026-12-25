//! Follow-ons (§9.21): what one event does to other records.

use super::ledger::{NewCharge, NewLine};
use super::{Change, Moved};
use crate::db::{Res, refuse};
use crate::model::{Do, FollowOn};
use crate::refusal::ErrSpec;
use crate::run::{Env, Run, legal};
use crate::value::{R, T, Val};
use std::sync::Arc;

impl Run<'_> {
    /// Step 13, for the target of an action or for a record that the clock moved.
    pub fn follow(&self, c: &Change) -> Res<()> {
        for f in self.m.follow_ons.iter().filter(|f| c.fires(&f.after)) {
            let env = c.env();
            if !self.applies(&f.applies, &env)? {
                continue;
            }
            let Some((ty, filter)) = &f.each else {
                self.do_then(f, &env)?;
                continue;
            };
            // The list is fixed before the first of them is changed.
            let reached: Vec<i64> = self.all(*ty, Some(filter), &env)?.iter().map(|r| r.id()).collect();
            for id in reached {
                if let Some(row) = self.record(*ty, id)? {
                    let env = Env { row: Some(row.clone()), ..env.clone() };
                    self.change_reached(f, &row, &env)?;
                    self.do_then(f, &env)?;
                }
            }
        }
        Ok(())
    }

    /// All `move` and `set` of an entry are one change of the record reached.
    fn change_reached(&self, f: &FollowOn, row: &R, env: &Env) -> Res<()> {
        if f.moves.is_empty() && f.sets.is_empty() {
            return Ok(());
        }
        let mut new = (**row).clone();
        let mut moves = Vec::new();
        for (lifecycle, to) in &f.moves {
            let l = &self.m.lifecycles[*lifecycle];
            let from = row.vals[l.field].as_str().unwrap_or("");
            if from == to {
                continue;
            }
            if l.finals.contains(from) {
                return refuse("final_state");
            }
            moves.push(Moved { lifecycle: *lifecycle, from: Some(from.to_string()), to: to.clone() });
            new.vals[l.field] = Val::text(to);
        }
        for (field, ex) in &f.sets {
            new.vals[*field] = self.stored(self.m.field(row.ty, *field), self.eval(ex, env)?)?;
        }
        self.store(Change { ty: row.ty, rec: Some(row.clone()), new: Arc::new(new), moves, action: None, input: None, by_clock: false })?;
        Ok(())
    }

    fn do_then(&self, f: &FollowOn, env: &Env) -> Res<()> {
        for d in &f.then {
            match d {
                Do::Create { ty, fields } => {
                    let mut new = self.blank(*ty)?;
                    for (field, ex) in fields {
                        new.vals[*field] = self.stored(self.m.field(*ty, *field), self.eval(ex, env)?)?;
                    }
                    self.store(Change::creation(self, new))?;
                }
                Do::Entry { balance, holder, amount, floor } => {
                    let (holder, amount) = (self.eval(holder, env)?, legal(&T::Int, self.eval(amount, env)?)?);
                    self.write_line(&NewLine { balance: *balance, holder, amount, floor: *floor, spec: ErrSpec::default() })?;
                }
                Do::Charge { receivable, debtor, amount, due, kind } => {
                    let (debtor, amount, due) = (self.eval(debtor, env)?, legal(&T::Int, self.eval(amount, env)?)?, self.eval(due, env)?);
                    self.write_charge(&NewCharge { receivable: *receivable, debtor, amount, due, kind: kind.clone(), period: Val::Null, lines: Vec::new() })?;
                }
            }
        }
        Ok(())
    }
}
