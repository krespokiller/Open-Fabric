//! Lines of a Balance (§9.15), charges and payments of a Receivable (§9.16).

use super::Change;
use crate::db::{P, Res, Stop, param, refuse};
use crate::model::{CREATED, ChargeEntry, ID, Payments, charge};
use crate::num;
use crate::refusal::{ErrSpec, Refusal};
use crate::run::{Env, Run, legal};
use crate::time;
use crate::value::{Rec, T, Val};
use num_traits::{Signed, Zero};
use std::sync::Arc;

pub struct NewLine {
    pub balance: usize,
    pub holder: Val,
    pub amount: Val,
    pub floor: Option<i64>,
    pub spec: ErrSpec,
}

pub struct NewCharge {
    pub receivable: usize,
    pub debtor: Val,
    pub amount: Val,
    pub due: Val,
    pub kind: Option<String>,
    pub period: Val,
    pub lines: Vec<(String, Val)>,
}

pub struct NewPayment {
    receivable: usize,
    debtor: Val,
    charge: Val,
    amount: Val,
    date: Val,
}

/// A value of money that has to be there and not below 0.
fn amount_of(v: &Val) -> Res<i64> {
    match v.as_i64() {
        None => refuse("no_value"),
        Some(n) if n < 0 => refuse("bad_amount"),
        Some(n) => Ok(n),
    }
}

