//! What an accepted call writes (§8.2). Every record that is created or changed goes through the same steps:
//! `prepare` works out the stored Derived fields and the entries tied to the event, `write` stores the record
//! and applies them in the order of the norm.

pub mod booking;
pub mod follow;
pub mod last;
pub mod ledger;
pub mod row;
pub mod rules;
pub mod series;
pub mod stock;

use crate::db::{P, Res, Stop};
use crate::model::{Applies, CREATED, ID, Source, Trigger};
use crate::run::{Env, Run, legal};
use crate::value::{R, Rec, T, TyId, Val};
use std::sync::Arc;

/// One record on its way into the database.
pub struct Change {
    pub ty: TyId,
    /// Before the change; `None` if the record is created.
    pub rec: Option<R>,
    pub new: R,
    pub moves: Vec<Moved>,
    /// The action whose target this is.
    pub action: Option<usize>,
    pub input: Option<R>,
    pub by_clock: bool,
}

/// A move of one Lifecycle; `from` is `None` for a record that is created.
#[derive(Clone, Debug)]
pub struct Moved {
    pub lifecycle: usize,
    pub from: Option<String>,
    pub to: String,
}

/// What the entries tied to a change came to, before anything is written.
#[derive(Default)]
pub struct Effects {
    /// Stock, item and quantity of each `add`, and if it can be negative.
    adds: Vec<(usize, Val, Val, bool)>,
    lines: Vec<ledger::NewLine>,
    charges: Vec<ledger::NewCharge>,
    payments: Vec<ledger::NewPayment>,
    pub series: Vec<series::Round>,
    /// What each action adds to the row of its target: the last clock, the digest of a key.
    pub extra: Vec<(&'static str, P, &'static str)>,
}

impl Change {
    /// The creation of a record: a move from `none` to the first state of each of its Lifecycles.
    pub fn creation(run: &Run, mut new: Rec) -> Change {
        let lifecycles = &run.ty(new.ty).lifecycles;
        let moves: Vec<Moved> = lifecycles.iter().map(|l| Moved { lifecycle: *l, from: None, to: run.m.lifecycles[*l].initial.clone() }).collect();
        for m in &moves {
            new.vals[run.m.lifecycles[m.lifecycle].field] = Val::text(&m.to);
        }
        Change { ty: new.ty, rec: None, new: Arc::new(new), moves, action: None, input: None, by_clock: false }
    }

    pub fn env(&self) -> Env {
        Env { rec: self.rec.clone(), new: Some(self.new.clone()), input: self.input.clone(), ..Env::default() }
    }

    /// Does this event set the entry off (§8.2)?
    pub fn fires(&self, on: &Trigger) -> bool {
        match on {
            Trigger::Action(a) => self.action == Some(*a),
            Trigger::Move { lifecycle, from, to, timed_only } => {
                let named = |all: &Option<Vec<String>>, state: &str| all.as_ref().is_none_or(|all| all.iter().any(|s| s == state));
                (self.by_clock || !timed_only)
                    && self.moves.iter().any(|m| m.lifecycle == *lifecycle && named(from, m.from.as_deref().unwrap_or("none")) && named(to, &m.to))
            }
        }
    }
}

