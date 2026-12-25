//! Builds the types: records, charges, entries of waiting lists, and the forms of items and inputs.

use super::Loader;
use crate::expr::check::{Scope, fits};
use crate::expr::ir::{Ex, Src};
use crate::json::Json;
use crate::model::{AtLeast, CREATED, Field, HideRule, ID, Kind, ListRules, Mode, Number, Owner, RowRule, Segment, Source, Total, Type};
use crate::num;
use crate::schema::child;
use crate::sql;
use crate::value::{Clean, T, TyId, Val};
use std::collections::HashSet;
use std::sync::Arc;

pub type FieldId = (TyId, usize);

fn new_field(name: &str, t: Option<T>, owner: Owner) -> Field {
    Field {
        name: name.to_string(),
        t,
        source: Source::Column,
        owner,
        required: false,
        default: Val::Null,
        min: None,
        max: None,
        length: (0, 10_000),
        clean: Vec::new(),
        list: None,
        number: None,
        fixed: false,
        code: None,
        copy: None,
        is_copy: false,
        wire: name.to_string(),
        by: None,
        in_path: false,
        sent: true,
    }
}

fn obj(members: &[(&str, Json)]) -> Json {
    Json::Obj(members.iter().map(|(k, v)| ((*k).to_string(), v.clone())).collect())
}
fn text(s: &str) -> Json {
    Json::Str(s.to_string())
}

/// What an input takes from the field of the same name (§9.4).
#[derive(Clone, Copy)]
pub struct Target {
    pub ty: TyId,
    pub mode: Mode,
}

impl Loader {
    fn push_type(&mut self, name: String, kind: Kind, table: String) -> TyId {
        self.types.push(Type { name, kind, table, fields: Vec::new(), rows: None, hide: Vec::new(), lifecycles: Vec::new(), parent: None });
        self.decls.push(Vec::new());
        self.types.len() - 1
    }
    fn push_field(&mut self, ty: TyId, f: Field, decl: Json, at: &str) {
        self.types[ty].fields.push(f);
        self.decls[ty].push((decl, at.to_string()));
    }

    /// `id` and `created`, which every type with a table has.
    fn push_record(&mut self, name: String, kind: Kind, table: &str) -> TyId {
        let ty = self.push_type(name.clone(), kind, format!("engine.{}", sql::quote(table)));
        self.type_index.insert(name.clone(), ty);
        self.push_field(ty, Field { required: true, ..new_field("id", Some(T::Ref(ty)), Owner::Engine) }, obj(&[("type", text("ref")), ("to", text(&name)), ("required", Json::Bool(true))]), "");
        self.push_field(ty, Field { required: true, ..new_field("created", Some(T::Time), Owner::Engine) }, obj(&[("type", text("time")), ("required", Json::Bool(true))]), "");
        ty
    }

    pub(super) fn build_types(&mut self) {
        let records = self.map("records");
        for (name, _) in &records {
            self.push_record(name.clone(), Kind::Record, name);
        }
        let receivables = self.list("receivables");
        for (i, r) in receivables.iter().enumerate() {
            self.push_record(format!("{}.charge", r.text_of("name")), Kind::Charge(i), &format!("charge_{i}"));
        }
        let waitings = self.list("waitings");
        for (i, w) in waitings.iter().enumerate() {
            self.push_record(format!("{}.entry", w.text_of("name")), Kind::Entry(i), &format!("entry_{i}"));
        }
        for (name, r) in &records {
            let ty = self.type_index[name];
            let at = child("/records", name);
            for (f, decl) in r.map_of("fields") {
                let at = child(&format!("{at}/fields"), f);
                let field = self.read_field(f, decl, &at);
                self.push_field(ty, field, decl.clone(), &at);
            }
        }
        self.roles();
        for (i, r) in receivables.iter().enumerate() {
            self.charge_fields(r, i);
        }
        for w in &waitings {
            let ty = self.type_index[&format!("{}.entry", w.text_of("name"))];
            let states = ["waiting", "offered", "given", "lapsed"].map(String::from).to_vec();
            let person = self.actor_ty.map(T::Ref);
            for (name, t, required) in [("person", person, true), ("group", None, true), ("state", Some(T::Choice(Arc::new(states))), true), ("offer_until", Some(T::Time), false)] {
                self.push_field(ty, Field { required, ..new_field(name, t, Owner::Engine) }, Json::Null, "");
            }
        }
        for b in self.list("balances").iter().enumerate() {
            let of = self.type_named(b.1.text_of("of"), &format!("/balances/{}/of", b.0));
            self.balance_of.push(of);
        }
        self.owners();
    }

