//! Actions with what is checked before anything is written: Lifecycle, Windows, Guards, limits, Secret codes,
//! Repeat keys and Waiting lists.

use super::names::split_route;
use super::types::Target;
use super::{Loader, spec_of};
use crate::expr::check::Scope;
use crate::expr::ir::{Ex, Src};
use crate::json::Json;
use crate::model::{Action, Actor, Code, Guard, ID, Lifecycle, Limit, Mode, Move, Owner, RepeatKey, Shape, Source, Timed, Trigger, Unique, Waiting, Window};
use crate::refusal::status_of;
use crate::schema::child;
use crate::sql;
use crate::time::{Duration, Unit};
use crate::value::{T, TyId};
use std::collections::HashSet;

/// What the rest of the sheet needs to know of an action before it is checked itself.
#[derive(Clone, Copy, Debug)]
pub struct Head {
    pub ty: TyId,
    pub mode: Mode,
    pub input: TyId,
}

/// Who creates a record, for the question if every required field has a source.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Creator {
    Action(usize),
    Other,
}

impl Loader {
    pub(super) fn build_actions(&mut self) {
        for (name, a) in self.map("actions") {
            let at = child("/actions", &name);
            let target = a.get("target").cloned().unwrap_or(Json::Null);
            let head = match self.type_named(target.text_of("type"), &format!("{at}/target/type")) {
                None => None,
                Some(ty) => {
                    let mode = match target.text_of("mode") {
                        "create" => Mode::Create,
                        "change" => Mode::Change,
                        "replace" => Mode::Replace,
                        _ => Mode::Upsert,
                    };
                    let route = split_route(a.text_of("route")).1;
                    let input = self.input_form(&name, a.map_of("input"), &route, Some(Target { ty, mode }), &format!("{at}/input"));
                    Some(Head { ty, mode, input })
                }
            };
            self.actions.push(head);
        }
    }

    /// The type of the `group` of each Waiting list, which its entries keep.
    pub(super) fn build_groups(&mut self) {
        for (i, w) in self.list("waitings").iter().enumerate() {
            let at = format!("/waitings/{i}");
            if self.sheet.get("actor").is_none() {
                self.fault("bad_pair", &at, "a Waiting list needs an actor");
            }
            let Some(s) = self.group_scope(w, &at) else { continue };
            let group = self.checker(&s, &format!("{at}/group")).any(w.text_of("group"));
            let t = match group {
                Some((_, T::List(_) | T::Choices(_) | T::Dec | T::Null)) => self.no("bad_type", &format!("{at}/group"), "this cannot be a group"),
                Some((_, T::Words(_))) => Some(T::Text),
                other => other.map(|g| g.1),
            };
            let ty = self.type_index[&format!("{}.entry", w.text_of("name"))];
            self.types[ty].fields[crate::model::entry::GROUP].t = t;
        }
    }
    fn group_scope(&self, w: &Json, at: &str) -> Option<Scope> {
        let head = self.actions[self.action_named(w.text_of("for"), &format!("{at}/for"))?]?;
        Some(Scope { rec: Some(head.ty), input: Some(head.input), ..Scope::common() })
    }

    pub(super) fn finish_actions(&self) -> Vec<Option<Action>> {
        self.map("actions").iter().enumerate().map(|(i, (name, a))| self.action(i, name, a)).collect()
    }

