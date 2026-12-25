//! Steps 5 to 14 of one action (§8.1), for its caller or for a person whose call a waiting list keeps.

use super::input::Given;
use crate::db::{P, Res, Stop, refuse};
use crate::effect::rules::When;
use crate::effect::{Change, Moved};
use crate::model::{Action, Mode, Window};
use crate::num;
use crate::refusal::Refusal;
use crate::run::{Env, Run, WrongTry};
use crate::sql::column;
use crate::value::{R, Val};
use std::cmp::Ordering;
use std::sync::Arc;

/// What step 5 gives: the call with everything it names.
pub struct Ready<'a> {
    pub index: usize,
    pub action: &'a Action,
    /// With the clock of the input, if the action has one.
    pub run: Run<'a>,
    pub input: R,
    pub sent: Vec<bool>,
    pub rec: Option<R>,
    found_by: Vec<(usize, Val)>,
}

pub struct Done {
    pub target: R,
    /// Answered by `as_is`: nothing changed.
    pub as_is: bool,
    /// The key of a new actor, to be given once.
    pub key: Option<String>,
}

impl<'a> Ready<'a> {
    /// Step 5. `known`: the references of the input were found before, by the first call of a waiting person.
    pub fn new(run: &Run<'a>, index: usize, given: &Given, known: bool) -> Res<Ready<'a>> {
        let action = &run.m.actions[index];
        let mut rec = if known { given.rec.clone() } else { run.resolve(&given.rec)? };
        let mut input = Arc::new(rec.clone());
        let (target, found_by) = run.find_target(action, &input)?;
        let but: Vec<usize> = action.find_input.into_iter().collect();
        run.check_refs(&rec, &but)?;
        if !known {
            rec = run.fill_input(&rec)?;
            input = Arc::new(rec);
            if !run.lists_fit(&input, &input, When::Late)? {
                return refuse("bad_input");
            }
        }
        let creates_by_upsert = action.mode == Mode::Upsert && target.is_none();
        if creates_by_upsert {
            let has_value = |to: &usize| action.copies.iter().any(|(i, f)| f == to && !input.vals[*i].is_null());
            if !action.needed.iter().all(has_value) {
                return refuse("bad_input");
            }
        }
        let run = match &action.clock {
            Some((f, _)) => run.at(match &input.vals[*f] {
                Val::Time(t) => *t,
                Val::Day(d) => run.m.zone.day_start(*d),
                _ => run.now,
            }),
            None => run.clone(),
        };
        Ok(Ready { index, action, run, input, sent: given.sent.clone(), rec: target, found_by })
    }

    pub fn env(&self) -> Env {
        Env { rec: self.rec.clone(), input: Some(self.input.clone()), ..Env::default() }
    }

    /// Steps 6 to 14. `clock` is the clock of §4.4, which locks of Secret codes keep.
    pub fn go(&self, clock: i64) -> Res<Done> {
        let run = &self.run;
        let a = self.action;
        if let Some(r) = &self.rec {
            if !a.as_is.is_empty() {
                let code_matches = match a.checks_code {
                    Some(code) => run.code_matches(code, r, &self.input, clock)?,
                    None => false,
                };
                let env = Env { code_matches, ..self.env() };
                for ex in &a.as_is {
                    if run.is_true(ex, &env)? {
                        return Ok(Done { target: r.clone(), as_is: true, key: None });
                    }
                }
            }
        }
        let clock_value = self.in_order()?;
        let (moves, counted) = self.moves()?;
        let env = self.env();
        for w in &a.windows {
            run.window(w, &env)?;
        }
        if let (Some(code), Some(r)) = (a.checks_code, &self.rec) {
            run.check_code(code, r, &self.input, clock)?;
        }

        let mut c = self.build(moves)?;
        let mut effects = run.prepare(&mut c)?;
        let env = c.env();
        for g in &a.guards {
            if run.applies(&g.applies, &env)? && !run.is_true(&g.require, &env)? {
                return Err(Stop::Refuse(Refusal::of(g.reason, &g.spec)));
            }
        }

        if let Some(now) = clock_value {
            effects.extra.push(("clock$", P::Time(now), "timestamptz"));
        }
        let mut key = None;
        if c.rec.is_none() && run.is_actor(c.ty) {
            let new = crate::secret::key()?;
            effects.extra.push(("key$", P::Bytes(crate::secret::digest(new.as_bytes()).to_vec()), "bytea"));
            key = Some(new);
        }
        let series = std::mem::take(&mut effects.series);
        run.write(&mut c, &effects)?;
        for entry in counted {
            let sql = "INSERT INTO engine.move_counts VALUES ($1::bigint, $2::bigint, 1) ON CONFLICT (entry, rec) DO UPDATE SET n = move_counts.n + 1";
            run.db.exec(sql, &[crate::effect::row::index(entry), P::Int(c.new.id())])?;
        }
        if !series.is_empty() {
            run.write_series(series, &c)?;
            run.reload(&mut c)?;
        }
        run.follow(&c)?;
        run.check_uniques()?;
        run.check_limits(a.limits.iter(), &c.env())?;
        Ok(Done { target: c.new, as_is: false, key })
    }

    /// Step 7, first part: the clock of the input does not go back.
    fn in_order(&self) -> Res<Option<i64>> {
        let Some((_, in_order)) = self.action.clock else { return Ok(None) };
        if let (true, Some(r)) = (in_order, &self.rec) {
            let sql = format!("SELECT \"clock$\" FROM {} WHERE id = $1::bigint", self.run.ty(r.ty).table);
            let last = self.run.db.first(&sql, &[P::Int(r.id())])?.map(|row| row.value(0, &crate::value::T::Time)).transpose()?;
            if let Some(Val::Time(last)) = last {
                if self.run.now < last {
                    return refuse("out_of_order");
                }
            }
        }
        Ok(Some(self.run.now))
    }

    /// Step 7: one move for each Lifecycle that knows this action, and the entries whose use is counted.
    fn moves(&self) -> Res<(Vec<Moved>, Vec<usize>)> {
        let env = self.env();
        let (mut all, mut counted) = (Vec::new(), Vec::new());
        for (l, entries) in &self.action.moves {
            let field = self.run.m.lifecycles[*l].field;
            let state = self.rec.as_ref().map(|r| r.vals[field].as_str().unwrap_or("").to_string());
            let mut open = Vec::new();
            for m in entries.iter().filter(|m| m.from.iter().any(|f| f == state.as_deref().unwrap_or("none"))) {
                if self.run.holds(m.applies.when.as_ref(), &env)? {
                    open.push(m);
                }
            }
            if open.is_empty() {
                return Err(Stop::Refuse(Refusal::of("bad_state", &self.run.m.lifecycles[*l].spec)));
            }
            let Some(m) = open.into_iter().find(|m| self.run.has_role(m.applies.roles.as_ref())) else { return refuse("move_forbidden") };
            if let Some(most) = m.max_times {
                if let Some(r) = &self.rec {
                    let key = [crate::effect::row::index(m.entry), P::Int(r.id())];
                    let made = self.run.db.first("SELECT n FROM engine.move_counts WHERE entry = $1::bigint AND rec = $2::bigint", &key)?;
                    if made.map(|row| row.id(0)).transpose()?.unwrap_or(0) >= most {
                        return refuse("too_many_times");
                    }
                }
                counted.push(m.entry);
            }
            all.push(Moved { lifecycle: *l, from: state, to: m.to.clone() });
        }
        Ok((all, counted))
    }

    /// Step 10 a) and b): the record as the call leaves it.
    fn build(&self, moves: Vec<Moved>) -> Res<Change> {
        let (run, a) = (&self.run, self.action);
        let mut c = match &self.rec {
            None => Change::creation(run, run.blank(a.ty)?),
            Some(r) => Change { ty: a.ty, rec: Some(r.clone()), new: r.clone(), moves: Vec::new(), action: None, input: None, by_clock: false },
        };
        let mut new = (*c.new).clone();
        if c.rec.is_none() {
            for (f, v) in &self.found_by {
                new.vals[*f] = run.stored(run.m.field(a.ty, *f), v.clone())?;
            }
        }
        for (i, to) in &a.copies {
            let (from, field) = (run.m.field(self.input.ty, *i), run.m.field(a.ty, *to));
            let v = &self.input.vals[*i];
            let given = self.sent[*i] || !from.default.is_null();
            new.vals[*to] = match v {
                _ if !given && matches!(a.mode, Mode::Change | Mode::Upsert) => continue,
                Val::List(items) => Val::List(Arc::new(run.take_items(a.ty, *to, new.id(), items)?)),
                _ if !given => field.default.clone(),
                v => run.stored(field, v.clone())?,
            };
        }
        let env = self.env();
        for (f, ex) in &a.set {
            new.vals[*f] = run.stored(run.m.field(a.ty, *f), run.eval(ex, &env)?)?;
        }
        for m in moves {
            new.vals[run.m.lifecycles[m.lifecycle].field] = Val::text(&m.to);
            c.moves.retain(|x| x.lifecycle != m.lifecycle);
            c.moves.push(m);
        }
        c.new = Arc::new(new);
        c.action = Some(self.index);
        c.input = Some(self.input.clone());
        Ok(c)
    }
}

impl Run<'_> {
    /// Step 8 (§9.8).
    fn window(&self, w: &Window, env: &Env) -> Res<()> {
        if !self.applies(&w.applies, env)? {
            return Ok(());
        }
        let v = self.eval(&w.value, env)?;
        if v.is_null() || self.window_holds(w, &v, env)? { Ok(()) } else { Err(Stop::Refuse(Refusal::of("outside_window", &w.spec))) }
    }

