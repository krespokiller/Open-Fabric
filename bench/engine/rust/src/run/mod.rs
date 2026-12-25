//! What a call has in its hands while it runs: the sheet, one transaction, the clock, the caller, and what it
//! has already read.

pub mod calendar;
pub mod eval;
pub mod money;
pub mod rate;
pub mod select;

use crate::db::{Db, P, Res, Row, Stop, Visitor, fault};
use crate::expr::ir::RateRow;
use crate::json::Json;
use crate::model::{Field, Model, Source, Type};
use crate::num;
use crate::refusal::Refusal;
use crate::sql;
use crate::value::{R, Rec, T, TyId, Val};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::sync::Arc;

/// Who calls. In a move made by the clock both are `None`.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Caller {
    pub role: Option<String>,
    /// The record of the actor; the back office and `public` have none.
    pub id: Option<i64>,
}

impl Caller {
    pub fn is_admin(&self) -> bool {
        self.id.is_none() && self.role.as_deref() == Some("admin")
    }
    /// One word for each caller, for repeat keys and the history.
    pub fn word(&self) -> String {
        match (self.id, &self.role) {
            (Some(id), _) => format!("record {id}"),
            (None, Some(role)) => role.clone(),
            (None, None) => "clock".into(),
        }
    }
}

/// What was read in this transaction. Forgotten whenever something is written.
#[derive(Default)]
struct Seen {
    records: HashMap<(TyId, i64), Option<R>>,
    /// Is this record in reach of this caller?
    reach: HashMap<(TyId, i64), bool>,
    covers: HashMap<(usize, i64, i64), Arc<money::Cover>>,
    /// Records that are rows of a Rate table, by the address of the table in the sheet.
    rates: HashMap<usize, Arc<Vec<RateRow>>>,
}

/// The Secret code, and the record with the code that was not given.
#[derive(Clone)]
pub struct WrongTry {
    pub code: usize,
    pub rec: R,
}

#[derive(Default)]
pub struct State {
    seen: RefCell<Seen>,
    /// Records written by this call, for the Unique keys at its end.
    pub touched: RefCell<Vec<(TyId, i64)>>,
    /// The last refusal came from an Interval (§9.19, conflicts).
    pub by_interval: Cell<bool>,
    /// A wrong try of a Secret code, to be counted after the call (§9.22).
    pub wrong_try: RefCell<Option<WrongTry>>,
    /// Live fields that are being worked out, one inside the other.
    depth: Cell<usize>,
}

/// Names that an expression can use, with their values. A name that is not there has no value.
#[derive(Clone, Default)]
pub struct Env {
    pub rec: Option<R>,
    pub new: Option<R>,
    pub row: Option<R>,
    pub outer: Option<R>,
    pub item: Option<R>,
    pub input: Option<R>,
    pub period: Option<i64>,
    pub code_matches: bool,
}

impl Env {
    pub fn row(r: &R) -> Env {
        Env { row: Some(r.clone()), ..Env::default() }
    }
}

#[derive(Clone)]
pub struct Run<'a> {
    pub m: &'a Model,
    pub db: &'a Db,
    pub s: &'a State,
    pub visitor: &'a Visitor,
    pub now: i64,
    pub today: i64,
    pub caller: Caller,
}

