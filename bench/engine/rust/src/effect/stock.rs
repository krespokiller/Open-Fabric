//! Stock (§9.14): what records claim, and what actions add.

use super::Change;
use super::row::index;
use crate::db::{P, Res, Stop, fault, refuse};
use crate::num::{self, Num};
use crate::refusal::Refusal;
use crate::run::{Env, Run, legal};
use crate::value::{T, Val};
use num_traits::{Signed, Zero};
use std::collections::BTreeMap;

/// Item to quantity, in order of id.
type Claims = BTreeMap<i64, Num>;

impl Run<'_> {
    /// Works out what the record claims now and moves the difference with what it claimed before.
    pub fn claim(&self, c: &Change) -> Res<()> {
        for (s, stock) in self.m.stocks.iter().enumerate().filter(|(_, s)| s.claims.iter().any(|x| x.ty == c.ty)) {
            let now = self.claims_of(s, c)?;
            let key = [index(s), index(c.ty), P::Int(c.new.id())];
            let mut before = Claims::new();
            if c.rec.is_some() {
                for row in self.db.query("SELECT item, quantity FROM engine.stock_claims WHERE stock = $1::bigint AND ty = $2::bigint AND rec = $3::bigint", &key)? {
                    before.insert(row.id(0)?, num::int(row.id(1)?));
                }
            }
            if before == now {
                continue;
            }
            if !before.is_empty() {
                self.db.exec("DELETE FROM engine.stock_claims WHERE stock = $1::bigint AND ty = $2::bigint AND rec = $3::bigint", &key)?;
            }
            if !now.is_empty() {
                let mut params = key.to_vec();
                params.push(P::Ints(now.keys().copied().collect()));
                let quantities: Option<Vec<i64>> = now.values().map(num::to_i64).collect();
                params.push(P::Ints(quantities.filter(|q| q.iter().all(|n| *n <= num::MAX_INT)).ok_or_else(|| Refusal::plain("overflow"))?));
                self.db.exec("INSERT INTO engine.stock_claims SELECT $1::bigint, $2::bigint, $3::bigint, i, q FROM unnest($4::bigint[], $5::bigint[]) AS x (i, q)", &params)?;
            }
            let mut difference = before;
            for (item, n) in now {
                *difference.entry(item).or_insert_with(Num::zero) -= n;
            }
            for (item, n) in difference.into_iter().filter(|(_, n)| !n.is_zero()) {
                self.change_level(stock.ty, stock.field, item, &n, &stock.spec)?;
            }
        }
        Ok(())
    }

    fn claims_of(&self, s: usize, c: &Change) -> Res<Claims> {
        let mut all = Claims::new();
        for claim in self.m.stocks[s].claims.iter().filter(|x| x.ty == c.ty && self.in_states(&c.new, &x.states)) {
            let env = Env { rec: Some(c.new.clone()), ..Env::default() };
            let items = match (self.eval(&claim.items, &env)?, claim.item) {
                (Val::List(items), Some(f)) => items.iter().map(|i| (i.vals[f].as_ref(), Some(i.clone()))).collect(),
                (Val::Ref(id), None) => vec![(Some(id), self.record(self.m.stocks[s].ty, id)?)],
                _ => Vec::new(),
            };
            for (id, item) in items {
                let Some(id) = id else { continue };
                let env = Env { item, ..env.clone() };
                if !self.holds(claim.when.as_ref(), &env)? {
                    continue;
                }
                let n = match &claim.quantity {
                    None => num::int(1),
                    Some(ex) => match self.number(ex, &env)? {
                        Some(n) => n,
                        None => return refuse("no_value"),
                    },
                };
                if n.is_negative() {
                    return refuse("bad_amount");
                }
                if n.is_positive() {
                    *all.entry(id).or_insert_with(Num::zero) += n;
                }
            }
        }
        Ok(all)
    }

    pub fn add_stock(&self, s: usize, item: &Val, quantity: &Val, can_reduce: bool) -> Res<()> {
        let (Some(item), Some(n)) = (item.as_ref(), quantity.as_num()) else { return refuse("no_value") };
        if n.is_negative() && !can_reduce {
            return refuse("bad_amount");
        }
        let stock = &self.m.stocks[s];
        if n.is_zero() { Ok(()) } else { self.change_level(stock.ty, stock.field, item, n, &stock.spec) }
    }

    fn change_level(&self, ty: usize, f: usize, item: i64, by: &Num, spec: &crate::refusal::ErrSpec) -> Res<()> {
        let Some(r) = self.record(ty, item)? else { return fault("the stocked record is not there") };
        let level = r.vals[f].as_num().cloned().unwrap_or_else(Num::zero) + by;
        if level.is_negative() {
            return Err(Stop::Refuse(Refusal::of("out_of_stock", spec)));
        }
        self.write_field(&r, f, legal(&T::Int, Val::Num(level))?)?;
        Ok(())
    }
}
