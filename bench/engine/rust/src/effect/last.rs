//! Step 14: what is looked at on the result of the whole call (§9.10, §9.11).

use crate::db::{P, Res, Stop, cast, param_as};
use crate::model::{Limit, Unique};
use crate::refusal::Refusal;
use crate::run::{Env, Run};
use crate::sql::{is_long, key_of, pg_type};
use crate::value::{Rec, T};
use std::collections::BTreeSet;
use std::fmt::Write;
use std::sync::Arc;

impl Run<'_> {
    /// Only a record that this call wrote can break a Unique key that held before it.
    pub fn check_uniques(&self) -> Res<()> {
        let touched: BTreeSet<_> = self.s.touched.borrow().iter().copied().collect();
        for u in &self.m.uniques {
            for (ty, id) in touched.iter().filter(|(ty, _)| *ty == u.ty) {
                if let Some(r) = self.record(*ty, *id)? {
                    if self.is_doubled(u, &r)? {
                        return Err(Stop::Refuse(Refusal::of("duplicate", &u.spec)));
                    }
                }
            }
        }
        Ok(())
    }

    pub fn is_doubled(&self, u: &Unique, r: &Rec) -> Res<bool> {
        let holds = |r: &Rec| self.holds(u.filter.as_ref().map(|f| &f.ex), &Env::row(&Arc::new(r.clone())));
        if u.fields.iter().any(|f| r.vals[*f].is_null()) || !holds(r)? {
            return Ok(false);
        }
        let t = self.ty(u.ty);
        let mut sql = format!("SELECT {} FROM {} WHERE id <> $1::bigint", self.columns(u.ty), t.table);
        let mut params = vec![P::Int(r.id())];
        for f in u.fields.iter().filter(|f| *t.fields[**f].ty() != T::Dur) {
            let field = &t.fields[*f];
            let Some(p) = param_as(&r.vals[*f], pg_type(field.ty())) else { continue };
            params.push(p);
            let value = cast(params.len(), pg_type(field.ty()));
            let value = if is_long(field) { format!("engine.digest({value})") } else { value };
            let _ = write!(sql, " AND {} = {value}", key_of(field));
        }
        for other in self.records(u.ty, &self.db.query(&sql, &params)?)? {
            if u.fields.iter().all(|f| crate::run::eval::same(&other.vals[*f], &r.vals[*f])) && holds(&other)? {
                return Ok(true);
            }
        }
        Ok(false)
    }

    pub fn check_limits<'l>(&self, limits: impl Iterator<Item = &'l Limit>, env: &Env) -> Res<()> {
        for l in limits {
            if !self.applies(&l.applies, env)? {
                continue;
            }
            let bound = self.number(&l.bound, env)?;
            let v = self.tally(&l.tally, env)?;
            if let (Some(bound), Some(n)) = (bound, v.as_num()) {
                if if l.is_max { *n > bound } else { *n < bound } {
                    return Err(Stop::Refuse(Refusal::of("over_limit", &l.spec)));
                }
            }
        }
        Ok(())
    }
}
