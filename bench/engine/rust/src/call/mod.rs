//! One call from its arrival to its answer (§8).

pub mod act;
pub mod answer;
pub mod input;
pub mod repeat;
pub mod timed;
pub mod view;
pub mod waiting;

use crate::db::{Db, P, Pool, Res, Stop, Visitor, refuse};
use crate::effect::rules::When;
use crate::json::Json;
use crate::model::{Action, Model, View};
use crate::refusal::{Errors, Refusal};
use crate::run::{Caller, Run, State, WrongTry};
use crate::value::T;
use input::{Given, Source};
use repeat::Known;
use std::collections::HashSet;
use std::sync::Arc;
use std::time::{Duration, Instant};
use timed::Which;

/// How long a call tries again when others are faster (§8.4).
const PATIENCE: Duration = Duration::from_secs(5);

pub struct Engine {
    pub model: Model,
    pub pool: Arc<Pool>,
    pub visitor: Visitor,
    pub admin_key: Vec<u8>,
    pub timed: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Goal {
    Action(usize),
    View(usize),
}

/// A request that passed step 0.
pub struct Call {
    pub goal: Goal,
    /// Parameters of the path, decoded.
    pub path: Vec<(String, String)>,
    pub query: Vec<(String, String)>,
    /// Names in small letters.
    pub headers: Vec<(String, Vec<u8>)>,
    pub body: Vec<u8>,
    pub now: i64,
}

impl Call {
    pub fn header(&self, name: &str) -> Vec<&[u8]> {
        self.headers.iter().filter(|(k, _)| k.eq_ignore_ascii_case(name)).map(|(_, v)| v.as_slice()).collect()
    }
}

#[derive(Debug)]
pub struct Reply {
    pub status: u16,
    pub body: Json,
}

type Made = HashSet<(Which, i64)>;

/// How one try of a call ended.
enum Try {
    Answer(Reply),
    /// A record has a move that is due: it goes first.
    Due,
    /// Something that the call depends on has changed.
    Again,
}

impl Engine {
    pub fn errors_of(&self, goal: Goal) -> &Errors {
        match goal {
            Goal::Action(a) => &self.model.actions[a].errors,
            Goal::View(v) => &self.model.views[v].errors,
        }
    }
    pub fn refusal(&self, r: &Refusal, goal: Option<Goal>) -> Reply {
        let (status, body) = r.answer(&self.model.errors, goal.map(|g| self.errors_of(g)), &self.model.error_body);
        Reply { status, body }
    }

    pub fn serve(&self, call: &Call, db: Res<Db>) -> Reply {
        let refusal = match db.and_then(|db| self.answer(call, &db)) {
            Ok(reply) => return reply,
            Err(Stop::Refuse(r)) => r,
            Err(Stop::Retry(why) | Stop::Busy(why)) => {
                eprintln!("busy: {why}");
                Refusal::plain("busy")
            }
            Err(Stop::Fault(why)) => {
                eprintln!("internal: {why}");
                Refusal::plain("internal")
            }
        };
        self.refusal(&refusal, Some(call.goal))
    }