    fn action(&self, index: usize, name: &str, a: &Json) -> Option<Action> {
        let Head { ty, mode, input } = self.actions[index]?;
        let at = child("/actions", name);
        let (method, route) = split_route(a.text_of("route"));
        let creates = mode != Mode::Change;
        if creates && self.types[ty].parent.is_some() {
            self.fault("bad_pair", &format!("{at}/target"), format!("{} is created only with its parent", self.type_name(ty)));
        }
        let before = Scope { rec: Some(ty), input: Some(input), ..Scope::common().with_n() };
        let after = Scope { new: Some(ty), ..before.clone() };

        let roles = self.roles_of(a, &at);
        let find = self.target_find(a, ty, mode, input, &at);
        let set = self.set_of(a.map_of("set"), ty, mode, find.as_ref(), &before, &at);
        let copies = self.copies(input, ty, mode, a, find.as_ref(), &at);
        let clock = self.clock(a, ty, mode, input, &at);
        let answer = self.answer(a, ty, creates, &at);
        let errors = self.errors(a.get("errors"), &format!("{at}/errors"));
        let as_is = self.as_is(index, name, &before);
        let moves = self.moves(name, mode, ty, &before);
        let windows = self.windows(name, &before);
        let guards = self.guards(name, &after);
        let limits = self.limits(name, &after);

        let (find, set, copies) = (find?, set?, copies?);
        let mut needed = Vec::new();
        if creates {
            let mut given: HashSet<usize> = set.iter().map(|s| s.0).chain(find.iter().map(|f| f.0)).collect();
            for (from, to) in &copies {
                let i = &self.types[input].fields[*from];
                if mode == Mode::Upsert || i.required || !i.default.is_null() || matches!(i.t, Some(T::List(_))) {
                    given.insert(*to);
                }
            }
            self.check_sources(ty, &given, Creator::Action(index), &at);
            for (from, to) in &copies {
                if let (Some(T::List(form)), Some(T::List(items))) = (&self.types[input].fields[*from].t, &self.types[ty].fields[*to].t) {
                    self.item_sources(*form, *items, &at);
                }
            }
            if mode == Mode::Upsert {
                needed = copies.iter().map(|c| c.1).filter(|f| self.types[ty].fields[*f].required && self.types[ty].fields[*f].default.is_null()).collect();
            }
        }
        let find_input = match find.as_slice() {
            [(ID, Ex::Get(Src::Input, i))] => Some(*i),
            _ => None,
        };
        let list = |key: &str| self.sheet.list_of(key).to_vec();
        Some(Action {
            name: name.to_string(),
            method,
            route,
            roles: roles?,
            ty,
            mode,
            find,
            find_input,
            reach_any: a.str_of("reach") == Some("any"),
            input,
            refuse_unknown: a.str_of("unknown") == Some("refuse"),
            copies,
            set,
            clock: clock?,
            status: a.get("status").and_then(Json::as_i64).map_or(if mode == Mode::Create { 201 } else { 200 }, |s| if s == 201 { 201 } else { 200 }),
            answer: answer?,
            errors: errors?,
            repeat: list("repeat_keys").iter().position(|r| names(r, "actions").iter().any(|n| n == name)),
            needed,
            as_is: as_is?,
            moves: moves?,
            windows: windows?,
            guards: guards?,
            limits: limits?,
            checks_code: list("codes").iter().position(|c| c.get("check").is_some_and(|c| c.text_of("action") == name)),
            waiting: list("waitings").iter().position(|w| w.text_of("for") == name),
        })
    }

    /// `find` of a target or of a `one` (§9.4).
    pub(super) fn find(&self, find: &[(String, Json)], ty: TyId, s: &Scope, at: &str) -> Option<Vec<(usize, Ex)>> {
        let fields: Vec<Option<usize>> = find.iter().map(|(name, _)| self.stored_field(ty, name, &child(at, name), |_| true)).collect();
        let fields: Vec<usize> = fields.into_iter().collect::<Option<_>>()?;
        if fields != [ID] && !self.is_unique_key(ty, &fields) {
            return self.no("bad_key", at, format!("this is not id and not a Unique key of {}", self.type_name(ty)));
        }
        let all: Vec<Option<(usize, Ex)>> = fields.iter().zip(find).map(|(f, (name, src))| {
            let t = self.types[ty].fields[*f].t.clone()?;
            Some((*f, self.checker(s, &child(at, name)).fitting(src.as_str().unwrap_or(""), &t)?))
        }).collect();
        all.into_iter().collect()
    }

    fn target_find(&self, a: &Json, ty: TyId, mode: Mode, input: TyId, at: &str) -> Option<Vec<(usize, Ex)>> {
        let at = format!("{at}/target/find");
        let find = a.get("target").and_then(|t| t.get("find")).map(|f| f.members().to_vec());
        if mode == Mode::Create {
            return if find.is_some() { self.no("bad_pair", &at, "create finds nothing") } else { Some(Vec::new()) };
        }
        let find = find.unwrap_or_else(|| vec![("id".into(), Json::Str("input.id".into()))]);
        if mode != Mode::Change && find.iter().any(|(n, _)| n == "id") {
            return self.no("bad_key", &at, "replace and upsert find by a Unique key");
        }
        self.find(&find, ty, &Scope { input: Some(input), ..Scope::common() }, &at)
    }

