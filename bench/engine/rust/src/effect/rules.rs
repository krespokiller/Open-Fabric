//! The rules of a Record (§9.1), for inputs and for what is stored.

use super::Change;
use crate::db::{P, Res, refuse};
use crate::model::{Field, ListRules, Owner, Source};
use crate::num::Num;
use crate::run::rate::rate_row;
use crate::run::{Env, Run};
use crate::db::cast;
use crate::sql::{key_of, pg_type};
use crate::value::{R, Rec, T, Val};
use num_traits::Zero;
use std::cmp::Ordering;

/// `min`, `max`, `length` and the type itself. `null` is looked at elsewhere.
pub fn value_fits(f: &Field, v: &Val) -> bool {
    let within = |limit: &Option<Val>, wrong: Ordering| limit.as_ref().is_none_or(|l| v.compare(l) != Some(wrong));
    let level = f.owner != Owner::Level || v.as_num().is_none_or(|n| *n >= Num::zero());
    let legal = match (f.ty(), v) {
        (T::Text, Val::Text(s)) => (f.length.0..=f.length.1).contains(&s.chars().count()),
        (T::Choice(options), Val::Text(s)) => options.iter().any(|o| **o == **s),
        (T::Choices(options), Val::Words(w)) => w.iter().all(|w| options.contains(w)),
        _ => true,
    };
    v.is_null() || level && legal && within(&f.min, Ordering::Less) && within(&f.max, Ordering::Greater)
}

/// Which checks of a list are made: those that need nothing else, or those that wait for the references (§9.1).
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum When {
    Early,
    Late,
    Both,
}

impl Run<'_> {
    /// The checks of one list over its items.
    pub fn list_fits(&self, rules: &ListRules, items: &[R], env: &Env, when: When) -> Res<bool> {
        let now = |late: bool| when == When::Both || late == (when == When::Late);
        let is_copy = |f: usize| items.first().is_some_and(|i| self.m.field(i.ty, f).is_copy);
        if now(false) && !(rules.min_items..=rules.max_items).contains(&items.len()) {
            return Ok(false);
        }
        if let Some(f) = rules.unique_by.filter(|f| now(is_copy(*f))) {
            let mut seen: Vec<&Val> = Vec::new();
            for v in items.iter().map(|i| &i.vals[f]).filter(|v| !v.is_null()) {
                if seen.iter().any(|s| *s == v || s.compare(v) == Some(Ordering::Equal)) {
                    return Ok(false);
                }
                seen.push(v);
            }
        }
        if let Some(t) = rules.total.as_ref().filter(|t| now(is_copy(t.field))) {
            let sum = items.iter().filter_map(|i| i.vals[t.field].as_num()).fold(Num::zero(), |a, b| a + b);
            if t.min.as_ref().is_some_and(|m| sum < *m) || t.max.as_ref().is_some_and(|m| sum > *m) {
                return Ok(false);
            }
        }
        if let Some(a) = rules.at_least.as_ref().filter(|a| now(a.late)) {
            if self.holds(a.when.as_ref(), env)? {
                let mut n = 0;
                for i in items {
                    n += usize::from(self.is_true(&a.filter, &Env { item: Some(i.clone()), ..env.clone() })?);
                }
                return Ok(n >= a.n);
            }
        }
        Ok(true)
    }

    /// `bad_record` if the record breaks a rule of its type. A unit that is still to be chosen can be missing.
    pub fn keep_rules(&self, c: &Change) -> Res<()> {
        let chosen_later = |f: usize| self.m.assigns.iter().any(|a| a.ty == c.ty && a.into == f && c.action.is_some_and(|x| a.by_action.contains_key(&x)));
        if self.rules_hold(&c.new, &chosen_later)? { Ok(()) } else { refuse("bad_record") }
    }
    fn rules_hold(&self, r: &Rec, later: &dyn Fn(usize) -> bool) -> Res<bool> {
        for (f, (field, v)) in self.ty(r.ty).fields.iter().zip(&r.vals).enumerate() {
            if let (Val::List(items), Source::Column | Source::Children(_)) = (v, &field.source) {
                if let Some(rules) = &field.list {
                    if !self.list_fits(rules, items, &Env::default(), When::Both)? {
                        return Ok(false);
                    }
                }
                // Items with a type of their own are checked when they are stored.
                if field.is_column() {
                    for i in items.iter() {
                        if !self.rules_hold(i, &|_| false)? {
                            return Ok(false);
                        }
                    }
                }
                continue;
            }
            if field.is_live() {
                continue;
            }
            // `number` is given after this check.
            let missing = v.is_null() && field.required && field.number.is_none() && !later(f);
            if missing || !value_fits(field, v) {
                return Ok(false);
            }
        }
        Ok(true)
    }

    pub fn give_numbers(&self, c: &Change, new: &mut Rec) -> Res<()> {
        if c.rec.is_some() {
            return Ok(());
        }
        let t = self.ty(c.ty);
        for (f, field) in t.fields.iter().enumerate() {
            let Some(n) = &field.number else { continue };
            let mut sql = format!("SELECT max({}) FROM {} WHERE true", crate::sql::column(&field.name), t.table);
            let mut params = Vec::new();
            for p in &n.per {
                let per = &t.fields[*p];
                params.push(crate::db::param_as(&new.vals[*p], pg_type(per.ty())).unwrap_or(P::Null));
                let value = cast(params.len(), pg_type(per.ty()));
                let value = if crate::sql::is_long(per) { format!("engine.digest({value})") } else { value };
                sql.push_str(&format!(" AND {} IS NOT DISTINCT FROM {value}", key_of(per)));
            }
            let highest = self.db.first(&sql, &params)?.map(|r| r.int(0)).transpose()?.flatten();
            let v = Val::int(highest.map_or(n.start, |h| h + 1));
            new.vals[f] = self.stored(field, v)?;
            if !value_fits(field, &new.vals[f]) {
                return refuse("bad_record");
            }
        }
        Ok(())
    }

    /// Two rows of a Rate table that could both answer (§9.18).
    pub fn no_rate_overlap(&self, new: &Rec) -> Res<()> {
        for table in self.m.rate_records.iter().filter(|t| t.ty == new.ty) {
            let own = rate_row(table, new);
            let sql = format!("SELECT {} FROM {} WHERE id <> $1::bigint", self.columns(new.ty), self.ty(new.ty).table);
            let others = self.records(new.ty, &self.db.query(&sql, &[P::Int(new.id())])?)?;
            for other in others.iter().map(|r| rate_row(table, r)) {
                if other.valid_from == own.valid_from && other.keys.iter().zip(&own.keys).all(|(a, b)| crate::load::pieces::keys_touch(a, b)) {
                    return refuse("rate_overlap");
                }
            }
        }
        Ok(())
    }
}