impl Run<'_> {
    pub fn write_line(&self, l: &NewLine) -> Res<()> {
        if l.amount.as_num().is_some_and(Zero::is_zero) {
            return Ok(());
        }
        let (Some(holder), Some(amount)) = (l.holder.as_ref(), l.amount.as_num()) else { return refuse("no_value") };
        let b = &self.m.balances[l.balance];
        let mut expires = Val::Null;
        if amount.is_negative() {
            if let Some(floor) = l.floor {
                if self.balance(l.balance, holder)? + amount < num::int(floor) {
                    return Err(Stop::Refuse(Refusal::of("below_floor", &l.spec)));
                }
            }
        } else if let (Some(ex), Some(r)) = (&b.expires, self.record(b.of, holder)?) {
            expires = self.eval(ex, &Env::row(&r))?;
        }
        self.line(l.balance, holder, &l.amount, &expires, false)
    }
    fn line(&self, balance: usize, holder: i64, amount: &Val, expires: &Val, opening: bool) -> Res<()> {
        let sql = format!("INSERT INTO engine.balance_{balance} (holder, amount, expires, at, opening) VALUES ($1::bigint, $2::bigint, $3::timestamptz, $4::timestamptz, $5::boolean)");
        self.db.exec(&sql, &[P::Int(holder), param(amount), param(expires), P::Time(self.now), P::Bool(opening)])?;
        self.forget();
        Ok(())
    }

    /// The first line of each Balance of a new holder.
    pub fn open_balances(&self, c: &Change) -> Res<()> {
        for (i, b) in self.m.balances.iter().enumerate().filter(|(_, b)| b.of == c.ty) {
            let Some(ex) = &b.opening else { continue };
            let r = self.record(c.ty, c.new.id())?.unwrap_or_else(|| c.new.clone());
            let v = legal(&T::Int, self.eval(ex, &Env::row(&r))?)?;
            let Some(n) = v.as_num() else { return refuse("no_value") };
            if !n.is_zero() {
                self.line(i, c.new.id(), &v, &Val::Null, true)?;
            }
        }
        Ok(())
    }

    // ---- Receivable.

    pub fn new_charge(&self, receivable: usize, e: &ChargeEntry, env: &Env) -> Res<NewCharge> {
        let (debtor, amount, due) = (self.eval(&e.debtor, env)?, self.eval(&e.amount, env)?, self.eval(&e.due, env)?);
        let mut lines = Vec::with_capacity(e.lines.len());
        for (label, ex) in &e.lines {
            lines.push((label.clone(), legal(&T::Int, self.eval(ex, env)?)?));
        }
        Ok(NewCharge { receivable, debtor, amount: legal(&T::Int, amount)?, due, kind: e.kind.clone(), period: Val::Null, lines })
    }

    /// Gives the id of the charge.
    pub fn write_charge(&self, c: &NewCharge) -> Res<i64> {
        let r = &self.m.receivables[c.receivable];
        if c.debtor.is_null() || c.amount.is_null() || c.due.is_null() {
            return refuse("no_value");
        }
        amount_of(&c.amount)?;
        let form = if let T::List(form) = self.m.field(r.charge_ty, charge::LINES).ty() { *form } else { 0 };
        let mut lines = Vec::with_capacity(c.lines.len());
        for (label, amount) in &c.lines {
            amount_of(amount)?;
            lines.push(Arc::new(Rec { ty: form, vals: vec![Val::text(label), amount.clone()] }));
        }
        let mut vals = vec![Val::Null; self.ty(r.charge_ty).fields.len()];
        vals[ID] = Val::Ref(self.next_id(r.charge_ty)?);
        vals[CREATED] = Val::Time(self.now);
        vals[charge::DEBTOR] = c.debtor.clone();
        vals[charge::AMOUNT] = c.amount.clone();
        vals[charge::DUE] = c.due.clone();
        vals[charge::MONTH] = c.due.as_day().map_or(Val::Null, |d| Val::Month(time::month_of(d)));
        vals[charge::KIND] = c.kind.as_deref().map_or(Val::Null, Val::text);
        vals[charge::PERIOD] = c.period.clone();
        vals[charge::LINES] = Val::List(Arc::new(lines));
        let new = Rec { ty: r.charge_ty, vals };
        self.write_row(None, &new, &[])?;
        Ok(new.id())
    }

    pub fn new_payment(&self, receivable: usize, p: &Payments, env: &Env) -> Res<NewPayment> {
        let maybe = |ex: &Option<crate::expr::ir::Ex>| ex.as_ref().map_or(Ok(Val::Null), |ex| self.eval(ex, env));
        let (debtor, charge) = (maybe(&p.debtor)?, maybe(&p.charge)?);
        let (amount, date) = (legal(&T::Int, self.eval(&p.amount, env)?)?, self.eval(&p.date, env)?);
        Ok(NewPayment { receivable, debtor, charge, amount, date })
    }

    pub fn write_payment(&self, c: &Change, p: &NewPayment) -> Res<()> {
        let r = &self.m.receivables[p.receivable];
        let Some(rules) = &r.payments else { return Ok(()) };
        let charge = match p.charge.as_ref() {
            Some(id) => self.record(r.charge_ty, id)?,
            None => None,
        };
        let debtor = if r.named { charge.as_ref().and_then(|c| c.vals[charge::DEBTOR].as_ref()) } else { p.debtor.as_ref() };
        let Some(debtor) = debtor else { return refuse("no_value") };
        if p.date.is_null() || p.amount.is_null() {
            return refuse("no_value");
        }
        let amount = amount_of(&p.amount)?;
        let counts = self.holds(rules.counts_while.as_ref(), &Env::row(&c.new))?;
        if counts && !r.credit {
            let open = match &charge {
                Some(ch) => ch.vals[charge::AMOUNT].as_i64().map_or(0, i128::from) - self.paid_for(p.receivable, ch.id())?,
                None => self.work_out_cover(p.receivable, debtor, None)?.owed(),
            };
            if i128::from(amount) > open {
                return Err(Stop::Refuse(Refusal::of("overpaid", &rules.spec)));
            }
        }
        let sql = format!("INSERT INTO engine.payment_{} (id, debtor, amount, date, charge) VALUES ($1::bigint, $2::bigint, $3::bigint, $4::date, $5::bigint)", p.receivable);
        self.db.exec(&sql, &[P::Int(c.new.id()), P::Int(debtor), P::Int(amount), param(&p.date), param(&p.charge)])?;
        self.forget();
        Ok(())
    }

    /// A later change of a payment can make it count again, and then its charge can be paid twice.
    pub fn payments_still_fit(&self, c: &Change) -> Res<()> {
        if c.rec.is_none() {
            return Ok(());
        }
        for (i, r) in self.m.receivables.iter().enumerate().filter(|(_, r)| r.named) {
            let Some(p) = r.payments.as_ref().filter(|p| p.ty == c.ty && p.counts_while.is_some()) else { continue };
            let row = self.db.first(&format!("SELECT charge FROM engine.payment_{i} WHERE id = $1::bigint"), &[P::Int(c.new.id())])?;
            let Some(charge) = row.map(|r| r.id(0)).transpose()? else { continue };
            let amount = self.record(r.charge_ty, charge)?.and_then(|c| c.vals[charge::AMOUNT].as_i64()).map_or(0, i128::from);
            if self.paid_for(i, charge)? > amount {
                return Err(Stop::Refuse(Refusal::of("overpaid", &p.spec)));
            }
        }
        Ok(())
    }
}