impl<'a> Run<'a> {
    pub fn at(&self, now: i64) -> Run<'a> {
        Run { now, today: self.m.zone.day(now), ..self.clone() }
    }
    /// The same transaction for somebody else.
    pub fn as_caller(&self, caller: Caller) -> Run<'a> {
        self.s.seen.borrow_mut().reach.clear();
        Run { caller, ..self.clone() }
    }
    pub fn has_role(&self, roles: Option<&Vec<String>>) -> bool {
        roles.is_none_or(|all| self.caller.role.as_ref().is_some_and(|r| all.contains(r)))
    }
    pub fn ty(&self, ty: TyId) -> &'a Type {
        &self.m.types[ty]
    }

    /// To be called after everything that writes.
    pub fn forget(&self) {
        *self.s.seen.borrow_mut() = Seen::default();
    }

    /// Runs `f` so that nothing of it stays if it is refused.
    pub fn attempt<X>(&self, f: impl FnOnce() -> Res<X>) -> Res<Result<X, Refusal>> {
        self.within(f, true)
    }
    /// Runs `f` and undoes it in any case.
    pub fn rehearse<X>(&self, f: impl FnOnce() -> Res<X>) -> Res<Result<X, Refusal>> {
        self.within(f, false)
    }
    fn within<X>(&self, f: impl FnOnce() -> Res<X>, keep: bool) -> Res<Result<X, Refusal>> {
        let touched = self.s.touched.borrow().clone();
        let point = self.db.savepoint()?;
        let done = f();
        match done {
            Ok(x) if keep => {
                self.db.release(point)?;
                return Ok(Ok(x));
            }
            Ok(_) | Err(Stop::Refuse(_)) => {}
            Err(other) => return Err(other),
        }
        self.db.rollback_to(point)?;
        self.forget();
        *self.s.touched.borrow_mut() = touched;
        match done {
            Ok(x) => Ok(Ok(x)),
            Err(Stop::Refuse(r)) => Ok(Err(r)),
            Err(other) => Err(other),
        }
    }

    // ---- Reading records.

    /// The columns of a type, in the order of its fields.
    pub fn columns(&self, ty: TyId) -> String {
        let all: Vec<String> = self.ty(ty).fields.iter().filter(|f| f.is_column()).map(sql::read_column).collect();
        all.join(", ")
    }

    /// Turns rows that begin with `columns` into records, with the items that are records of their own.
    pub fn records(&self, ty: TyId, rows: &[Row]) -> Res<Vec<R>> {
        let t = self.ty(ty);
        let mut all = Vec::with_capacity(rows.len());
        for row in rows {
            let mut vals = Vec::with_capacity(t.fields.len());
            let mut i = 0;
            for f in &t.fields {
                if !f.is_column() {
                    vals.push(Val::Null);
                    continue;
                }
                let v = row.value(i, f.ty())?;
                vals.push(if let T::List(items) = f.ty() { self.plain_list(*items, &v)? } else { v });
                i += 1;
            }
            all.push(Rec { ty, vals });
        }
        for (f, field) in t.fields.iter().enumerate() {
            let (T::List(items), Source::Children(parent)) = (field.ty(), &field.source) else { continue };
            self.children(&mut all, f, *items, *parent)?;
        }
        Ok(all.into_iter().map(|r| self.keep(r)).collect())
    }
    fn keep(&self, r: Rec) -> R {
        let r = Arc::new(r);
        self.s.seen.borrow_mut().records.insert((r.ty, r.id()), Some(r.clone()));
        r
    }

    fn children(&self, parents: &mut [Rec], list: usize, items: TyId, parent: usize) -> Res<()> {
        let ids: Vec<i64> = parents.iter().map(Rec::id).collect();
        let t = self.ty(items);
        let found = if ids.is_empty() {
            Vec::new()
        } else {
            let sql = format!("SELECT {} FROM {} WHERE {} = ANY ($1::bigint[]) ORDER BY id", self.columns(items), t.table, sql::column(&t.fields[parent].name));
            self.records(items, &self.db.query(&sql, &[P::Ints(ids)])?)?
        };
        let mut by_parent: HashMap<i64, Vec<R>> = HashMap::new();
        for r in found {
            by_parent.entry(r.vals[parent].as_ref().unwrap_or(0)).or_default().push(r);
        }
        for p in parents {
            p.vals[list] = Val::List(Arc::new(by_parent.remove(&p.id()).unwrap_or_default()));
        }
        Ok(())
    }

    /// The items kept as JSON inside their record.
    fn plain_list(&self, form: TyId, v: &Val) -> Res<Val> {
        let Some(text) = v.as_str() else { return Ok(Val::List(Arc::default())) };
        let json = Json::parse(text.as_bytes()).map_err(Stop::Fault)?;
        self.unpack_list(form, &json).map_or_else(|| fault("a stored list has another form"), Ok)
    }

    /// A record of a form as JSON, and back. Used for plain lists and for the calls that a waiting list keeps.
    pub fn pack(&self, r: &Rec) -> Json {
        let fields = self.ty(r.ty).fields.iter().zip(&r.vals);
        Json::Obj(fields.map(|(f, v)| (f.name.clone(), if let Val::List(items) = v { Json::Arr(items.iter().map(|i| self.pack(i)).collect()) } else { v.to_json() })).collect())
    }
    pub fn unpack(&self, form: TyId, j: &Json) -> Option<Rec> {
        let read = |f: &Field| match (f.ty(), j.get(&f.name)) {
            (T::List(items), Some(j)) => self.unpack_list(*items, j),
            (_, None | Some(Json::Null)) => Some(Val::Null),
            // A reference that named no record is kept as 0.
            (T::Ref(_), Some(Json::Num(n))) if n == "0" => Some(Val::Ref(0)),
            (t, Some(j)) => t.read(j),
        };
        Some(Rec { ty: form, vals: self.ty(form).fields.iter().map(read).collect::<Option<_>>()? })
    }
    fn unpack_list(&self, form: TyId, j: &Json) -> Option<Val> {
        let items: Option<Vec<R>> = j.items().iter().map(|i| self.unpack(form, i).map(Arc::new)).collect();
        items.map(|i| Val::List(Arc::new(i)))
    }

    pub fn record(&self, ty: TyId, id: i64) -> Res<Option<R>> {
        if id < 1 {
            return Ok(None);
        }
        if let Some(r) = self.s.seen.borrow().records.get(&(ty, id)) {
            return Ok(r.clone());
        }
        self.load(ty, &[id])?;
        Ok(self.s.seen.borrow().records.get(&(ty, id)).cloned().flatten())
    }
    /// Reads these records at once, so that `record` finds them.
    pub fn load(&self, ty: TyId, ids: &[i64]) -> Res<()> {
        let missing: Vec<i64> = ids.iter().copied().filter(|id| *id > 0 && !self.s.seen.borrow().records.contains_key(&(ty, *id))).collect();
        if missing.is_empty() {
            return Ok(());
        }
        let sql = format!("SELECT {} FROM {} WHERE id = ANY ($1::bigint[])", self.columns(ty), self.ty(ty).table);
        let rows = self.db.query(&sql, &[P::Ints(missing.clone())])?;
        self.records(ty, &rows)?;
        let mut seen = self.s.seen.borrow_mut();
        for id in missing {
            seen.records.entry((ty, id)).or_insert(None);
        }
        Ok(())
    }

    // ---- Reach (§9.3).

    pub fn in_reach(&self, ty: TyId, id: i64) -> Res<bool> {
        if let Some(known) = self.s.seen.borrow().reach.get(&(ty, id)) {
            return Ok(*known);
        }
        self.look(ty, &[id])?;
        Ok(self.s.seen.borrow().reach.get(&(ty, id)).copied().unwrap_or(false))
    }
    /// Finds out at once which of these records are in reach.
    pub fn look(&self, ty: TyId, ids: &[i64]) -> Res<()> {
        let open: Vec<i64> = ids.iter().copied().filter(|id| !self.s.seen.borrow().reach.contains_key(&(ty, *id))).collect();
        if open.is_empty() {
            return Ok(());
        }
        let reached = if open.iter().any(|id| *id > 0) { self.reachable(ty, " AND id = ANY ($1::bigint[])", vec![P::Ints(open.clone())])? } else { Vec::new() };
        let mut seen = self.s.seen.borrow_mut();
        for id in open {
            seen.reach.insert((ty, id), false);
        }
        for r in reached {
            seen.reach.insert((ty, r.id()), true);
        }
        Ok(())
    }

    /// Can this caller reach rows of the type at all, and with a filter?
    pub fn reach_rules(&self, ty: TyId) -> Option<Vec<&'a crate::sql::Filter>> {
        let role = self.caller.role.as_deref().unwrap_or("");
        let rules = self.ty(ty).rows.as_deref().unwrap_or_default();
        let own: Vec<_> = rules.iter().filter(|r| r.roles.iter().any(|x| x == role)).collect();
        if own.is_empty() {
            return (role == "admin" || self.m.actor.is_none()).then(Vec::new);
        }
        // One entry without a filter reaches every row.
        if own.iter().any(|r| r.filter.is_none()) { Some(Vec::new()) } else { Some(own.iter().filter_map(|r| r.filter.as_ref()).collect()) }
    }

    /// The records in reach that satisfy a piece of SQL (`" AND …"`), read under row security.
    pub fn reachable(&self, ty: TyId, and: &str, params: Vec<P>) -> Res<Vec<R>> {
        let Some(rules) = self.reach_rules(ty) else { return Ok(Vec::new()) };
        let sql = format!("SELECT {} FROM {} WHERE true{and}", self.columns(ty), self.ty(ty).table);
        let rows = self.db.query_as(self.visitor, self.settings(), &sql, &params)?;
        let found = self.records(ty, &rows)?;
        let mut all = Vec::with_capacity(found.len());
        for r in found {
            if self.passes(&rules, &r)? {
                all.push(r);
            }
        }
        Ok(all)
    }
    pub fn passes(&self, rules: &[&crate::sql::Filter], r: &R) -> Res<bool> {
        let env = Env::row(r);
        for f in rules {
            if self.is_true(&f.ex, &env)? {
                return Ok(true);
            }
        }
        Ok(rules.is_empty())
    }

    pub fn settings(&self) -> [String; 4] {
        [
            self.caller.role.clone().unwrap_or_default(),
            self.caller.id.map(|i| i.to_string()).unwrap_or_default(),
            crate::time::write_time(self.now),
            crate::time::write_day(self.today),
        ]
    }

    /// A value as a field keeps it (§3.4).
    pub fn stored(&self, field: &Field, v: Val) -> Res<Val> {
        legal(field.ty(), v)
    }
    pub fn next_id(&self, ty: TyId) -> Res<i64> {
        let row = self.db.first(&format!("SELECT nextval('engine.seq_{ty}')"), &[])?;
        row.map_or_else(|| fault("a sequence gave nothing"), |r| r.id(0))
    }
}

/// Rounds a decimal and refuses what is outside its type.
pub fn legal(t: &T, v: Val) -> Res<Val> {
    let Val::Num(n) = &v else { return Ok(v) };
    let n = if *t == T::Dec { num::to_decimal(n) } else { n.clone() };
    let fine = if *t == T::Dec { num::fits_decimal(&n) } else { num::fits_int(&n) };
    if fine { Ok(Val::Num(n)) } else { crate::db::refuse("overflow") }
}