    fn roles(&mut self) {
        if let Some(actor) = self.sheet.clone().get("actor") {
            self.actor_ty = self.type_named(actor.text_of("type"), "/actor/type");
            match (actor.str_of("role_field"), self.actor_ty) {
                (Some(f), Some(ty)) => {
                    if let Some(f) = self.field_named(ty, f, "/actor/role_field") {
                        match (&self.types[ty].fields[f].t, self.types[ty].fields[f].required) {
                            (Some(T::Choice(options)), true) => self.roles = options.to_vec(),
                            (None, _) => {}
                            _ => self.fault("bad_type", "/actor/role_field", "the role is a required choice"),
                        }
                    }
                }
                _ => self.roles.extend(actor.str_of("role").map(String::from)),
            }
        }
        self.roles.extend(["admin".to_string(), "public".to_string()]);
    }

    fn charge_fields(&mut self, r: &Json, i: usize) {
        let ty = self.type_index[&format!("{}.charge", r.text_of("name"))];
        let of = self.type_named(r.text_of("of"), &format!("/receivables/{i}/of"));
        self.receivable_of.push(of);
        let lines = self.push_type("lines".into(), Kind::Form, String::new());
        self.push_field(lines, new_field("label", Some(T::Text), Owner::Engine), Json::Null, "");
        self.push_field(lines, new_field("amount", Some(T::Int), Owner::Engine), Json::Null, "");
        let kinds = T::Choice(Arc::new(r.strings_of("kinds").unwrap_or_default()));
        let status = T::Choice(Arc::new(vec!["open".into(), "paid".into()]));
        let fields = [
            ("debtor", of.map(T::Ref), true, Source::Column),
            ("amount", Some(T::Int), true, Source::Column),
            ("due", Some(T::Day), true, Source::Column),
            ("month", Some(T::Month), true, Source::Column),
            ("kind", Some(kinds), false, Source::Column),
            ("period", Some(T::Day), false, Source::Column),
            ("lines", Some(T::List(lines)), true, Source::Column),
            ("paid", Some(T::Int), false, Source::ChargePaid),
            ("left", Some(T::Int), false, Source::ChargeLeft),
            ("status", Some(status), false, Source::ChargeStatus),
        ];
        for (name, t, required, source) in fields {
            self.push_field(ty, Field { required, source, ..new_field(name, t, Owner::Engine) }, Json::Null, "");
        }
    }