    /// `set` of an action, `set` and `fields` of a Follow-on or a Series: field and value.
    pub(super) fn values(&self, set: &[(String, Json)], ty: TyId, s: &Scope, creating: bool, at: &str) -> Option<Vec<(usize, Ex)>> {
        let mut set = set.to_vec();
        set.sort_by(|a, b| a.0.cmp(&b.0)); // UTF-8 keeps the order of code points
        let all: Vec<Option<(usize, Ex)>> = set.iter().map(|(name, src)| {
            let at = child(at, name);
            let f = self.field_named(ty, name, &at)?;
            let field = &self.types[ty].fields[f];
            let writable = match field.owner {
                Owner::Caller => creating || !field.fixed,
                Owner::Level => creating,
                Owner::Engine => false,
            };
            if !writable {
                return self.no("not_writable", &at, format!("only the engine writes {name}"));
            }
            let t = field.t.clone()?;
            Some((f, self.checker(s, &at).fitting(src.as_str().unwrap_or(""), &t)?))
        }).collect();
        all.into_iter().collect()
    }

    fn set_of(&self, set: &[(String, Json)], ty: TyId, mode: Mode, find: Option<&Vec<(usize, Ex)>>, s: &Scope, at: &str) -> Option<Vec<(usize, Ex)>> {
        let at = format!("{at}/set");
        let all = self.values(set, ty, s, mode == Mode::Create, &at)?;
        if mode != Mode::Change && all.iter().any(|(f, _)| find.is_some_and(|find| find.iter().any(|x| x.0 == *f))) {
            return self.no("not_writable", &at, "the fields of find are written only by find");
        }
        Some(all)
    }

    fn copies(&self, input: TyId, ty: TyId, mode: Mode, a: &Json, find: Option<&Vec<(usize, Ex)>>, at: &str) -> Option<Vec<(usize, usize)>> {
        let mut all = Vec::new();
        for (i, from) in self.types[input].fields.iter().enumerate() {
            let at = child(&format!("{at}/input"), &from.name);
            let Some(f) = self.types[ty].field(&from.name) else { continue };
            let to = &self.types[ty].fields[f];
            if mode != Mode::Create && matches!(to.source, Source::Children(_)) {
                return self.no("bad_pair", &at, "the items of this list are fixed when the record is created");
            }
            let writable = to.owner == Owner::Caller || to.owner == Owner::Level && mode == Mode::Create;
            // In mode change the fields of find are ordinary fields, but the input that finds is not a new value.
            let found_by = find.is_some_and(|find| find.iter().any(|x| x.0 == f));
            if !writable || found_by || a.map_of("set").iter().any(|(n, _)| *n == from.name) {
                continue;
            }
            if to.fixed && mode != Mode::Create {
                return self.no("not_writable", &at, format!("{} numbers records, it cannot change", to.name));
            }
            let (Some(tf), Some(tt)) = (&from.t, &to.t) else {
                all.push((i, f)); // the type has a fault, which was told
                continue;
            };
            let fine = match (tf, tt) {
                (T::List(x), T::List(y)) => self.list_fits(*x, *y),
                _ => crate::expr::check::fits(tf, tt),
            };
            if !fine {
                return self.no("bad_type", &at, format!("{} cannot be copied to {}", self.show(tf), self.show(tt)));
            }
            all.push((i, f));
        }
        Some(all)
    }

