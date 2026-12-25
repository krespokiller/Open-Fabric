//! The one place that writes the row of a record, with the columns that the engine keeps for itself: the
//! stretches of Intervals and Assignments and the instants of timed moves.

use super::Change;
use crate::db::{P, Res, Stop, cast, fault, param_as};
use crate::json::Json;
use crate::model::States;
use crate::run::{Env, Run};
use crate::sql::{column, pg_type};
use crate::value::{Rec, TyId, Val};
use std::fmt::Write;
use std::sync::Arc;

/// Column, value and PostgreSQL type.
type Cell = (String, P, &'static str);

impl Run<'_> {
    pub fn in_states(&self, r: &Rec, states: &States) -> bool {
        r.vals[states.0].as_str().is_some_and(|s| states.1.iter().any(|x| x == s))
    }

    /// The columns of a record as they have to be. What a check will refuse in a moment is left empty here.
    fn cells(&self, r: &Rec) -> Res<Vec<Cell>> {
        let t = self.ty(r.ty);
        let mut all = Vec::new();
        for (f, v) in t.fields.iter().zip(&r.vals).filter(|(f, _)| f.is_column()) {
            let pg = pg_type(f.ty());
            let p = match v {
                Val::List(items) => P::Json(Json::Arr(items.iter().map(|i| self.pack(i)).collect()).to_string()),
                _ => match param_as(v, pg) {
                    Some(p) => p,
                    None => return fault(format!("{} cannot be stored", f.name)),
                },
            };
            all.push((column(&f.name), p, pg));
        }
        let env = Env::row(&Arc::new(r.clone()));
        for (i, e) in self.m.intervals.iter().enumerate().filter(|(_, e)| e.ty == r.ty) {
            let kept = lenient(self.interval_stretch(e, r))?.flatten();
            all.push((format!("\"lo${i}\""), kept.map(|k| k.0).into(), "bigint"));
            all.push((format!("\"hi${i}\""), kept.map(|k| k.1).into(), "bigint"));
        }
        for (i, e) in self.m.assigns.iter().enumerate().filter(|(_, e)| e.ty == r.ty) {
            let kept = if r.vals[e.into].is_null() { None } else { lenient(self.kept_stretch(e, r))?.flatten() };
            all.push((format!("\"klo${i}\""), kept.map(|k| k.0).into(), "bigint"));
            all.push((format!("\"khi${i}\""), kept.map(|k| k.1).into(), "bigint"));
        }
        for l in &t.lifecycles {
            let l = &self.m.lifecycles[*l];
            for timed in l.timed.iter().filter(|t| t.kept) {
                let waits = r.vals[l.field].as_str().is_some_and(|s| timed.from.iter().any(|f| f == s));
                let at = if waits { lenient(self.eval(&timed.at, &env))?.unwrap_or(Val::Null) } else { Val::Null };
                all.push((format!("\"due${}\"", timed.index), crate::db::param(&at), "timestamptz"));
            }
        }
        Ok(all)
    }

    /// Writes a record: a new row, or the columns that are different. So nothing here can undo what another
    /// mechanism wrote to the same row in this call.
    pub fn write_row(&self, old: Option<&Rec>, new: &Rec, extra: &[(&'static str, P, &'static str)]) -> Res<()> {
        let table = &self.ty(new.ty).table;
        let mut cells = self.cells(new)?;
        if let Some(old) = old {
            let before = self.cells(old)?;
            cells = cells.into_iter().zip(before).filter(|(a, b)| a.1 != b.1).map(|(a, _)| a).collect();
        }
        cells.extend(extra.iter().map(|(c, p, t)| (crate::sql::quote(c), p.clone(), *t)));
        self.s.touched.borrow_mut().push((new.ty, new.id()));
        if cells.is_empty() {
            return Ok(());
        }
        let values: Vec<String> = cells.iter().enumerate().map(|(i, c)| cast(i + 1, c.2)).collect();
        let mut params: Vec<P> = cells.iter().map(|c| c.1.clone()).collect();
        let sql = if old.is_some() {
            params.push(P::Int(new.id()));
            let mut sets = String::new();
            for (i, (c, v)) in cells.iter().zip(&values).enumerate() {
                let _ = write!(sets, "{}{} = {v}", if i > 0 { ", " } else { "" }, c.0);
            }
            format!("UPDATE {table} SET {sets} WHERE id = {}", cast(params.len(), "bigint"))
        } else {
            let names: Vec<&str> = cells.iter().map(|c| c.0.as_str()).collect();
            format!("INSERT INTO {table} ({}) VALUES ({})", names.join(", "), values.join(", "))
        };
        let n = self.db.exec(&sql, &params)?;
        self.forget();
        if n == 1 { Ok(()) } else { fault(format!("{n} rows were written instead of one")) }
    }

    /// Changes one field of a record that is there, as a mechanism does.
    pub fn write_field(&self, r: &Rec, f: usize, v: Val) -> Res<Rec> {
        let mut new = r.clone();
        new.vals[f] = v;
        self.write_row(Some(r), &new, &[])?;
        Ok(new)
    }

    pub fn is_actor(&self, ty: TyId) -> bool {
        self.m.actor.as_ref().is_some_and(|a| a.ty == ty)
    }

    /// A new code for each Secret code that the action makes (§9.22).
    pub fn give_codes(&self, c: &Change, new: &mut Rec) -> Res<()> {
        for (i, code) in self.m.codes.iter().enumerate() {
            if code.ty == c.ty && c.action.is_some_and(|a| code.make_on.contains(&a)) {
                new.vals[code.field] = Val::text(&crate::secret::code(code.length, code.letters)?);
                self.db.exec("DELETE FROM engine.code_tries WHERE code = $1::bigint AND rec = $2::bigint", &[index(i), P::Int(new.id())])?;
            }
        }
        Ok(())
    }
}

/// An index of the sheet as a parameter.
pub fn index(i: usize) -> P {
    P::Int(i64::try_from(i).unwrap_or(i64::MAX))
}

/// A refusal means that there is nothing to keep; the mechanism itself refuses the call in its turn.
pub fn lenient<X>(r: Res<X>) -> Res<Option<X>> {
    match r {
        Ok(x) => Ok(Some(x)),
        Err(Stop::Refuse(_)) => Ok(None),
        Err(other) => Err(other),
    }
}

/// The time zero of stretches in days and in milliseconds is the same number; both fit in 2^53.
pub const WITHOUT_END: i64 = crate::num::MAX_INT;

/// The ends of a stretch as whole numbers.
pub fn ends(from: &Val, to: &Val) -> Option<(i64, i64)> {
    let n = |v: &Val| match v {
        Val::Day(n) | Val::Time(n) => Some(*n),
        _ => None,
    };
    Some((n(from)?, if to.is_null() { WITHOUT_END } else { n(to)? }))
}