    /// One declaration of a field or an input; what needs expressions comes later.
    fn read_field(&mut self, name: &str, decl: &Json, at: &str) -> Field {
        let options = || Arc::new(decl.strings_of("options").unwrap_or_default());
        let t = match decl.text_of("type") {
            "int" | "money" => Some(T::Int),
            "decimal" => Some(T::Dec),
            "bool" => Some(T::Bool),
            "text" => Some(T::Text),
            "choice" => Some(T::Choice(options())),
            "choices" => Some(T::Choices(options())),
            "day" => Some(T::Day),
            "time" => Some(T::Time),
            "month" => Some(T::Month),
            "duration" => Some(T::Dur),
            "ref" => self.type_named(decl.text_of("to"), &format!("{at}/to")).map(T::Ref),
            _ => match decl.str_of("items_type") {
                Some(item) => match self.type_index.get(item) {
                    Some(ty) if self.types[*ty].kind == Kind::Record => Some(T::List(*ty)),
                    _ => self.no("bad_name", &format!("{at}/items_type"), format!("there is no type {item}")),
                },
                None => {
                    let form = self.push_type(name.to_string(), Kind::Form, String::new());
                    for (f, d) in decl.map_of("items") {
                        let at = child(&format!("{at}/items"), f);
                        let field = self.read_field(f, d, &at);
                        self.push_field(form, field, d.clone(), &at);
                    }
                    Some(T::List(form))
                }
            },
        };
        let mut field = new_field(name, t, Owner::Caller);
        field.required = decl.flag_of("required", false);
        field.wire = decl.str_of("wire").unwrap_or(name).to_string();
        for key in ["default", "min", "max"] {
            let (Some(lit), Some(t)) = (decl.get(key), &field.t) else { continue };
            let v = if key == "default" && *lit == Json::Null { Some(Val::Null) } else { t.read(lit) };
            match (v, key) {
                (None, _) => self.fault("bad_type", &format!("{at}/{key}"), format!("{lit} is not {}", self.show(t))),
                (Some(v), "default") => field.default = v,
                (v, "min") => field.min = v,
                (v, _) => field.max = v,
            }
        }
        if let Some(l) = decl.get("length") {
            let limit = |k: &str, or: usize| l.get(k).and_then(Json::as_i64).and_then(|n| usize::try_from(n).ok()).unwrap_or(or);
            field.length = (limit("min", 0), limit("max", 10_000));
        }
        field.clean = decl.strings_of("clean").unwrap_or_default().iter().map(|c| match c.as_str() {
            "trim" => Clean::Trim,
            "upper" => Clean::Upper,
            "lower" => Clean::Lower,
            "no_spaces" => Clean::NoSpaces,
            _ => Clean::DigitsOnly,
        }).collect();
        field.clean.sort_unstable();
        field
    }

    /// Marks the fields that only the engine writes, and adds those of the Lifecycles.
    fn owners(&mut self) {
        for (i, e) in self.list("lifecycles").iter().enumerate() {
            let at = format!("/lifecycles/{i}");
            let (ty, f) = e.text_of("field").split_once('.').unwrap_or(("", ""));
            let Some(ty) = self.type_named(ty, &format!("{at}/field")) else { continue };
            let states = e.strings_of("states").unwrap_or_default();
            let decl = obj(&[("type", text("choice")), ("options", Json::Arr(states.iter().map(|s| text(s)).collect())), ("required", Json::Bool(true))]);
            let field = Field { required: true, ..new_field(f, Some(T::Choice(Arc::new(states))), Owner::Engine) };
            self.push_field(ty, field, decl, &format!("{at}/field"));
            self.types[ty].lifecycles.push(i);
        }
        let mut derived = HashSet::new();
        for (i, e) in self.list("derived").iter().enumerate() {
            let at = format!("/derived/{i}");
            let Some((ty, f)) = self.field_of(e.text_of("field"), &format!("{at}/field")) else { continue };
            if derived.insert((ty, f)) && self.types[ty].fields[f].owner != Owner::Caller {
                self.fault("not_writable", &format!("{at}/field"), "the engine fills this field already");
                continue;
            }
            let live = e.str_of("worked_out") == Some("live");
            let field = &mut self.types[ty].fields[f];
            field.owner = Owner::Engine;
            if live {
                field.source = Source::Live(None);
                let decl = &self.decls[ty][f].0;
                let extra = ["required", "default", "min", "max", "length", "number"].into_iter().find(|k| decl.get(k).is_some_and(|v| *v != Json::Bool(false)));
                let extra = extra.or(["roles", "when"].into_iter().find(|k| e.get(k).is_some()));
                if let Some(k) = extra {
                    self.fault("bad_pair", &at, format!("a live field has no {k}"));
                }
            }
        }
        for (i, e) in self.list("codes").iter().enumerate() {
            let at = format!("/codes/{i}/field");
            let Some((ty, f)) = self.field_of(e.text_of("field"), &at) else { continue };
            let field = &mut self.types[ty].fields[f];
            let (t, limited) = (field.t.clone(), field.required || !field.default.is_null());
            field.owner = Owner::Engine;
            field.code = Some(i);
            if limited {
                self.fault("bad_pair", &at, "the field of a Secret code is not required and has no default");
            } else if t.is_some_and(|t| t != T::Text) {
                self.fault("bad_type", &at, "the field of a Secret code is a text");
            }
        }
        for (i, e) in self.list("stocks").iter().enumerate() {
            let at = format!("/stocks/{i}/level");
            let Some((ty, f)) = self.field_of(e.text_of("level"), &at) else { continue };
            let field = &mut self.types[ty].fields[f];
            let fine = field.t.as_ref().is_none_or(|t| *t == T::Int) && field.required;
            field.owner = Owner::Level;
            if !fine {
                self.fault("bad_type", &at, "the level is a required int");
            }
        }
        for ty in 0..self.types.len() {
            if self.types[ty].kind == Kind::Record {
                self.numbers(ty);
                self.children(ty);
            }
        }
        self.endless_lists();
    }