    fn window_holds(&self, w: &Window, v: &Val, env: &Env) -> Res<bool> {
        for (limit, inside) in [(&w.from, Ordering::Greater), (&w.to, Ordering::Less)] {
            let Some((ex, included)) = limit else { continue };
            let limit = self.eval(ex, env)?;
            let v = if let (Val::Time(_), Val::Day(_)) = (v, &limit) { self.local_day(v).map_or(Val::Null, Val::Day) } else { v.clone() };
            // A limit that is `null` is not checked.
            if let Some(o) = v.compare(&limit) {
                if o != inside && !(o == Ordering::Equal && *included) {
                    return Ok(false);
                }
            }
        }
        if let Some(c) = &w.calendar {
            let whose = self.calendar_of(c, env)?;
            if !self.is_open(c.calendar, whose, v)? {
                return Ok(false);
            }
            if let Some(ex) = &w.whole_until {
                let until = self.eval(ex, env)?;
                if !until.is_null() && !self.is_whole(c.calendar, whose, v, &until)? {
                    return Ok(false);
                }
            }
        }
        if let (Some(step), Val::Time(t)) = (w.step, v) {
            let (_, ms) = self.m.zone.local(*t);
            let step = step.nominal().saturating_mul(60_000);
            if ms % step != 0 {
                return Ok(false);
            }
        }
        Ok(true)
    }

