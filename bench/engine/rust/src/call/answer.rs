//! Answers: first the true values with the way that leads to each of them, then the masks (§9.3, §9.23). The
//! first part is what a repeat key keeps, so that the masks can be worked out again.

use crate::db::{Res, Stop};
use crate::json::Json;
use crate::model::{Kind, Shape};
use crate::run::{Env, Run};
use crate::value::{R, T, TyId, Val};

/// One step of a path: this field of this record. Items without a type of their own have the id 0.
#[derive(Clone, Debug, PartialEq)]
pub struct Hop {
    ty: TyId,
    id: i64,
    f: usize,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Out {
    Leaf(Vec<Hop>, Json),
    Items(Vec<Hop>, Vec<Out>),
    Object(Vec<(String, Out)>),
    /// The key of a new actor. Only the first answer has it.
    Key(Option<String>),
}

impl Run<'_> {
    pub fn out(&self, shape: &Shape, r: &R, key: Option<&str>) -> Res<Out> {
        Ok(match shape {
            Shape::Key => Out::Key(key.map(String::from)),
            Shape::Object(all) => Out::Object(all.iter().map(|(k, s)| Ok((k.clone(), self.out(s, r, key)?))).collect::<Res<_>>()?),
            Shape::Path(path) => {
                let (hops, v) = self.walk(r, path)?;
                Out::Leaf(hops, v.map_or(Json::Null, |v| v.to_json()))
            }
            Shape::List(path, fields) => match self.walk(r, path)? {
                (hops, Some(Val::List(items))) => Out::Items(hops, items.iter().map(|i| self.out(fields, i, key)).collect::<Res<_>>()?),
                (hops, _) => Out::Leaf(hops, Json::Null),
            },
        })
    }

    /// The value at the end of a path, and the records on the way.
    fn walk(&self, r: &R, path: &[(TyId, usize)]) -> Res<(Vec<Hop>, Option<Val>)> {
        let mut r = r.clone();
        let mut hops = Vec::with_capacity(path.len());
        for (i, (_, f)) in path.iter().enumerate() {
            hops.push(Hop { ty: r.ty, id: r.id(), f: *f });
            let v = self.field(&r, *f)?;
            if i + 1 == path.len() {
                return Ok((hops, Some(v)));
            }
            let next = match (&v, self.m.field(r.ty, *f).ty()) {
                (Val::Ref(id), T::Ref(ty)) => self.record(*ty, *id)?,
                _ => None,
            };
            match next {
                Some(next) => r = next,
                None => break,
            }
        }
        Ok((hops, None))
    }

    /// Reads at once the records that the answers for these rows lead to.
    pub fn prefetch(&self, shape: &Shape, rows: &[R]) -> Res<()> {
        match shape {
            Shape::Key => {}
            Shape::Object(all) => {
                for (_, s) in all {
                    self.prefetch(s, rows)?;
                }
            }
            Shape::Path(path) => {
                self.prefetch_path(path, rows)?;
            }
            Shape::List(path, fields) => {
                let ends = self.prefetch_path(path, rows)?;
                let Some((_, f)) = path.last() else { return Ok(()) };
                let items: Vec<R> = ends.iter().filter_map(|r| if let Val::List(items) = &r.vals[*f] { Some(items.to_vec()) } else { None }).flatten().collect();
                self.prefetch(fields, &items)?;
            }
        }
        Ok(())
    }
    fn prefetch_path(&self, path: &[(TyId, usize)], rows: &[R]) -> Res<Vec<R>> {
        let mut rows = rows.to_vec();
        for (_, f) in path.iter().take(path.len().saturating_sub(1)) {
            let Some(first) = rows.first() else { break };
            let field = self.m.field(first.ty, *f);
            let T::Ref(ty) = field.ty() else { break };
            if !field.is_column() {
                return Ok(Vec::new()); // a live reference: worked out one by one
            }
            let mut ids: Vec<i64> = rows.iter().filter_map(|r| r.vals[*f].as_ref()).collect();
            ids.sort_unstable();
            ids.dedup();
            self.load(*ty, &ids)?;
            self.look(*ty, &ids)?;
            rows = ids.into_iter().filter_map(|id| self.record(*ty, id).transpose()).collect::<Res<_>>()?;
        }
        Ok(rows)
    }

    // ---- Masks.