    /// A type that is, directly or not, an item of itself could never begin to exist.
    fn endless_lists(&mut self) {
        let lists = |types: &[Type], ty: TyId| -> Vec<TyId> { types[ty].fields.iter().filter_map(|f| if let Some(T::List(i)) = f.t { Some(i) } else { None }).collect() };
        for ty in 0..self.types.len() {
            let mut open = lists(&self.types, ty);
            let mut seen = HashSet::new();
            while let Some(t) = open.pop() {
                if t == ty {
                    self.fault("bad_pair", &format!("/records/{}", self.type_name(ty)), "the items of this type contain the type itself");
                    self.types[ty].fields.iter_mut().filter(|f| matches!(f.t, Some(T::List(_)))).for_each(|f| f.t = None);
                    break;
                }
                if seen.insert(t) {
                    open.extend(lists(&self.types, t));
                }
            }
        }
    }

    fn numbers(&mut self, ty: TyId) {
        for f in 0..self.types[ty].fields.len() {
            let (decl, at) = self.decls[ty][f].clone();
            let Some(n) = decl.get("number") else { continue };
            let mut per = Vec::new();
            for name in n.strings_of("per").unwrap_or_default() {
                let at = format!("{at}/number/per");
                let Some(p) = self.field_named(ty, &name, &at) else { continue };
                if self.types[ty].fields[p].is_live() {
                    self.fault("bad_pair", &at, format!("{name} is a live field"));
                } else if matches!(self.types[ty].fields[p].t, Some(T::List(_))) {
                    self.fault("bad_type", &at, format!("{name} is a list"));
                }
                self.types[ty].fields[p].fixed = true;
                per.push(p);
            }
            let field = &mut self.types[ty].fields[f];
            field.owner = Owner::Engine;
            field.number = Some(Number { per, start: n.get("start").and_then(Json::as_i64).unwrap_or(1) });
        }
    }

    /// `parent` and `copy` of the lists of a type.
    fn children(&mut self, ty: TyId) {
        for f in 0..self.types[ty].fields.len() {
            let Some(T::List(items)) = self.types[ty].fields[f].t else { continue };
            let (decl, at) = self.decls[ty][f].clone();
            if decl.get("items_type").is_some() {
                let at = format!("{at}/parent");
                if let Some(p) = self.field_named(items, decl.text_of("parent"), &at) {
                    let parent = &mut self.types[items].fields[p];
                    let fine = parent.required && parent.t.as_ref().is_none_or(|t| *t == T::Ref(ty));
                    parent.owner = Owner::Engine;
                    self.types[items].parent = Some(p);
                    self.types[ty].fields[f].source = Source::Children(p);
                    if !fine {
                        self.fault("bad_type", &at, format!("the parent is a required reference to {}", self.type_name(ty)));
                    }
                }
            }
            for (name, _) in decl.map_of("copy") {
                if let Some(c) = self.field_named(items, name, &format!("{at}/copy")) {
                    self.types[items].fields[c].is_copy = true;
                    self.types[items].fields[c].owner = Owner::Engine;
                }
            }
        }
    }