    /// §9.1: every required field without default has a source where a record is created.
    pub(super) fn check_sources(&self, ty: TyId, given: &HashSet<usize>, by: Creator, at: &str) {
        for (f, field) in self.types[ty].fields.iter().enumerate() {
            let is_list_with_items = matches!(field.t, Some(T::List(_))) && self.decls[ty][f].0.get("min_items").and_then(Json::as_i64).unwrap_or(0) > 0;
            let needed = field.required && field.default.is_null() && f > crate::model::CREATED || is_list_with_items;
            let engine = field.number.is_some() || field.code.is_some() || field.is_copy || self.types[ty].parent == Some(f) || self.is_state(ty, f);
            if !needed || engine || field.t.is_none() || given.contains(&f) || self.engine_gives(ty, &field.name, by) {
                continue;
            }
            self.fault("missing_field", at, format!("{} would be created without {}", self.type_name(ty), field.name));
        }
    }
    fn is_state(&self, ty: TyId, f: usize) -> bool {
        self.types[ty].lifecycles.iter().any(|l| {
            self.sheet.list_of("lifecycles")[*l].text_of("field").split('.').nth(1) == Some(self.types[ty].fields[f].name.as_str())
        })
    }
    /// A stored Derived field or an Assignment is the source (§9.13, §9.20).
    fn engine_gives(&self, ty: TyId, name: &str, by: Creator) -> bool {
        let action = |i: usize| self.sheet.map_of("actions")[i].0.as_str();
        let full = format!("{}.{name}", self.type_name(ty));
        let starts = |on: &Json| {
            if let Some(a) = on.str_of("action") {
                return matches!(by, Creator::Action(i) if action(i) == a);
            }
            let Some(field) = on.str_of("move") else { return false };
            let Some(l) = self.sheet.list_of("lifecycles").iter().find(|l| l.text_of("field") == field) else { return false };
            field.split('.').next() == Some(self.type_name(ty))
                && on.strings_of("from").is_none_or(|f| f.iter().any(|s| s == "none"))
                && on.strings_of("to").is_none_or(|t| t.iter().any(|s| s == l.text_of("initial")))
        };
        let derived = self.sheet.list_of("derived").iter().any(|d| {
            d.text_of("field") == full && d.get("roles").is_none() && d.get("when").is_none() && d.get("worked_out").is_some_and(|w| w.list_of("on").iter().any(starts))
        });
        derived
            || self.sheet.list_of("assigns").iter().any(|a| {
                a.text_of("type") == self.type_name(ty) && a.text_of("into") == name && matches!(by, Creator::Action(i) if names(a, "actions").iter().any(|n| n == action(i)))
            })
    }
    /// The items of a list are records too.
    fn item_sources(&self, form: TyId, items: TyId, at: &str) {
        if !self.types[items].has_table() {
            return;
        }
        let given = self.types[form].fields.iter().filter(|f| f.sent && (f.required || !f.default.is_null() || matches!(f.t, Some(T::List(_)))));
        let given = given.filter_map(|f| self.types[items].field(&f.name)).collect();
        self.check_sources(items, &given, Creator::Other, at);
    }

    fn clock(&self, a: &Json, ty: TyId, mode: Mode, input: TyId, at: &str) -> Option<Option<(usize, bool)>> {
        let Some(c) = a.get("clock") else { return Some(None) };
        let at = format!("{at}/clock");
        let f = self.field_named(input, c.text_of("input"), &at)?;
        let field = &self.types[input].fields[f];
        if !field.required || matches!(&field.t, Some(t) if !matches!(t, T::Day | T::Time)) {
            return self.no("bad_type", &at, "the clock is a required day or time");
        }
        let in_order = c.flag_of("in_order", false);
        let timed = self.types[ty].lifecycles.iter().any(|l| !self.sheet.list_of("lifecycles")[*l].list_of("timed").is_empty());
        if in_order && mode == Mode::Create || timed {
            return self.no("bad_pair", &at, "a clock of its own does not go with timed moves, nor in_order with create");
        }
        Some(Some((f, in_order)))
    }

    fn answer(&self, a: &Json, ty: TyId, creates: bool, at: &str) -> Option<Shape> {
        let key = creates && self.actor_ty == Some(ty);
        match a.get("answer") {
            Some(shape) => self.shape(shape, ty, key, &format!("{at}/answer")),
            None => {
                let Shape::Object(mut all) = self.default_shape(ty) else { return None };
                if key {
                    all.push(("key".into(), Shape::Key));
                }
                Some(Shape::Object(all))
            }
        }
    }

    // ---- Lifecycle (§9.6).