    pub fn masked(&self, out: &Out) -> Res<Json> {
        Ok(match out {
            Out::Key(k) => k.clone().map_or(Json::Null, Json::Str),
            Out::Object(all) => Json::Obj(all.iter().map(|(k, o)| Ok((k.clone(), self.masked(o)?))).collect::<Res<_>>()?),
            Out::Leaf(hops, v) => {
                if v != &Json::Null && self.mask(hops)?.is_some() {
                    Json::Null
                } else {
                    v.clone()
                }
            }
            Out::Items(hops, items) => match self.mask(hops)? {
                None => Json::Arr(items.iter().map(|i| self.masked(i)).collect::<Res<_>>()?),
                // A hidden list is empty; one that is out of reach is `null` like every path that goes there.
                Some(last) if last => Json::Arr(Vec::new()),
                Some(_) => Json::Null,
            },
        })
    }

    /// `Some(true)`: the field at the end is hidden. `Some(false)`: something on the way to it is.
    fn mask(&self, hops: &[Hop]) -> Res<Option<bool>> {
        for (i, h) in hops.iter().enumerate() {
            if self.ty(h.ty).kind == Kind::Form {
                continue;
            }
            if i > 0 && !self.in_reach(h.ty, h.id)? {
                return Ok(Some(false));
            }
            if self.is_hidden(h)? {
                return Ok(Some(i + 1 == hops.len()));
            }
        }
        Ok(None)
    }

    fn is_hidden(&self, h: &Hop) -> Res<bool> {
        let (t, code) = (self.ty(h.ty), self.m.field(h.ty, h.f).code);
        let rules: Vec<_> = t.hide.iter().filter(|x| x.fields.contains(&h.f) && self.has_role(x.roles.as_ref())).collect();
        if code.is_none() && rules.is_empty() {
            return Ok(false);
        }
        let Some(r) = self.record(h.ty, h.id)? else { return Ok(true) };
        if let Some(code) = code {
            if !self.code_valid(code, &r)? {
                return Ok(true);
            }
        }
        for rule in rules {
            if self.holds(rule.when.as_ref(), &Env::row(&r))? {
                return Ok(true);
            }
        }
        Ok(false)
    }
}

// ---- The form in which a repeat key keeps an answer.

impl Out {
    pub fn to_json(&self) -> Json {
        let obj = |k: &str, v: Json| (k.to_string(), v);
        let hops = |all: &[Hop]| {
            let n = |n: usize| Json::Num(n.to_string());
            Json::Arr(all.iter().map(|h| Json::Arr(vec![n(h.ty), Json::Num(h.id.to_string()), n(h.f)])).collect())
        };
        Json::Obj(match self {
            Out::Key(_) => vec![],
            Out::Leaf(h, v) => vec![obj("path", hops(h)), obj("value", v.clone())],
            Out::Items(h, items) => vec![obj("path", hops(h)), obj("items", Json::Arr(items.iter().map(Out::to_json).collect()))],
            Out::Object(all) => vec![obj("object", Json::Arr(all.iter().map(|(k, o)| Json::Arr(vec![Json::Str(k.clone()), o.to_json()])).collect()))],
        })
    }

    pub fn from_json(j: &Json) -> Res<Out> {
        Out::read(j).ok_or_else(|| Stop::Fault("a stored answer has another form".into()))
    }
    fn read(j: &Json) -> Option<Out> {
        if j.members().is_empty() {
            return Some(Out::Key(None));
        }
        if let Some(all) = j.get("object") {
            let part = |p: &Json| Some((p.items().first()?.as_str()?.to_string(), Out::read(p.items().get(1)?)?));
            return all.items().iter().map(part).collect::<Option<_>>().map(Out::Object);
        }
        let hop = |h: &Json| {
            let n = |i: usize| h.items().get(i).and_then(Json::as_i64);
            Some(Hop { ty: usize::try_from(n(0)?).ok()?, id: n(1)?, f: usize::try_from(n(2)?).ok()? })
        };
        let hops: Vec<Hop> = j.list_of("path").iter().map(hop).collect::<Option<_>>()?;
        match j.get("items") {
            Some(items) => items.items().iter().map(Out::read).collect::<Option<_>>().map(|i| Out::Items(hops, i)),
            None => Some(Out::Leaf(hops, j.get("value")?.clone())),
        }
    }
}