    /// The form of the inputs of an action or the parameters of a view.
    pub(super) fn input_form(&mut self, name: &str, decls: &[(String, Json)], route: &[Segment], target: Option<Target>, at: &str) -> TyId {
        let form = self.push_type(format!("the input of {name}"), Kind::Form, String::new());
        for (f, decl) in decls {
            let at = child(at, f);
            let in_path = route.contains(&Segment::Param(f.clone()));
            let field = self.input_field(f, decl, target, &at);
            let (field, decl) = field.unwrap_or_else(|| (new_field(f, None, Owner::Caller), decl.clone()));
            if in_path && matches!(field.t, Some(T::Choices(_) | T::List(_))) {
                self.fault("bad_type", &at, "a set or a list cannot be in a path");
            }
            if in_path && decl.get("wire").is_some() {
                self.fault("bad_pair", &at, "a path parameter has no wire name");
            }
            self.push_field(form, Field { in_path, ..field }, decl, &at);
        }
        if let (Some(t), None, true) = (target, self.types[form].field("id"), route.contains(&Segment::Param("id".into()))) {
            let field = Field { in_path: true, required: true, ..new_field("id", Some(T::Ref(t.ty)), Owner::Caller) };
            self.push_field(form, field, Json::Null, at);
        }
        form
    }

    /// The input and its declaration together with what it takes from the field of the target.
    fn input_field(&mut self, name: &str, decl: &Json, target: Option<Target>, at: &str) -> Option<(Field, Json)> {
        if decl.get("type").is_some() {
            let mut field = self.read_field(name, decl, at);
            if let Some(T::List(form)) = field.t {
                for (f, d) in decl.map_of("items") {
                    let index = self.types[form].field(f)?;
                    let by = self.key_of(self.types[form].fields[index].t.clone().as_ref(), d, &child(&format!("{at}/items"), f));
                    self.types[form].fields[index].by = by;
                }
            }
            field.by = self.key_of(field.t.as_ref(), decl, at);
            return Some((field, decl.clone()));
        }
        let Some(target) = target else { return self.no("bad_name", at, "a parameter needs a type") };
        let f = self.field_named(target.ty, name, at)?;
        let mut merged: Vec<(String, Json)> = self.decls[target.ty][f].0.members().to_vec();
        let partial = matches!(target.mode, Mode::Change | Mode::Upsert);
        merged.retain(|(k, _)| !(["number", "copy", "parent"].contains(&k.as_str()) || partial && ["required", "default"].contains(&k.as_str())));
        for (k, v) in decl.members() {
            merged.retain(|(m, _)| m != k);
            merged.push((k.clone(), v.clone()));
        }
        // The items are not read again: they come from the field, without what only the engine fills.
        let list = self.types[target.ty].fields[f].t.clone().filter(|t| matches!(t, T::List(_)) && decl.get("items").is_none());
        let merged = Json::Obj(merged.into_iter().filter(|(k, _)| list.is_none() || k != "items").collect());
        let mut field = self.read_field(name, &merged, at);
        if let Some(T::List(items)) = list {
            field.t = Some(T::List(self.items_without(items, name)));
        }
        field.by = self.key_of(field.t.as_ref(), decl, at);
        Some((field, merged))
    }