    fn as_is(&self, action: usize, name: &str, s: &Scope) -> Option<Vec<Ex>> {
        let head = self.actions[action]?;
        let checked = self.sheet.list_of("codes").iter().any(|c| c.get("check").is_some_and(|c| c.text_of("action") == name));
        let s = Scope { code_matches: checked, ..s.clone() };
        let mut all = Vec::new();
        for l in &self.types[head.ty].lifecycles {
            for (j, m) in self.sheet.list_of("lifecycles")[*l].list_of("moves").iter().enumerate() {
                if m.text_of("action") == name {
                    let at = format!("/lifecycles/{l}/moves/{j}");
                    all.push(self.optional_fitting(m, "as_is", &s, &T::Bool, &at));
                }
            }
        }
        let all: Option<Vec<Option<Ex>>> = all.into_iter().collect();
        all.map(|a| a.into_iter().flatten().collect())
    }

    fn moves(&self, name: &str, mode: Mode, ty: TyId, s: &Scope) -> Option<Vec<(usize, Vec<Move>)>> {
        let mut entry = 0;
        let mut all = Vec::new();
        let mut fine = true;
        for (l, lc) in self.sheet.list_of("lifecycles").iter().enumerate() {
            let mut own = Vec::new();
            for (j, m) in lc.list_of("moves").iter().enumerate() {
                entry += 1;
                if m.text_of("action") != name {
                    continue;
                }
                let at = format!("/lifecycles/{l}/moves/{j}");
                if !self.types[ty].lifecycles.contains(&l) {
                    fine = false;
                    self.fault("bad_name", &format!("{at}/action"), format!("{name} is not an action on this type"));
                    continue;
                }
                let from = m.strings_of("from").unwrap_or_default();
                let none = from.iter().any(|f| f == "none");
                if mode == Mode::Create || none && mode == Mode::Change {
                    fine = false;
                    self.fault("bad_pair", &at, "a record that is created begins in the initial state");
                    continue;
                }
                let from = self.states(l, Some(from), true, &format!("{at}/from"));
                let to = self.states(l, Some(vec![m.text_of("to").to_string()]), false, &format!("{at}/to"));
                let applies = self.applies(m, s, &at);
                match (from, to, applies) {
                    (Some(from), Some(_), Some(applies)) => {
                        let max_times = m.get("max_times").and_then(Json::as_i64);
                        own.push(Move { entry, from: from.unwrap_or_default(), to: m.text_of("to").to_string(), applies, max_times });
                    }
                    _ => fine = false,
                }
            }
            if !own.is_empty() {
                all.push((l, own));
            }
        }
        fine.then_some(all)
    }

    pub(super) fn finish_lifecycles(&self) -> Vec<Option<Lifecycle>> {
        let mut index = 0;
        self.sheet.list_of("lifecycles").iter().enumerate().map(|(i, l)| {
            let at = format!("/lifecycles/{i}");
            let states = l.strings_of("states").unwrap_or_default();
            let initial = l.text_of("initial").to_string();
            let known = self.states(i, Some(vec![initial.clone()]), false, &format!("{at}/initial"));
            for (j, m) in l.list_of("moves").iter().enumerate() {
                self.action_named(m.text_of("action"), &format!("{at}/moves/{j}/action"));
            }
            let (ty, field) = self.field_of(l.text_of("field"), &format!("{at}/field"))?;
            let s = Scope { row: Some(ty), ..Scope::default() };
            let mut timed = Vec::new();
            for (j, t) in l.list_of("timed").iter().enumerate() {
                let at = format!("{at}/timed/{j}");
                let from = self.states(i, t.strings_of("from"), false, &format!("{at}/from"));
                let to = self.states(i, Some(vec![t.text_of("to").to_string()]), false, &format!("{at}/to"));
                let ex = self.fitting(t, "at", &s, &T::Time, &at);
                index += 1;
                timed.push((|| {
                    let ex = ex?;
                    to?;
                    Some(Timed { index, from: from??, to: t.text_of("to").to_string(), kept: self.only_own_fields(ty, &ex), at: ex })
                })());
            }
            let leaves = |s: &String| {
                let from = l.list_of("moves").iter().chain(l.list_of("timed"));
                from.flat_map(|m| names(m, "from")).any(|f| f == *s)
            };
            let finals = states.iter().filter(|s| !leaves(s)).cloned().collect();
            known?;
            Some(Lifecycle { ty, field, initial, timed: timed.into_iter().collect::<Option<_>>()?, finals, spec: spec_of(l) })
        }).collect()
    }

