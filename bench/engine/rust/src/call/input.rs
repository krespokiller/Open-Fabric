//! Steps 4 and 5: what the caller sent (§9.4).

use crate::db::{P, Res, cast, param_as, refuse};
use crate::effect::rules::{When, value_fits};
use crate::json::Json;
use crate::model::{Action, Field, ID, Mode};
use crate::run::eval::same;
use crate::run::{Env, Run};
use crate::sql::{is_long, key_of, pg_type};
use crate::value::{R, Rec, T, TyId, Val, clean};
use std::fmt::Write;
use std::sync::Arc;

/// The values of an input form. A reference `by` a natural key holds that key until step 5.
#[derive(Clone)]
pub struct Given {
    pub rec: Rec,
    /// Which fields the caller sent.
    pub sent: Vec<bool>,
}

/// Where the values of a form come from.
pub struct Source<'s> {
    pub path: &'s [(String, String)],
    /// The body of an action.
    pub body: &'s Json,
    /// The query of a view.
    pub query: Option<&'s [(String, String)]>,
    pub refuse_unknown: bool,
    /// Names of the query that are not parameters.
    pub also: &'s [String],
}

fn cleaned(f: &Field, v: Val) -> Val {
    match &v {
        Val::Text(s) if !f.clean.is_empty() => Val::text(&clean(&f.clean, s)),
        _ => v,
    }
}

