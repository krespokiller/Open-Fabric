//! Balances (§9.15) and what the payments of a debtor cover (§9.16).

use super::{Env, Run};
use crate::db::{P, Res, Stop, fault};
use crate::expr::ir::{AccountField, Ex, SortKey, Src};
use crate::model::{CREATED, ID, Source, charge};
use crate::num::{self, Num};
use crate::value::{R, Rec, Val};
use num_bigint::BigInt;
use std::collections::HashMap;
use std::sync::Arc;

fn whole(n: i128) -> Num {
    Num::from_integer(BigInt::from(n))
}

/// A line of a Balance.
pub struct Line {
    pub amount: i64,
    pub expires: Option<i64>,
    /// `now` of the call that wrote it.
    pub at: i64,
}

/// The balance after these lines, seen at `now` (§9.15).
pub fn balance_of(lines: &[Line], now: i64) -> i128 {
    // What is left of each positive line, and the debt that nothing covered.
    let mut left: Vec<(Option<i64>, i128)> = Vec::new();
    let mut debt: i128 = 0;
    let lose = |left: &mut Vec<(Option<i64>, i128)>, now: i64| left.retain(|(expires, n)| *n > 0 && expires.is_none_or(|e| e > now));
    for l in lines {
        lose(&mut left, l.at);
        let amount = i128::from(l.amount);
        if amount > 0 {
            let pays = amount.min(debt);
            debt -= pays;
            left.push((l.expires, amount - pays));
            continue;
        }
        let mut open = -amount;
        // The first to expire goes first, never is last; `sort_by_key` keeps the older one before at equal times.
        let mut order: Vec<usize> = (0..left.len()).collect();
        order.sort_by_key(|i| left[*i].0.unwrap_or(i64::MAX));
        for i in order {
            let takes = open.min(left[i].1);
            left[i].1 -= takes;
            open -= takes;
        }
        debt += open;
    }
    lose(&mut left, now);
    left.iter().map(|l| l.1).sum::<i128>() - debt
}

/// What the payments of one debtor cover on one day.
#[derive(Debug, Default)]
pub struct Cover {
    paid: HashMap<i64, i128>,
    owed: i128,
    total_open: i128,
    credit: i128,
    open_due: i128,
}

impl Cover {
    pub fn number(&self, f: AccountField) -> Val {
        Val::Num(whole(match f {
            AccountField::Owed => self.owed,
            AccountField::TotalOpen => self.total_open,
            AccountField::Credit => self.credit,
            AccountField::OpenDueCount => self.open_due,
        }))
    }
    pub fn owed(&self) -> i128 {
        self.owed
    }
}

/// A payment that counts.
struct Paid {
    amount: i128,
    date: i64,
    charge: Option<i64>,
}

fn amount_of(charge: &Rec) -> i128 {
    charge.vals[charge::AMOUNT].as_i64().map_or(0, i128::from)
}