    fn items_without(&mut self, items: TyId, name: &str) -> TyId {
        let form = self.push_type(name.to_string(), Kind::Form, String::new());
        let own_type = self.types[items].has_table();
        for f in 0..self.types[items].fields.len() {
            if own_type && (f == ID || f == CREATED) {
                continue;
            }
            let (decl, at) = self.decls[items][f].clone();
            let from = &self.types[items].fields[f];
            let sent = !from.is_copy && from.owner == Owner::Caller;
            let (from_name, from_t) = (from.name.clone(), from.t.clone());
            let t = if let Some(T::List(inner)) = from_t { Some(T::List(self.items_without(inner, &from_name))) } else { from_t };
            let from = &self.types[items].fields[f];
            let field = Field {
                required: from.required && sent,
                default: from.default.clone(),
                min: from.min.clone(),
                max: from.max.clone(),
                length: from.length,
                clean: from.clean.clone(),
                is_copy: from.is_copy,
                sent,
                ..new_field(&from_name, t, Owner::Caller)
            };
            self.push_field(form, field, decl, &at);
        }
        form
    }

    /// `by`: a field that alone is a Unique key without `while`.
    fn key_of(&self, t: Option<&T>, decl: &Json, at: &str) -> Option<FieldId> {
        let by = decl.str_of("by")?;
        let Some(T::Ref(to)) = t else { return None };
        let at = format!("{at}/by");
        let f = self.field_named(*to, by, &at)?;
        if self.types[*to].fields[f].is_live() {
            return self.no("bad_pair", &at, format!("{by} is a live field"));
        }
        if !self.is_unique_key(*to, &[f]) {
            return self.no("bad_key", &at, format!("{by} alone is not a Unique key of {}", self.type_name(*to)));
        }
        Some((*to, f))
    }

    /// Are these exactly the fields of a Unique key without `while`?
    pub(super) fn is_unique_key(&self, ty: TyId, fields: &[usize]) -> bool {
        self.sheet.list_of("uniques").iter().any(|u| {
            let names = u.strings_of("fields").unwrap_or_default();
            u.text_of("type") == self.type_name(ty)
                && u.get("while").is_none()
                && names.len() == fields.len()
                && names.iter().all(|n| fields.iter().any(|f| self.types[ty].fields[*f].name == *n))
        })
    }

    // ---- With expressions, when all types are known.

    pub(super) fn live_fields(&mut self) -> Vec<(FieldId, Option<Ex>)> {
        let mut all = Vec::new();
        for (i, e) in self.list("derived").iter().enumerate() {
            let at = format!("/derived/{i}");
            if e.str_of("worked_out") != Some("live") {
                continue;
            }
            let Some((ty, f)) = self.type_index.get(e.text_of("field").split('.').next().unwrap_or("")).copied()
                .and_then(|ty| self.types[ty].field(e.text_of("field").split('.').nth(1).unwrap_or("")).map(|f| (ty, f))) else { continue };
            let Some(t) = self.types[ty].fields[f].t.clone() else { continue };
            let s = Scope { row: Some(ty), ..Scope::common().with_n() };
            let (ex, needs) = self.uses_of(|| self.fitting(e, "value", &s, &t, &at));
            self.live_needs.insert((ty, f), (needs, at));
            all.push(((ty, f), ex));
        }
        all
    }

    /// Rules and `copy` of every list.
    pub(super) fn item_rules(&self) -> (Vec<(FieldId, ListRules)>, Vec<(FieldId, Ex)>) {
        let (mut rules, mut copies) = (Vec::new(), Vec::new());
        for ty in 0..self.types.len() {
            for (f, field) in self.types[ty].fields.iter().enumerate() {
                let Some(T::List(items)) = field.t else { continue };
                let (decl, at) = &self.decls[ty][f];
                if *decl == Json::Null {
                    continue; // the lines of a charge
                }
                let input = (self.types[ty].kind == Kind::Form).then_some(ty);
                if let Some(r) = self.list_rules(decl, items, input, at) {
                    rules.push(((ty, f), r));
                }
                for (name, path) in decl.map_of("copy") {
                    let at = child(&format!("{at}/copy"), name);
                    copies.extend(self.copy_path(items, name, path.as_str().unwrap_or(""), &at));
                }
            }
        }
        // The items of an inherited list have the copies of the list that they come from.
        for a in self.actions.iter().flatten() {
            for (i, field) in self.types[a.input].fields.iter().enumerate() {
                if let Some(from) = self.types[a.ty].field(&field.name) {
                    self.inherited_copies((a.input, i), (a.ty, from), &mut copies);
                }
            }
        }
        (rules, copies)
    }

