//! Waiting lists (§9.24): entering, offering and giving places.

use super::act::Ready;
use super::input::Given;
use crate::db::{P, Res, Stop, refuse};
use crate::json::Json;
use crate::model::{Waiting, entry};
use crate::refusal::Refusal;
use crate::run::{Caller, Env, Run};
use crate::sql::{column, key_of};
use crate::value::{R, Rec, Val};
use std::sync::Arc;

/// The refusals that a waiting list takes in.
const FULL: [&str; 4] = ["over_limit", "out_of_stock", "no_room", "no_unit"];

/// The value of `group` for a call.
fn group_of(ready: &Ready, w: &Waiting) -> Res<Val> {
    let env = Env { rec: ready.rec.clone(), input: Some(ready.input.clone()), ..Env::default() };
    let v = ready.run.eval(&w.group, &env)?;
    ready.run.stored(ready.run.m.field(w.entry_ty, entry::GROUP), v)
}

impl Run<'_> {
    /// Steps 5 to 14, and for an action with a waiting list what the offers and the own place need.
    pub fn go_with_offers(&self, ready: &Ready, clock: i64) -> Res<super::act::Done> {
        let done = ready.go(clock)?;
        let Some(list) = ready.action.waiting.filter(|_| !done.as_is) else { return Ok(done) };
        let w = &self.m.waitings[list];
        let group = group_of(ready, w)?;
        if group.is_null() {
            return Ok(done);
        }
        self.offers_still_hold(w, &group, clock)?;
        if let Some(id) = self.caller.id {
            for own in self.entries(w, &group, " AND person = $2::bigint AND state IN ('waiting', 'offered')", vec![P::Int(id)])? {
                self.write_field(&own, entry::STATE, Val::text("given"))?;
            }
        }
        Ok(done)
    }

    /// Could the persons with an offer still be accepted, one after the other? If not, the first refusal.
    fn offers_still_hold(&self, w: &Waiting, group: &Val, clock: i64) -> Res<()> {
        if w.offer.is_none() {
            return Ok(());
        }
        let me = self.caller.id.unwrap_or(0);
        let offers = self.entries(w, group, " AND state = 'offered' AND person <> $2::bigint", vec![P::Int(me)])?;
        if offers.is_empty() {
            return Ok(());
        }
        let order = self.offer_order(w, &offers)?;
        let tried = self.rehearse(|| {
            for e in order {
                self.try_entry(w, &e, clock, false)?;
            }
            Ok(())
        })?;
        tried.map_err(Stop::Refuse)
    }
    fn offer_order(&self, w: &Waiting, offers: &[R]) -> Res<Vec<R>> {
        let ids: Vec<i64> = offers.iter().map(|r| r.id()).collect();
        let sql = format!("SELECT id FROM {} WHERE id = ANY ($1::bigint[]) ORDER BY \"offered$\", id", self.ty(w.entry_ty).table);
        let rows = self.db.query(&sql, &[P::Ints(ids)])?;
        rows.iter().filter_map(|r| r.id(0).and_then(|id| self.record(w.entry_ty, id)).transpose()).collect()
    }

    /// The entries of a group that satisfy a piece of SQL, in order of id. `$1` is the group.
    fn entries(&self, w: &Waiting, group: &Val, and: &str, more: Vec<P>) -> Res<Vec<R>> {
        let t = self.ty(w.entry_ty);
        let field = &t.fields[entry::GROUP];
        let pg = crate::sql::pg_type(field.ty());
        let value = crate::db::cast(1, pg);
        let value = if crate::sql::is_long(field) { format!("engine.digest({value})") } else { value };
        let mut params = vec![crate::db::param(group)];
        params.extend(more);
        let sql = format!("SELECT {} FROM {} WHERE {} = {value}{and} ORDER BY id", self.columns(w.entry_ty), t.table, key_of(field));
        self.records(w.entry_ty, &self.db.query(&sql, &params)?)
    }

    /// Runs the stored call of an entry as its person: steps 1, 2 and 5 to 14.
    fn try_entry(&self, w: &Waiting, e: &R, clock: i64, offers: bool) -> Res<()> {
        let person = e.vals[entry::PERSON].as_ref().unwrap_or(0);
        let Some(caller) = self.caller_of(person)? else { return refuse("bad_key") };
        let run = self.as_caller(caller);
        let action = &self.m.actions[w.action];
        if !run.may_call(action.roles.as_ref()) {
            return refuse("forbidden_role");
        }
        let row = self.db.first(&format!("SELECT \"input$\"::text FROM {} WHERE id = $1::bigint", self.ty(w.entry_ty).table), &[P::Int(e.id())])?;
        let text = row.map(|r| r.text(0)).transpose()?.flatten().unwrap_or_default();
        let given = Json::parse(text.as_bytes()).ok().and_then(|j| {
            let sent: Vec<bool> = j.list_of("sent").iter().map(|b| b.as_bool().unwrap_or(false)).collect();
            Some(Given { rec: run.unpack(action.input, j.get("input")?)?, sent })
        });
        let Some(given) = given else { return crate::db::fault("a waiting call has another form") };
        let ready = Ready::new(&run, w.action, &given, true)?;
        let done = ready.go(clock)?;
        if offers && !done.as_is {
            run.offers_still_hold(w, &e.vals[entry::GROUP], clock)?;
            run.history(&ready, &done.target)?;
        }
        // What the caller of this transaction reaches is not what this person reaches.
        self.as_caller(self.caller.clone());
        Ok(())
    }

    /// The caller gets a place, if the refusal is one that a list takes in; otherwise the refusal stands.
    pub fn enter(&self, ready: &Ready, refusal: Refusal) -> Res<R> {
        let Some(list) = ready.action.waiting.filter(|_| FULL.contains(&refusal.reason)) else { return Err(refusal.into()) };
        let w = &self.m.waitings[list];
        let Some(person) = self.caller.id else { return Err(refusal.into()) };
        let group = group_of(ready, w)?;
        if group.is_null() {
            return Err(refusal.into());
        }
        if !self.entries(w, &group, " AND person = $2::bigint AND state IN ('waiting', 'offered')", vec![P::Int(person)])?.is_empty() {
            return refuse("already_waiting");
        }
        if let Some(most) = w.max_length {
            let waiting = self.entries(w, &group, " AND state = 'waiting'", Vec::new())?.len();
            if i64::try_from(waiting).unwrap_or(i64::MAX) >= most {
                return Err(refusal.into());
            }
        }
        let mut new: Rec = ready.run.blank(w.entry_ty)?;
        new.vals[entry::PERSON] = Val::Ref(person);
        new.vals[entry::GROUP] = group;
        new.vals[entry::STATE] = Val::text("waiting");
        let input = Json::Obj(vec![
            ("input".into(), self.pack(&ready.input)),
            ("sent".into(), Json::Arr(ready.sent.iter().map(|b| Json::Bool(*b)).collect())),
        ]);
        self.write_row(None, &new, &[("input$", P::Json(input.to_string()), "jsonb")])?;
        self.again(&Arc::new(new))
    }

    /// The same record as it is now.
    pub fn again(&self, r: &R) -> Res<R> {
        self.record(r.ty, r.id())?.ok_or_else(|| Stop::Fault("a record that was written is not there".into()))
    }

    /// Tries the waiting calls of every group (§9.24, Giving).
    pub fn give_places(&self) -> Res<()> {
        for w in &self.m.waitings {
            let t = self.ty(w.entry_ty);
            let group = column(&t.fields[entry::GROUP].name);
            let first = self.db.query(&format!("SELECT min(id) FROM {} WHERE state = 'waiting' GROUP BY {group} ORDER BY 1", t.table), &[])?;
            for row in first {
                let Some(first) = self.record(w.entry_ty, row.id(0)?)? else { continue };
                let waiting = self.entries(w, &first.vals[entry::GROUP], " AND state = 'waiting'", Vec::new())?;
                for e in self.sorted(waiting, &w.order)? {
                    if !self.give(w, &e)? && w.stop {
                        break;
                    }
                }
            }
        }
        Ok(())
    }

    fn give(&self, w: &Waiting, e: &R) -> Res<bool> {
        let try_it = || self.try_entry(w, e, self.now, true);
        let Some(offer) = w.offer else {
            let given = self.attempt(try_it)?.is_ok();
            if given {
                self.write_field(e, entry::STATE, Val::text("given"))?;
            }
            return Ok(given);
        };
        if self.rehearse(try_it)?.is_err() {
            return Ok(false);
        }
        let mut new = (**e).clone();
        new.vals[entry::STATE] = Val::text("offered");
        new.vals[entry::OFFER_UNTIL] = self.moved(&Val::Time(self.now), offer)?;
        let last = self.db.first(&format!("SELECT coalesce(max(\"offered$\"), 0) FROM {}", self.ty(w.entry_ty).table), &[])?;
        let turn = last.map(|r| r.id(0)).transpose()?.unwrap_or(0) + 1;
        self.write_row(Some(e), &new, &[("offered$", P::Int(turn), "bigint")])?;
        Ok(true)
    }

    // ---- History (§9.4).

    /// One line for each accepted write.
    pub fn history(&self, ready: &Ready, target: &R) -> Res<()> {
        let sql = "INSERT INTO engine.history (actor, action, target_type, target, now, input) VALUES ($1::text, $2::text, $3::text, $4::bigint, $5::timestamptz, $6::jsonb)";
        let input = self.pack(&ready.input).to_string();
        let params = [P::Text(self.caller.word()), P::Text(ready.action.name.clone()), P::Text(self.ty(target.ty).name.clone()), P::Int(target.id()), P::Time(ready.run.now), P::Json(input)];
        self.db.exec(sql, &params)?;
        Ok(())
    }

    /// The record of an actor as a caller, with the role that it has now. `None` if it is blocked or not there.
    pub fn caller_of(&self, id: i64) -> Res<Option<Caller>> {
        let Some(actor) = &self.m.actor else { return Ok(None) };
        let Some(r) = self.record(actor.ty, id)? else { return Ok(None) };
        if let Some(ex) = &actor.blocked_when {
            if self.is_true(ex, &Env::row(&r))? {
                return Ok(None);
            }
        }
        let role = match actor.role_field {
            Some(f) => r.vals[f].as_str().unwrap_or("").to_string(),
            None => actor.role.clone(),
        };
        Ok(Some(Caller { role: Some(role), id: Some(id) }))
    }
}