    fn run<'a>(&'a self, db: &'a Db, s: &'a State, now: i64) -> Run<'a> {
        Run { m: &self.model, db, s, visitor: &self.visitor, now, today: self.model.zone.day(now), caller: Caller::default() }
    }

    /// Tries until the call is answered. After the first conflict it runs alone, so the second try gets through.
    fn answer(&self, call: &Call, db: &Db) -> Res<Reply> {
        let mut made = Made::new();
        let mut patience = Patience::new();
        loop {
            let state = State::default();
            let run = self.run(db, &state, call.now);
            let done = match call.goal {
                Goal::Action(a) => self.write(&run, a, call, &made, patience.alone),
                Goal::View(v) => self.read(&run, v, call, &made),
            };
            match done {
                Ok(Try::Answer(reply)) => return Ok(reply),
                Ok(Try::Due) => self.settle(db, call.now, &mut made)?,
                Ok(Try::Again) => patience.after(Stop::Retry("the code changed".into()), db)?,
                Err(stop) => patience.after(stop, db)?,
            }
        }
    }

    // ---- Moves of the clock (§9.6).

    /// Makes every move that is due, each in a transaction of its own.
    fn settle(&self, db: &Db, now: i64, made: &mut Made) -> Res<()> {
        let mut patience = Patience::new();
        loop {
            let state = State::default();
            let run = self.run(db, &state, now);
            match self.settle_one(&run, made, patience.alone) {
                Ok(None) => return Ok(()),
                Ok(Some(done)) => {
                    made.insert(done);
                    patience = Patience::new();
                }
                Err(stop) => patience.after(stop, db)?,
            }
        }
    }
    fn settle_one(&self, run: &Run, made: &Made, alone: bool) -> Res<Option<(Which, i64)>> {
        run.db.begin_write(alone)?;
        let Some(due) = run.next_due(made)? else {
            run.db.rollback()?;
            return Ok(None);
        };
        let at = run.at(due.at);
        let done = at.attempt(|| at.make_due(&due))?;
        run.db.commit()?;
        if let Err(r) = done {
            eprintln!("a move of the clock was refused: {}: {}", run.describe(&due), r.reason);
        }
        Ok(Some((due.which, due.id)))
    }

    // ---- Writing.

    fn write(&self, run: &Run, action: usize, call: &Call, made: &Made, alone: bool) -> Res<Try> {
        run.db.begin_write(alone)?;
        if self.timed && run.next_due(made)?.is_some() {
            run.db.rollback()?;
            return Ok(Try::Due);
        }
        // Also a refusal is committed: only so does PostgreSQL confirm that what it was based on was true at one moment.
        let done = run.attempt(|| self.steps(run, action, call))?;
        run.db.commit()?;
        match (done, run.s.wrong_try.take()) {
            (Ok(reply), _) => Ok(Try::Answer(reply)),
            (Err(_), Some(wrong)) => self.count(run.db, &wrong, call.now)?.map_or(Ok(Try::Again), |r| Err(Stop::Refuse(r))),
            (Err(refusal), None) => Err(Stop::Refuse(refusal)),
        }
    }

    /// Counts a wrong try of a Secret code once, in a transaction that is committed before the answer.
    fn count(&self, db: &Db, wrong: &WrongTry, now: i64) -> Res<Option<Refusal>> {
        let mut patience = Patience::new();
        loop {
            let state = State::default();
            let run = self.run(db, &state, now);
            let done = db.begin_write(true).and_then(|()| run.count_try(wrong, now)).and_then(|r| db.commit().map(|()| r));
            match done {
                Ok(refusal) => return Ok(refusal),
                Err(stop) => patience.after(stop, db)?,
            }
        }
    }

    /// Steps 1 to 15.
    fn steps(&self, run: &Run, index: usize, call: &Call) -> Res<Reply> {
        let a: &Action = &self.model.actions[index];
        let run = &run.as_caller(self.who(run, call, a.roles.as_ref())?);
        if !run.may_call(a.roles.as_ref()) {
            return refuse("forbidden_role");
        }
        let body = if call.body.is_empty() { Json::Obj(Vec::new()) } else { Json::parse(&call.body).or_else(|_| refuse("bad_json"))? };
        let slot = match run.repeated(index, call, &body)? {
            Known::Answer(reply) => return Ok(reply),
            Known::New(slot) => slot,
        };
        let from = Source { path: &call.path, body: &body, query: None, refuse_unknown: a.refuse_unknown, also: &[] };
        let given = run.read_input(a.input, &from, Some(a));
        let Some(given) = given else { return refuse("bad_input") };
        if !run.lists_fit(&given.rec, &Arc::new(given.rec.clone()), When::Early)? {
            return refuse("bad_input");
        }
        let ready = act::Ready::new(run, index, &given, false)?;
        let now = &ready.run;
        let done = if a.waiting.is_some() { now.attempt(|| now.go_with_offers(&ready, run.now))? } else { Ok(ready.go(run.now)?) };
        let (status, out) = match done {
            Err(refusal) => {
                let place = now.enter(&ready, refusal)?;
                now.history(&ready, &place)?;
                let w = a.waiting.map(|w| &self.model.waitings[w]);
                let Some(w) = w else { return refuse("internal") };
                (w.status, now.out(&w.answer, &place, None)?)
            }
            Ok(done) => {
                if !done.as_is {
                    now.history(&ready, &done.target)?;
                    now.give_places()?;
                }
                let r = now.again(&done.target)?;
                now.prefetch(&a.answer, std::slice::from_ref(&r))?;
                (if done.as_is { 200 } else { a.status }, now.out(&a.answer, &r, done.key.as_deref())?)
            }
        };
        let body = now.masked(&out)?;
        if let Some(slot) = slot {
            run.keep_answer(slot, status, &out)?;
        }
        Ok(Reply { status, body })
    }

    // ---- Reading (§8.3).

    fn read(&self, run: &Run, view: usize, call: &Call, made: &Made) -> Res<Try> {
        run.db.begin_read()?;
        if self.timed && run.next_due(made)?.is_some() {
            run.db.rollback()?;
            return Ok(Try::Due);
        }
        let v = &self.model.views[view];
        let body = match self.look(run, v, call) {
            Err(Stop::Refuse(r)) => Err(r),
            other => Ok(other?),
        };
        run.db.commit()?;
        body.map(|body| Try::Answer(Reply { status: 200, body })).map_err(Stop::Refuse)
    }

    fn look(&self, run: &Run, v: &View, call: &Call) -> Res<Json> {
        let run = &run.as_caller(self.who(run, call, v.roles.as_ref())?);
        if !run.may_call(v.roles.as_ref()) {
            return refuse("forbidden_role");
        }
        let mut names: Vec<&str> = call.query.iter().map(|q| q.0.as_str()).collect();
        names.sort_unstable();
        if names.windows(2).any(|w| w[0] == w[1]) {
            return refuse("bad_input");
        }
        let nothing = Json::Obj(Vec::new());
        let from = Source { path: &call.path, body: &nothing, query: Some(&call.query), refuse_unknown: v.refuse_unknown, also: &v.pages };
        let Some(given) = run.read_input(v.params, &from, None) else { return refuse("bad_input") };
        let mut pages = Vec::with_capacity(v.pages.len());
        for name in &v.pages {
            let page = call.query.iter().find(|q| q.0 == *name).map(|q| T::Int.read_url(&q.1).and_then(|n| n.as_i64()));
            match page {
                None => pages.push(1),
                Some(Some(n)) if n >= 1 => pages.push(n),
                _ => return refuse("bad_input"),
            }
        }
        let given = Given { rec: run.resolve(&given.rec)?, ..given };
        run.check_refs(&given.rec, &v.find_inputs)?;
        run.view(v, &given, &pages)
    }

    // ---- Step 1: who calls (§9.2).

    fn who(&self, run: &Run, call: &Call, roles: Option<&Vec<String>>) -> Res<Caller> {
        let public = Caller { role: Some("public".into()), id: None };
        let open_to_all = |r: &Vec<String>| r.iter().any(|r| r == "public");
        // Without `actor` nobody has a key, and `roles` missing means `public`.
        let Some(actor) = &self.model.actor else { return if roles.is_none_or(open_to_all) { Ok(public) } else { refuse("no_key") } };
        let sent = call.header(&actor.header);
        let value = match sent.as_slice() {
            [] => &[][..],
            [one] => one.trim_ascii(),
            _ => return refuse("bad_key"),
        };
        if value.is_empty() {
            return if roles.is_some_and(open_to_all) { Ok(public) } else { refuse("no_key") };
        }
        let prefix = actor.prefix.as_bytes();
        let key = value.split_at_checked(prefix.len()).filter(|(p, _)| p.eq_ignore_ascii_case(prefix)).map(|(_, k)| k.trim_ascii());
        let Some(key) = key.filter(|k| !k.is_empty()) else { return refuse("bad_key") };
        if crate::secret::equal(key, &self.admin_key) {
            return Ok(Caller { role: Some("admin".into()), id: None });
        }
        let sql = format!("SELECT id FROM {} WHERE \"key$\" = $1::bytea", run.ty(actor.ty).table);
        let row = run.db.first(&sql, &[P::Bytes(crate::secret::digest(key).to_vec())])?;
        let caller = match row {
            Some(row) => run.caller_of(row.id(0)?)?,
            None => None,
        };
        caller.map_or_else(|| refuse("bad_key"), Ok)
    }
}

impl Run<'_> {
    /// Step 2. Without `roles`, everybody with a key; in a sheet without keys, everybody.
    pub fn may_call(&self, roles: Option<&Vec<String>>) -> bool {
        match roles {
            Some(_) => self.has_role(roles),
            None => self.m.actor.is_none() || self.caller.role.as_deref() != Some("public"),
        }
    }
}

/// How often and how long a transaction is tried again.
struct Patience {
    since: Instant,
    alone: bool,
}

impl Patience {
    fn new() -> Patience {
        Patience { since: Instant::now(), alone: false }
    }
    /// Ends the transaction. `Ok`: it can be tried again.
    fn after(&mut self, stop: Stop, db: &Db) -> Res<()> {
        let ended = db.rollback();
        let Stop::Retry(why) = stop else { return Err(stop) };
        ended?;
        if self.since.elapsed() >= PATIENCE {
            return Err(Stop::Busy(format!("no try succeeded in 5 seconds: {why}")));
        }
        self.alone = true;
        let mut byte = [0; 1];
        let _ = getrandom::fill(&mut byte);
        std::thread::sleep(Duration::from_millis(5 + u64::from(byte[0]) * 95 / 255));
        Ok(())
    }
}