    fn inherited_copies(&self, (ty, list): FieldId, (from_ty, from): FieldId, copies: &mut Vec<(FieldId, Ex)>) {
        let (Some(T::List(form)), Some(T::List(items))) = (&self.types[ty].fields[list].t, &self.types[from_ty].fields[from].t) else { return };
        let (decl, at) = &self.decls[from_ty][from];
        for (name, path) in decl.map_of("copy") {
            if self.types[*form].field(name).is_some_and(|c| self.types[*form].fields[c].is_copy) {
                copies.extend(self.copy_path(*form, name, path.as_str().unwrap_or(""), at));
            }
        }
        for (i, field) in self.types[*form].fields.iter().enumerate() {
            if let Some(f) = self.types[*items].field(&field.name) {
                self.inherited_copies((*form, i), (*items, f), copies);
            }
        }
    }

    fn copy_path(&self, items: TyId, name: &str, path: &str, at: &str) -> Option<(FieldId, Ex)> {
        let f = self.types[items].field(name)?;
        let first = path.split('.').next().unwrap_or("");
        let start = self.field_named(items, first, at)?;
        if !matches!(self.types[items].fields[start].t, Some(T::Ref(_)) | None) || !path.contains('.') {
            return self.no("bad_type", at, "a copy begins with a reference of the item");
        }
        let t = self.types[items].fields[f].t.clone()?;
        let s = Scope { row: Some(items), ..Scope::default() };
        let ex = self.checker(&s, at).fitting(&format!("row.{path}"), &t)?;
        Some(((items, f), ex))
    }

    fn list_rules(&self, decl: &Json, items: TyId, input: Option<TyId>, at: &str) -> Option<ListRules> {
        let count = |k: &str, or| decl.get(k).and_then(Json::as_i64).and_then(|n| usize::try_from(n).ok()).unwrap_or(or);
        let unique_by = match decl.str_of("unique_by") {
            Some(f) => {
                let at = format!("{at}/unique_by");
                let f = self.field_named(items, f, &at)?;
                if self.types[items].fields[f].is_live() {
                    return self.no("bad_pair", &at, "a live field");
                }
                Some(f)
            }
            None => None,
        };
        let total = match decl.get("total") {
            Some(t) => {
                let at = format!("{at}/total");
                let field = self.field_named(items, t.text_of("field"), &at)?;
                if !matches!(self.types[items].fields[field].t, Some(T::Int | T::Dec) | None) {
                    return self.no("bad_type", &at, "only numbers have a total");
                }
                let bound = |k: &str| match t.get(k).or_else(|| t.get("equals")) {
                    None => Some(None),
                    Some(Json::Num(n)) if num::parse_number(n).is_some() => Some(num::parse_number(n)),
                    Some(_) => self.no("bad_type", &at, "a number has no exponent"),
                };
                Some(Total { field, min: bound("min")?, max: bound("max")? })
            }
            None => None,
        };
        let at_least = match decl.get("at_least") {
            Some(a) => {
                let at = format!("{at}/at_least");
                let reads_input = [a.str_of("where"), a.str_of("when")].into_iter().flatten().any(|x| {
                    let mut found = false;
                    if let Ok(ast) = crate::expr::parse::parse(x) {
                        ast.walk(&mut |n| found |= matches!(n, crate::expr::parse::Ast::Path(p) if p[0] == "input"));
                    }
                    found
                });
                if reads_input && input.is_none() {
                    // Checked in each action that has the list as an input; nothing else knows the input.
                    None
                } else {
                    let when = Scope { input, ..Scope::common() };
                    let filter = Scope { item: Some(items), all_item_fields: true, ..when.clone() };
                    let when = self.optional_fitting(a, "when", &when, &T::Bool, &at);
                    let filter = self.fitting(a, "where", &filter, &T::Bool, &at);
                    let n = a.get("n").and_then(Json::as_i64).and_then(|n| usize::try_from(n).ok())?;
                    let (filter, when) = (filter?, when?);
                    let late = [Some(&filter), when.as_ref()].into_iter().flatten().any(|x| self.is_late(x, items, input));
                    Some(AtLeast { filter, n, when, late })
                }
            }
            None => None,
        };
        Some(ListRules { min_items: count("min_items", 0), max_items: count("max_items", 1000), unique_by, total, at_least })
    }