impl Run<'_> {
    pub fn balance(&self, b: usize, holder: i64) -> Res<Num> {
        if self.m.balances[b].expires.is_none() {
            let row = self.db.first(&format!("SELECT coalesce(sum(amount), 0)::text FROM engine.balance_{b} WHERE holder = $1::bigint"), &[P::Int(holder)])?;
            let sum = row.map(|r| r.text(0)).transpose()?.flatten();
            return sum.and_then(|s| num::parse_number(&s)).ok_or_else(|| Stop::Fault("a sum has another form".into()));
        }
        let rows = self.db.query(&format!("SELECT amount, expires, at FROM engine.balance_{b} WHERE holder = $1::bigint ORDER BY id"), &[P::Int(holder)])?;
        let time = |r: &crate::db::Row, i| r.value(i, &crate::value::T::Time).map(|v| if let Val::Time(t) = v { Some(t) } else { None });
        let mut lines = Vec::with_capacity(rows.len());
        for r in &rows {
            lines.push(Line { amount: r.id(0)?, expires: time(r, 1)?, at: time(r, 2)?.unwrap_or(0) });
        }
        Ok(whole(balance_of(&lines, self.now)))
    }

    /// The payments of a debtor, or of one charge, that count, whatever their date.
    fn payments(&self, a: usize, by: &str, id: i64) -> Res<Vec<Paid>> {
        let Some(p) = &self.m.receivables[a].payments else { return Ok(Vec::new()) };
        let rows = self.db.query(&format!("SELECT id, amount, date, charge FROM engine.payment_{a} WHERE {by} = $1::bigint ORDER BY id"), &[P::Int(id)])?;
        if p.counts_while.is_some() {
            let ids: Vec<i64> = rows.iter().map(|r| r.id(0)).collect::<Res<_>>()?;
            self.load(p.ty, &ids)?;
        }
        let mut all = Vec::with_capacity(rows.len());
        for r in &rows {
            if let Some(ex) = &p.counts_while {
                let Some(payment) = self.record(p.ty, r.id(0)?)? else { return fault("a payment without its record") };
                if !self.is_true(ex, &Env::row(&payment))? {
                    continue;
                }
            }
            let date = r.value(2, &crate::value::T::Day)?.as_day().unwrap_or(0);
            all.push(Paid { amount: i128::from(r.id(1)?), date, charge: r.int(3)? });
        }
        Ok(all)
    }

    pub fn cover(&self, a: usize, debtor: i64) -> Res<Arc<Cover>> {
        let key = (a, debtor, self.today);
        if let Some(c) = self.s.seen.borrow().covers.get(&key) {
            return Ok(c.clone());
        }
        let c = Arc::new(self.work_out_cover(a, debtor, Some(self.today))?);
        self.s.seen.borrow_mut().covers.insert(key, c.clone());
        Ok(c)
    }
    /// `until`: only payments up to this day count.
    pub fn work_out_cover(&self, a: usize, debtor: i64, until: Option<i64>) -> Res<Cover> {
        let r = &self.m.receivables[a];
        let t = self.ty(r.charge_ty);
        let sql = format!("SELECT {} FROM {} WHERE debtor = $1::bigint ORDER BY id", self.columns(r.charge_ty), t.table);
        let charges = self.records(r.charge_ty, &self.db.query(&sql, &[P::Int(debtor)])?)?;
        let payments = self.payments(a, "debtor", debtor)?;
        let counting = payments.iter().filter(|p| until.is_none_or(|d| p.date <= d));
        let mut c = Cover::default();
        let is_due = |ch: &R| ch.vals[charge::DUE].as_day().is_some_and(|d| d <= self.today);
        if r.named {
            for p in counting {
                *c.paid.entry(p.charge.unwrap_or(0)).or_default() += p.amount;
            }
        } else {
            let mut sum: i128 = counting.map(|p| p.amount).sum();
            // `created` goes by id, as in every order (§9.23).
            let order = r.order.iter().map(|f| if *f == CREATED { ID } else { *f });
            let key = |f: usize| SortKey { ex: Ex::Get(Src::Row, f), t: t.fields[f].ty().clone(), desc: false };
            let order: Vec<SortKey> = order.map(key).collect();
            for ch in self.sorted(charges.iter().filter(|c| is_due(c)).cloned().collect(), &order)? {
                let covers = sum.min(amount_of(&ch));
                sum -= covers;
                c.paid.insert(ch.id(), covers);
            }
            c.credit = sum;
        }
        for ch in &charges {
            let left = amount_of(ch) - c.paid.get(&ch.id()).copied().unwrap_or(0);
            c.total_open += left;
            if is_due(ch) {
                c.owed += left;
                c.open_due += i128::from(left != 0);
            }
        }
        Ok(c)
    }

    /// What all counting payments of a charge add up to, whatever their date (§9.16, `excess`).
    pub fn paid_for(&self, a: usize, charge: i64) -> Res<i128> {
        Ok(self.payments(a, "charge", charge)?.iter().map(|p| p.amount).sum())
    }

    /// `paid`, `left` and `status` of a charge.
    pub fn charge_field(&self, r: &R, source: &Source) -> Res<Val> {
        let crate::model::Kind::Charge(a) = self.ty(r.ty).kind else { return fault("not a charge") };
        let debtor = r.vals[charge::DEBTOR].as_ref().unwrap_or(0);
        let paid = self.cover(a, debtor)?.paid.get(&r.id()).copied().unwrap_or(0);
        let left = amount_of(r) - paid;
        Ok(match source {
            Source::ChargePaid => Val::Num(whole(paid)),
            Source::ChargeLeft => Val::Num(whole(left)),
            _ => Val::text(if left == 0 { "paid" } else { "open" }),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(amount: i64, expires: Option<i64>, at: i64) -> Line {
        Line { amount, expires, at }
    }

    #[test]
    fn what_expires_first_is_used_first() {
        let lines = [line(5, None, 0), line(5, Some(10), 0), line(5, Some(5), 0), line(-7, None, 1)];
        assert_eq!(balance_of(&lines, 1), 8);
        assert_eq!(balance_of(&lines, 5), 8); // the line that expires at 5 was used up
        assert_eq!(balance_of(&lines, 10), 5);
    }

    #[test]
    fn a_debt_is_paid_before_anything_stays() {
        let lines = [line(-3, None, 0), line(5, Some(10), 1)];
        assert_eq!(balance_of(&lines, 1), 2);
        assert_eq!(balance_of(&lines, 10), 0);
        // What was lost before a line cannot pay it.
        assert_eq!(balance_of(&[line(4, Some(5), 0), line(-3, None, 5)], 5), -3);
        assert_eq!(balance_of(&[line(-3, None, 0), line(3, Some(1), 0)], 9), 0);
    }
}