impl Run<'_> {
    pub fn applies(&self, a: &Applies, env: &Env) -> Res<bool> {
        Ok(self.has_role(a.roles.as_ref()) && self.holds(a.when.as_ref(), env)?)
    }

    /// A record with its `id`, `created` and the defaults of its fields.
    pub fn blank(&self, ty: TyId) -> Res<Rec> {
        let mut vals: Vec<Val> = self.ty(ty).fields.iter().map(|f| if let T::List(_) = f.ty() { Val::List(Arc::default()) } else { f.default.clone() }).collect();
        vals[ID] = Val::Ref(self.next_id(ty)?);
        vals[CREATED] = Val::Time(self.now);
        Ok(Rec { ty, vals })
    }

    /// Steps 10 c) and d): the entries that this change sets off, worked out in the order in which they will be
    /// written. A `null` or a negative amount is refused only when it is written.
    pub fn prepare(&self, c: &mut Change) -> Res<Effects> {
        for d in self.m.derived.iter().filter(|d| d.ty == c.ty) {
            for (on, applies, value) in &d.on {
                if !c.fires(on) {
                    continue;
                }
                let env = c.env();
                if self.applies(applies, &env)? {
                    let v = self.stored(self.m.field(d.ty, d.field), self.eval(value, &env)?)?;
                    let mut new = (*c.new).clone();
                    new.vals[d.field] = v;
                    c.new = Arc::new(new);
                }
                break;
            }
        }
        let env = c.env();
        let mut e = Effects::default();
        if let Some(action) = c.action {
            for (s, stock) in self.m.stocks.iter().enumerate() {
                for add in stock.adds.iter().filter(|a| a.action == action) {
                    if self.applies(&add.applies, &env)? {
                        e.adds.push((s, self.eval(&add.item, &env)?, legal(&T::Int, self.eval(&add.quantity, &env)?)?, add.can_reduce));
                    }
                }
            }
        }
        for (b, balance) in self.m.balances.iter().enumerate() {
            for entry in balance.entries.iter().filter(|x| c.fires(&x.on)) {
                if self.applies(&entry.applies, &env)? {
                    let (holder, amount) = (self.eval(&entry.holder, &env)?, legal(&T::Int, self.eval(&entry.amount, &env)?)?);
                    e.lines.push(ledger::NewLine { balance: b, holder, amount, floor: entry.floor, spec: entry.spec.clone() });
                }
            }
        }
        for (a, receivable) in self.m.receivables.iter().enumerate() {
            for entry in receivable.charges.iter().filter(|x| c.fires(&x.on)) {
                if self.applies(&entry.applies, &env)? {
                    e.charges.push(self.new_charge(a, entry, &env)?);
                }
            }
            if let Some(p) = receivable.payments.as_ref().filter(|p| c.action == Some(p.action)) {
                e.payments.push(self.new_payment(a, p, &env)?);
            }
        }
        if let Some(action) = c.action {
            e.series = self.plan_series(action, &env)?;
        }
        Ok(e)
    }

    /// Step 12 for one record. At its end `c.new` is the record as it is in the database.
    pub fn write(&self, c: &mut Change, e: &Effects) -> Res<()> {
        self.keep_rules(c)?;
        let mut new = (*c.new).clone();
        self.give_numbers(c, &mut new)?;
        self.give_codes(c, &mut new)?;
        c.new = Arc::new(new);
        self.write_row(c.rec.as_deref(), &c.new, &e.extra)?;
        self.no_rate_overlap(&c.new)?;
        self.write_items(c)?;
        if c.rec.is_none() {
            self.open_balances(c)?;
        }
        self.book(c).inspect_err(|e| self.s.by_interval.set(matches!(e, Stop::Refuse(_))))?;
        self.assign(c)?;
        self.claim(c)?;
        for (stock, item, quantity, can_reduce) in &e.adds {
            self.add_stock(*stock, item, quantity, *can_reduce)?;
        }
        for l in &e.lines {
            self.write_line(l)?;
        }
        for ch in &e.charges {
            self.write_charge(ch)?;
        }
        for p in &e.payments {
            self.write_payment(c, p)?;
        }
        self.payments_still_fit(c)?;
        self.reload(c)
    }
    pub fn reload(&self, c: &mut Change) -> Res<()> {
        if let Some(r) = self.record(c.ty, c.new.id())? {
            c.new = r;
        }
        Ok(())
    }

    /// STORE for a record that is not the target of the call.
    pub fn store(&self, mut c: Change) -> Res<Change> {
        let e = self.prepare(&mut c)?;
        self.write(&mut c, &e)?;
        Ok(c)
    }

    /// The items that are records of their own, each through STORE. They exist only since their parent does.
    fn write_items(&self, c: &Change) -> Res<()> {
        if c.rec.is_some() {
            return Ok(());
        }
        for (f, field) in self.ty(c.ty).fields.iter().enumerate() {
            let (Source::Children(_), Val::List(items)) = (&field.source, &c.new.vals[f]) else { continue };
            for item in items.iter() {
                self.store(Change::creation(self, (**item).clone()))?;
            }
        }
        Ok(())
    }

    /// The items of an input as items of a list of `parent`: the fields of the same names, the copies, and an
    /// identity if they are records.
    pub fn take_items(&self, ty: TyId, list: usize, parent: i64, items: &[R]) -> Res<Vec<R>> {
        let field = self.m.field(ty, list);
        let T::List(form) = field.ty() else { return Ok(Vec::new()) };
        let mut all = Vec::with_capacity(items.len());
        for from in items {
            let mut item = if let Source::Children(p) = field.source {
                let mut item = self.blank(*form)?;
                item.vals[p] = Val::Ref(parent);
                item
            } else {
                Rec { ty: *form, vals: self.ty(*form).fields.iter().map(|f| f.default.clone()).collect() }
            };
            for (from, v) in self.ty(from.ty).fields.iter().zip(&from.vals).filter(|(f, _)| f.sent) {
                let Some(to) = self.ty(*form).field(&from.name) else { continue };
                item.vals[to] = match v {
                    Val::List(inner) => Val::List(Arc::new(self.take_items(*form, to, item.id(), inner)?)),
                    v => self.stored(self.m.field(*form, to), v.clone())?,
                };
            }
            all.push(Arc::new(self.fill_copies(item)?));
        }
        Ok(all)
    }
    /// The copies are paths over the item itself.
    pub fn fill_copies(&self, mut item: Rec) -> Res<Rec> {
        let t = self.ty(item.ty);
        let before = Arc::new(item.clone());
        for (f, field) in t.fields.iter().enumerate() {
            if let Some(path) = &field.copy {
                item.vals[f] = self.stored(field, self.eval(path, &Env::row(&before))?)?;
            }
        }
        Ok(item)
    }
}