    /// Does a check follow a reference, or read a `copy` or a reference that is still a natural key?
    fn is_late(&self, ex: &Ex, items: TyId, input: Option<TyId>) -> bool {
        let mut late = false;
        ex.walk(&mut |x| {
            late |= match x {
                Ex::Get(Src::Of(..), _) => true,
                Ex::Get(Src::Item, f) => self.types[items].fields[*f].is_copy || self.types[items].fields[*f].by.is_some(),
                Ex::Get(Src::Input, f) => input.is_some_and(|i| self.types[i].fields[*f].by.is_some()),
                Ex::Tally(_) | Ex::Balance(..) | Ex::Account(..) | Ex::Calc(_) | Ex::Rate(_) => true,
                _ => false,
            };
        });
        late
    }

    pub(super) fn visibility(&self) -> Vec<(TyId, (Option<Vec<RowRule>>, Vec<HideRule>))> {
        let mut all = Vec::new();
        for (i, e) in self.list("visibility").iter().enumerate() {
            let at = format!("/visibility/{i}");
            let Some(ty) = self.type_named(e.text_of("type"), &format!("{at}/type")) else { continue };
            let s = Scope { row: Some(ty), tally: true, money: true, ..Scope::common() };
            let mut rules = Vec::new();
            for (j, r) in e.list_of("rows").iter().enumerate() {
                let at = format!("{at}/rows/{j}");
                let roles = self.roles_of(r, &at);
                let filter = self.optional_fitting(r, "where", &s, &T::Bool, &at);
                if let (Some(roles), Some(filter)) = (roles, filter) {
                    let filter = filter.map(|ex| sql::filter(&self.types, &self.types[ty], ex));
                    rules.push(RowRule { roles: roles.unwrap_or_default(), filter });
                }
            }
            let mut hide = Vec::new();
            for (j, h) in e.list_of("hide").iter().enumerate() {
                let at = format!("{at}/hide/{j}");
                let fields: Option<Vec<usize>> = h.strings_of("fields").unwrap_or_default().iter().map(|f| self.field_named(ty, f, &format!("{at}/fields"))).collect();
                let roles = self.roles_of(h, &at);
                let when = self.optional_fitting(h, "when", &s, &T::Bool, &at);
                if let (Some(fields), Some(roles), Some(when)) = (fields, roles, when) {
                    hide.push(HideRule { fields, roles, when });
                }
            }
            all.push((ty, (e.get("rows").map(|_| rules), hide)));
        }
        all
    }

    /// The plain copy of a list: item fields of the same names, with types that fit (§5.3).
    pub(super) fn list_fits(&self, from: TyId, to: TyId) -> bool {
        let given = |f: &&Field| f.sent;
        let wanted = |f: &&Field| f.owner == Owner::Caller && !f.is_copy;
        let to_fields: Vec<&Field> = self.types[to].fields.iter().filter(wanted).collect();
        let from_fields: Vec<&Field> = self.types[from].fields.iter().filter(given).collect();
        from_fields.len() == to_fields.len()
            && from_fields.iter().all(|a| {
                to_fields.iter().any(|b| a.name == b.name && match (&a.t, &b.t) {
                    (Some(T::List(x)), Some(T::List(y))) => self.list_fits(*x, *y),
                    (Some(x), Some(y)) => fits(x, y),
                    _ => true,
                })
            })
    }
}