    // ---- Secret codes (§9.22).

    /// How many wrong tries count now, and if they lock the record.
    fn tries(&self, code: usize, id: i64, clock: i64) -> Res<(i64, bool)> {
        let key = [crate::effect::row::index(code), P::Int(id)];
        let Some(row) = self.db.first("SELECT wrong, last FROM engine.code_tries WHERE code = $1::bigint AND rec = $2::bigint", &key)? else { return Ok((0, false)) };
        let (wrong, last) = (row.id(0)?, row.value(1, &crate::value::T::Time)?);
        let rules = &self.m.codes[code];
        if wrong < rules.max_wrong {
            return Ok((wrong, false));
        }
        let Val::Time(last) = last else { return Ok((0, false)) };
        // When the lock ends the count begins again.
        Ok(if clock < self.m.zone.add(last, rules.lock) { (wrong, true) } else { (0, false) })
    }

    fn code_is(&self, code: usize, r: &R, input: &R) -> bool {
        let rules = &self.m.codes[code];
        match (r.vals[rules.field].as_str(), input.vals[rules.input].as_str()) {
            (Some(code), Some(sent)) => crate::secret::equal(code.as_bytes(), sent.as_bytes()),
            _ => false,
        }
    }
    fn code_matches(&self, code: usize, r: &R, input: &R, clock: i64) -> Res<bool> {
        Ok(self.code_is(code, r, input) && !self.tries(code, r.id(), clock)?.1)
    }

    /// Step 9. A wrong try is only noted here; it is counted after this transaction, whatever becomes of it.
    fn check_code(&self, code: usize, r: &R, input: &R, clock: i64) -> Res<()> {
        let rules = &self.m.codes[code];
        let wrong = || Err(Stop::Refuse(Refusal::of("wrong_code", &rules.spec)));
        let (count, locked) = self.tries(code, r.id(), clock)?;
        if locked {
            return refuse("code_locked");
        }
        if r.vals[rules.field].is_null() || !self.code_valid(code, r)? {
            return wrong();
        }
        if !self.code_is(code, r, input) {
            *self.s.wrong_try.borrow_mut() = Some(WrongTry { code, rec: r.clone() });
            return wrong();
        }
        if rules.in_a_row && count > 0 {
            self.db.exec("DELETE FROM engine.code_tries WHERE code = $1::bigint AND rec = $2::bigint", &[crate::effect::row::index(code), P::Int(r.id())])?;
        }
        Ok(())
    }
    pub fn code_valid(&self, code: usize, r: &R) -> Res<bool> {
        self.holds(self.m.codes[code].valid_while.as_ref(), &Env { rec: Some(r.clone()), ..Env::default() })
    }

    /// Counts one wrong try, in a transaction where no other writing call runs (§9.22). It decides again, because
    /// others can have tried since. `None`: the record has got another code since, so the call has to begin again.
    pub fn count_try(&self, wrong: &WrongTry, clock: i64) -> Res<Option<Refusal>> {
        let (code, id) = (wrong.code, wrong.rec.id());
        let rules = &self.m.codes[code];
        if self.record(rules.ty, id)?.is_none_or(|r| r.vals[rules.field] != wrong.rec.vals[rules.field]) {
            return Ok(None);
        }
        let (count, locked) = self.tries(code, id, clock)?;
        if locked {
            return Ok(Some(Refusal::plain("code_locked")));
        }
        let sql = "INSERT INTO engine.code_tries VALUES ($1::bigint, $2::bigint, $3::bigint, $4::timestamptz) ON CONFLICT (code, rec) DO UPDATE SET wrong = excluded.wrong, last = excluded.last";
        self.db.exec(sql, &[crate::effect::row::index(code), P::Int(id), P::Int((count + 1).min(num::MAX_INT)), P::Time(clock)])?;
        Ok(Some(Refusal::of("wrong_code", &rules.spec)))
    }

    /// The states that a type has, by their fields: used where a record is found by its state.
    pub fn state_column(&self, lifecycle: usize) -> String {
        let l = &self.m.lifecycles[lifecycle];
        column(&self.m.field(l.ty, l.field).name)
    }
}