    /// Depends on nothing but stored fields of the record.
    fn only_own_fields(&self, ty: TyId, ex: &Ex) -> bool {
        let mut own = true;
        ex.walk(&mut |x| {
            own &= match x {
                Ex::Get(Src::Row, f) => self.types[ty].fields[*f].is_column(),
                Ex::Get(..) | Ex::NextOpen(..) | Ex::OpenDays(..) => false,
                _ => true,
            };
        });
        own
    }

    // ---- Windows, Guards, limits.

    fn windows(&self, name: &str, s: &Scope) -> Option<Vec<Window>> {
        let own = self.sheet.list_of("windows").iter().enumerate().filter(|(_, w)| names(w, "actions").iter().any(|n| n == name));
        let all: Vec<Option<Window>> = own.map(|(i, w)| self.window(w, s, &format!("/windows/{i}"))).collect();
        all.into_iter().collect()
    }

    fn window(&self, w: &Json, s: &Scope, at: &str) -> Option<Window> {
        let applies = self.applies(w, s, at);
        let (value, t) = self.checker(s, &format!("{at}/value")).any(w.text_of("value"))?;
        if !matches!(t, T::Day | T::Time | T::Null) {
            return self.no("bad_type", &format!("{at}/value"), format!("{} is not a day and not a time", self.show(&t)));
        }
        let limit = |key: &str| {
            self.optional(w, key, at, |src, at| {
                let (ex, tl) = self.checker(s, at).any(src)?;
                let fine = matches!((&t, &tl), (_, T::Null) | (T::Time, T::Day | T::Time) | (T::Day, T::Day) | (T::Null, T::Day | T::Time));
                if fine { Some(ex) } else { self.no("bad_type", at, format!("{} is no limit of {}", self.show(&tl), self.show(&t))) }
            })
        };
        let (from, to) = (limit("from"), limit("to"));
        let calendar = self.calendar_key(w, s, at);
        let whole_until = self.optional_fitting(w, "whole_until", s, &t, at);
        if w.get("whole_until").is_some() && w.get("calendar").is_none() {
            return self.no("bad_pair", at, "whole_until needs a calendar");
        }
        let step = match w.str_of("step").and_then(Duration::parse) {
            Some(d) if !d.unit.is_exact() || d.n == 0 || t == T::Day => return self.no("bad_type", &format!("{at}/step"), "a step is over 0, in min or h, and for a time"),
            d => d,
        };
        let flag = |k: &str| w.flag_of(k, true);
        Some(Window {
            applies: applies?,
            value,
            from: from?.map(|x| (x, flag("from_included"))),
            to: to?.map(|x| (x, flag("to_included"))),
            calendar: calendar?,
            whole_until: whole_until?,
            step,
            spec: spec_of(w),
        })
    }

    fn guards(&self, name: &str, s: &Scope) -> Option<Vec<Guard>> {
        let own = self.sheet.list_of("guards").iter().enumerate().filter(|(_, g)| names(g, "actions").iter().any(|n| n == name));
        let all: Vec<Option<Guard>> = own.map(|(i, g)| {
            let at = format!("/guards/{i}");
            let applies = self.applies(g, s, &at);
            let require = self.fitting(g, "require", s, &T::Bool, &at);
            Some(Guard { applies: applies?, require: require?, reason: status_of(g.str_of("error").unwrap_or("conflict"))?.0, spec: spec_of(g) })
        }).collect();
        all.into_iter().collect()
    }