/// `None` everywhere here means `bad_input`.
impl Run<'_> {
    pub fn read_input(&self, form: TyId, from: &Source, action: Option<&Action>) -> Option<Given> {
        let t = self.ty(form);
        from.body.is_object().then_some(())?;
        if from.refuse_unknown {
            let known = |k: &str| t.fields.iter().any(|f| f.wire == k && !f.in_path);
            let named = |q: &[(String, String)]| q.iter().all(|(k, _)| known(k) || from.also.contains(k));
            if !from.body.members().iter().all(|(k, _)| known(k)) || !from.query.is_none_or(named) {
                return None;
            }
        }
        let mut given = Given { rec: Rec { ty: form, vals: Vec::with_capacity(t.fields.len()) }, sent: Vec::with_capacity(t.fields.len()) };
        for (i, f) in t.fields.iter().enumerate() {
            let text = |all: &[(String, String)], name: &str| all.iter().find(|(k, _)| k == name).map(|(_, v)| v.clone());
            let (v, sent) = if f.in_path {
                (Some(self.read_text(f, &text(from.path, &f.name)?, true)?), true)
            } else if let Some(query) = from.query {
                let v = text(query, &f.wire).map(|s| self.read_text(f, &s, false));
                let sent = v.is_some();
                (v.map_or(Some(None), |v| v.map(Some))?, sent)
            } else {
                match from.body.get(&f.wire) {
                    None => (None, false),
                    Some(Json::Null) => {
                        let to_required = action.is_some_and(|a| a.copies.iter().any(|(x, to)| *x == i && self.m.field(a.ty, *to).required));
                        if f.required || to_required || matches!(f.ty(), T::List(_)) {
                            return None;
                        }
                        (Some(Val::Null), true)
                    }
                    Some(j) => (Some(self.read_value(f, j, from.refuse_unknown)?), true),
                }
            };
            given.rec.vals.push(v.map_or_else(|| missing(f), Some)?);
            given.sent.push(sent);
        }
        Some(given)
    }

    fn read_text(&self, f: &Field, s: &str, in_path: bool) -> Option<Val> {
        // In a path, a reference that is not written as one names no record.
        let nothing = (in_path && matches!(f.ty(), T::Ref(_))).then_some(Val::Ref(0));
        if let Some((ty, key)) = f.by {
            let key = self.m.field(ty, key);
            return key.ty().read_url(s).map(|v| cleaned(key, v)).or(nothing);
        }
        let Some(v) = f.ty().read_url(s) else { return nothing };
        let v = cleaned(f, v);
        value_fits(f, &v).then_some(v)
    }

    fn read_value(&self, f: &Field, j: &Json, refuse_unknown: bool) -> Option<Val> {
        if let Some((ty, key)) = f.by {
            let key = self.m.field(ty, key);
            return key.ty().read(j).map(|v| cleaned(key, v));
        }
        if let T::List(form) = f.ty() {
            let Json::Arr(items) = j else { return None };
            // More than any list may hold: not worth reading.
            if f.list.as_ref().is_some_and(|l| items.len() > l.max_items) {
                return None;
            }
            let items: Option<Vec<R>> = items.iter().map(|i| self.read_item(*form, i, refuse_unknown).map(Arc::new)).collect();
            return items.map(|i| Val::List(Arc::new(i)));
        }
        let v = cleaned(f, f.ty().read(j)?);
        value_fits(f, &v).then_some(v)
    }

    fn read_item(&self, form: TyId, j: &Json, refuse_unknown: bool) -> Option<Rec> {
        let t = self.ty(form);
        j.is_object().then_some(())?;
        if refuse_unknown && !j.members().iter().all(|(k, _)| t.fields.iter().any(|f| f.sent && f.wire == *k)) {
            return None;
        }
        let mut vals = Vec::with_capacity(t.fields.len());
        for f in &t.fields {
            vals.push(match j.get(&f.wire).filter(|_| f.sent) {
                _ if !f.sent => Val::Null,
                None => missing(f)?,
                Some(Json::Null) if f.required || matches!(f.ty(), T::List(_)) => return None,
                Some(Json::Null) => Val::Null,
                Some(j) => self.read_value(f, j, refuse_unknown)?,
            });
        }
        Some(Rec { ty: form, vals })
    }

    /// The checks of all lists of a form, also of lists inside items.
    pub fn lists_fit(&self, r: &Rec, input: &R, when: When) -> Res<bool> {
        for (f, v) in self.ty(r.ty).fields.iter().zip(&r.vals) {
            let Val::List(items) = v else { continue };
            if let Some(rules) = &f.list {
                if !self.list_fits(rules, items, &Env { input: Some(input.clone()), ..Env::default() }, when)? {
                    return Ok(false);
                }
            }
            for i in items.iter() {
                if !self.lists_fit(i, input, when)? {
                    return Ok(false);
                }
            }
        }
        Ok(true)
    }

    // ---- Step 5.

    /// Puts the record in the place of each natural key; 0 if there is none.
    pub fn resolve(&self, r: &Rec) -> Res<Rec> {
        let mut out = r.clone();
        for (f, v) in self.ty(r.ty).fields.iter().zip(&mut out.vals) {
            if let Val::List(items) = v {
                *v = Val::List(Arc::new(items.iter().map(|i| self.resolve(i).map(Arc::new)).collect::<Res<_>>()?));
            } else if let Some((ty, key)) = f.by.filter(|_| !v.is_null() && *v != Val::Ref(0)) {
                *v = Val::Ref(self.find_unique(ty, &[(key, v.clone())])?.map_or(0, |r| r.id()));
            }
        }
        Ok(out)
    }

    /// The record with these values of a Unique key.
    pub fn find_unique(&self, ty: TyId, key: &[(usize, Val)]) -> Res<Option<R>> {
        let t = self.ty(ty);
        let mut sql = format!("SELECT {} FROM {} WHERE true", self.columns(ty), t.table);
        let mut params: Vec<P> = Vec::new();
        for (f, v) in key.iter().filter(|(f, _)| *t.fields[*f].ty() != T::Dur) {
            let pg = pg_type(t.fields[*f].ty());
            let Some(p) = param_as(v, pg) else { return Ok(None) };
            params.push(p);
            let value = cast(params.len(), pg);
            let value = if is_long(&t.fields[*f]) { format!("engine.digest({value})") } else { value };
            let _ = write!(sql, " AND {} = {value}", key_of(&t.fields[*f]));
        }
        sql.push_str(" ORDER BY id");
        let found = self.records(ty, &self.db.query(&sql, &params)?)?;
        Ok(found.into_iter().find(|r| key.iter().all(|(f, v)| same(&r.vals[*f], v))))
    }

    /// `find` worked out, with its texts cleaned as the fields are.
    pub fn find_values(&self, ty: TyId, find: &[(usize, crate::expr::ir::Ex)], input: &R) -> Res<Vec<(usize, Val)>> {
        let env = Env { input: Some(input.clone()), ..Env::default() };
        find.iter().map(|(f, ex)| Ok((*f, cleaned(self.m.field(ty, *f), self.eval(ex, &env)?)))).collect()
    }
    /// The record that these values name, whoever asks.
    pub fn found(&self, ty: TyId, values: &[(usize, Val)]) -> Res<Option<R>> {
        match values {
            [(ID, v)] => v.as_ref().map_or(Ok(None), |id| self.record(ty, id)),
            all if all.iter().any(|(_, v)| v.is_null()) => Ok(None),
            all => self.find_unique(ty, all),
        }
    }

    /// The target, or `not_found`; `None` if `replace` or `upsert` is to create it.
    pub fn find_target(&self, a: &Action, input: &R) -> Res<(Option<R>, Vec<(usize, Val)>)> {
        if a.mode == Mode::Create {
            return Ok((None, Vec::new()));
        }
        let values = self.find_values(a.ty, &a.find, input)?;
        if a.mode != Mode::Change && values.iter().any(|(_, v)| v.is_null()) {
            return refuse("bad_input");
        }
        let r = self.found(a.ty, &values)?;
        match &r {
            Some(r) if !a.reach_any && !self.in_reach(a.ty, r.id())? => refuse("not_found"),
            None if a.mode == Mode::Change => refuse("not_found"),
            _ => Ok((r, values)),
        }
    }

    /// Every other record named in the input exists and is in reach, else `unknown_ref`.
    pub fn check_refs(&self, input: &Rec, but: &[usize]) -> Res<()> {
        let mut named: Vec<(TyId, i64)> = Vec::new();
        for (i, (f, v)) in self.ty(input.ty).fields.iter().zip(&input.vals).enumerate() {
            if !but.contains(&i) {
                collect(self, f, v, &mut named);
            }
        }
        named.sort_unstable();
        named.dedup();
        for of_one in named.chunk_by(|a, b| a.0 == b.0) {
            let (ty, ids) = (of_one[0].0, of_one.iter().map(|x| x.1).collect::<Vec<_>>());
            self.look(ty, &ids)?;
            for id in ids {
                if !self.in_reach(ty, id)? {
                    return refuse("unknown_ref");
                }
            }
        }
        Ok(())
    }

    /// Fills what only the engine fills in the items of an input.
    pub fn fill_input(&self, r: &Rec) -> Res<Rec> {
        let mut out = r.clone();
        for v in &mut out.vals {
            if let Val::List(items) = v {
                let filled: Vec<R> = items.iter().map(|i| self.fill_input(i).and_then(|i| self.fill_copies(i)).map(Arc::new)).collect::<Res<_>>()?;
                *v = Val::List(Arc::new(filled));
            }
        }
        Ok(out)
    }
}

fn collect(run: &Run, f: &Field, v: &Val, named: &mut Vec<(TyId, i64)>) {
    match (f.ty(), v) {
        (T::Ref(ty), Val::Ref(id)) => named.push((*ty, *id)),
        (_, Val::List(items)) => {
            for i in items.iter() {
                for (f, v) in run.ty(i.ty).fields.iter().zip(&i.vals) {
                    collect(run, f, v, named);
                }
            }
        }
        _ => {}
    }
}

/// A field that was not sent.
fn missing(f: &Field) -> Option<Val> {
    match f.ty() {
        _ if !f.default.is_null() => Some(f.default.clone()),
        _ if f.required => None,
        T::List(_) => Some(Val::List(Arc::default())),
        _ => Some(Val::Null),
    }
}