    fn limits(&self, name: &str, s: &Scope) -> Option<Vec<Limit>> {
        let mut all = Vec::new();
        for (i, t) in self.sheet.list_of("tallies").iter().enumerate() {
            let Some(l) = t.get("limit").filter(|l| names(l, "actions").iter().any(|n| n == name)) else { continue };
            let at = format!("/tallies/{i}/limit");
            let applies = self.applies(l, s, &at);
            let is_max = l.get("max").is_some();
            let key = if is_max { "max" } else { "min" };
            let bound = self.checker(s, &format!("{at}/{key}")).number(l.text_of(key));
            let tally = self.tally(t.text_of("name"), s, &at);
            if tally.as_ref().is_some_and(|t| !matches!(t.t, T::Int | T::Dec)) {
                all.push(self.no("bad_type", &at, "a limit needs a number"));
                continue;
            }
            all.push((|| Some(Limit { applies: applies?, tally: tally?, bound: bound?.0, is_max, spec: spec_of(l) }))());
        }
        all.into_iter().collect()
    }

    /// Entries that name actions which do not exist are read by nobody else.
    pub(super) fn action_names(&self) {
        for key in ["guards", "windows", "assigns", "repeat_keys", "tallies"] {
            for (i, e) in self.sheet.list_of(key).iter().enumerate() {
                let (e, at) = match e.get("limit") {
                    Some(l) if key == "tallies" => (l, format!("/{key}/{i}/limit/actions")),
                    _ => (e, format!("/{key}/{i}/actions")),
                };
                for name in names(e, "actions") {
                    self.action_named(&name, &at);
                }
            }
        }
    }

    // ---- Repeat keys, Unique keys, Secret codes, Waiting lists, Actor.

    pub(super) fn repeat_keys(&self) -> Vec<RepeatKey> {
        self.action_names();
        let read = |r: &Json| RepeatKey {
            header: r.str_of("header").unwrap_or("Idempotency-Key").to_string(),
            required: r.flag_of("required", false),
            all: r.str_of("scope") == Some("all"),
            first_answer: r.str_of("on_difference") == Some("first_answer"),
            keep: r.str_of("keep").and_then(Duration::parse),
        };
        self.sheet.list_of("repeat_keys").iter().map(read).collect()
    }

    pub(super) fn uniques(&self) -> Vec<Option<Unique>> {
        self.sheet.list_of("uniques").iter().enumerate().map(|(i, u)| {
            let at = format!("/uniques/{i}");
            let ty = self.type_named(u.text_of("type"), &format!("{at}/type"))?;
            let names = u.strings_of("fields").unwrap_or_default();
            let fields: Vec<Option<usize>> =
                names.iter().map(|f| self.stored_field(ty, f, &format!("{at}/fields"), |t| !matches!(t, T::List(_) | T::Choices(_)))).collect();
            let s = Scope { row: Some(ty), own_fields: true, ..Scope::default() };
            let filter = self.optional_fitting(u, "while", &s, &T::Bool, &at)?;
            let filter = filter.map(|ex| sql::filter(&self.types, &self.types[ty], ex));
            Some(Unique { ty, fields: fields.into_iter().collect::<Option<_>>()?, filter, spec: spec_of(u) })
        }).collect()
    }

    pub(super) fn codes(&self) -> Vec<Option<Code>> {
        self.sheet.list_of("codes").iter().enumerate().map(|(i, c)| {
            let at = format!("/codes/{i}");
            let (ty, field) = self.field_of(c.text_of("field"), &format!("{at}/field"))?;
            let on_type = |name: &str, at: &str| {
                let a = self.action_named(name, at)?;
                if self.actions[a]?.ty != ty {
                    return self.no("bad_name", at, format!("{name} is not an action on {}", self.type_name(ty)));
                }
                Some(a)
            };
            let make_on: Vec<Option<usize>> = names(c, "make_on").iter().map(|n| on_type(n, &format!("{at}/make_on"))).collect();
            let check = c.get("check").cloned().unwrap_or(Json::Null);
            let action = on_type(check.text_of("action"), &format!("{at}/check/action"));
            let s = Scope { rec: Some(ty), clock: true, ..Scope::default() };
            let valid_while = self.optional_fitting(c, "valid_while", &s, &T::Bool, &at);
            let head = self.actions[action?]?;
            let at_input = format!("{at}/check/input");
            let input = self.field_named(head.input, check.text_of("input"), &at_input)?;
            if self.types[head.input].fields[input].t.as_ref().is_some_and(|t| *t != T::Text) {
                return self.no("bad_type", &at_input, "the input with the code is a text");
            }
            if head.mode == Mode::Create {
                return self.no("bad_pair", &format!("{at}/check/action"), "a record that is created has no code yet");
            }
            Some(Code {
                ty,
                field,
                make_on: make_on.into_iter().collect::<Option<_>>()?,
                length: c.get("length").and_then(Json::as_i64).and_then(|n| usize::try_from(n).ok())?,
                letters: c.str_of("alphabet") == Some("letters_digits"),
                valid_while: valid_while?,
                input,
                max_wrong: c.get("max_wrong").and_then(Json::as_i64)?,
                in_a_row: c.flag_of("in_a_row", true),
                lock: Duration::parse(c.text_of("lock"))?,
                spec: spec_of(c),
            })
        }).collect()
    }

    pub(super) fn waitings(&self) -> Vec<Option<Waiting>> {
        let all = self.sheet.list_of("waitings");
        all.iter().enumerate().map(|(i, w)| {
            let at = format!("/waitings/{i}");
            let name = w.text_of("for");
            if all[..i].iter().any(|other| other.text_of("for") == name) {
                return self.no("bad_pair", &at, format!("{name} has a Waiting list already"));
            }
            if self.sheet.list_of("codes").iter().any(|c| c.get("check").is_some_and(|c| c.text_of("action") == name)) {
                return self.no("bad_pair", &at, format!("{name} checks a Secret code"));
            }
            let entry_ty = self.type_index[&format!("{}.entry", w.text_of("name"))];
            let s = self.group_scope(w, &at)?;
            let t = self.types[entry_ty].fields[crate::model::entry::GROUP].t.clone()?;
            let group = self.fitting(w, "group", &s, &t, &at);
            let order = match w.strings_of("order") {
                Some(keys) => self.sort_keys(&keys, entry_ty, &format!("{at}/order"))?,
                None => Vec::new(),
            };
            let fields = ["id", "created", "group", "state"].map(|f| (f.to_string(), Json::Str(f.into())));
            let shape = w.get("answer").cloned().unwrap_or(Json::Obj(fields.to_vec()));
            Some(Waiting {
                action: self.action_named(name, &format!("{at}/for"))?,
                entry_ty,
                group: group?,
                order,
                max_length: w.get("max_length").and_then(Json::as_i64),
                offer: w.get("give").and_then(|g| g.str_of("offer")).and_then(Duration::parse),
                stop: w.str_of("if_refused") == Some("stop"),
                status: w.get("status").and_then(Json::as_i64).and_then(|s| u16::try_from(s).ok()).unwrap_or(202),
                answer: self.shape(&shape, entry_ty, false, &format!("{at}/answer"))?,
            })
        }).collect()
    }

    pub(super) fn actor(&self) -> Option<Option<Actor>> {
        let Some(a) = self.sheet.get("actor") else { return Some(None) };
        let ty = self.actor_ty?;
        let s = Scope { row: Some(ty), clock: true, ..Scope::default() };
        let blocked_when = self.optional_fitting(a, "blocked_when", &s, &T::Bool, "/actor");
        Some(Some(Actor {
            ty,
            role_field: a.str_of("role_field").and_then(|f| self.types[ty].field(f)),
            role: a.text_of("role").to_string(),
            header: a.str_of("header").unwrap_or("Authorization").to_string(),
            prefix: a.str_of("prefix").unwrap_or("Bearer ").to_string(),
            blocked_when: blocked_when?,
        }))
    }

    /// The default of a duration unit for an interval without `before` or `after`.
    pub(super) fn margin(e: &Json, key: &str, days: bool) -> Duration {
        e.str_of(key).and_then(Duration::parse).unwrap_or(Duration { n: 0, unit: if days { Unit::Day } else { Unit::Minute } })
    }

    /// `rec`, `new`, `input` and the numbers, for an entry of this action.
    pub(super) fn action_scope(&self, action: usize) -> Option<Scope> {
        let ty = self.actions[action]?.ty;
        self.trigger_scope(&Trigger::Action(action), ty)
    }
    pub(super) fn head(&self, action: usize) -> Option<Head> {
        self.actions[action]
    }
}

pub fn names(e: &Json, key: &str) -> Vec<String> {
    e.strings_of(key).unwrap_or_default()
}
