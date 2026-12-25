//! Views and the shapes of answers (§9.23).

use super::Loader;
use super::names::split_route;
use crate::expr::check::Scope;
use crate::expr::ir::{Ex, SortKey, Src};
use crate::expr::parse::{Ast, pieces};
use crate::json::Json;
use crate::model::{CREATED, ID, Part, Piece, Shape, View};
use crate::schema::child;
use crate::sql;
use crate::value::{T, TyId};

impl Loader {
    pub(super) fn build_view_params(&mut self) -> Vec<TyId> {
        self.map("views").iter().map(|(name, v)| {
            let route = split_route(v.text_of("route")).1;
            let at = format!("{}/params", child("/views", name));
            let form = self.input_form(name, v.map_of("params"), &route, None, &at);
            for f in 0..self.types[form].fields.len() {
                if matches!(self.types[form].fields[f].t, Some(T::Choices(_) | T::List(_))) {
                    self.fault("bad_type", &child(&at, &self.types[form].fields[f].name), "a set or a list cannot be a parameter");
                }
            }
            form
        }).collect()
    }

    pub(super) fn views(&self, params: &[TyId]) -> Vec<Option<View>> {
        self.sheet.map_of("views").iter().zip(params).map(|((name, v), params)| self.view(name, v, *params)).collect()
    }

    fn view(&self, name: &str, v: &Json, params: TyId) -> Option<View> {
        let at = child("/views", name);
        let roles = self.roles_of(v, &at);
        let errors = self.errors(v.get("errors"), &format!("{at}/errors"));
        let single = v.get("part").is_some();
        let parts: Vec<Option<(String, Part)>> = match v.get("part") {
            Some(p) => vec![self.part(p, params, &format!("{at}/part")).map(|p| (String::new(), p))],
            None => v.map_of("parts").iter().map(|(n, p)| Some((n.clone(), self.part(p, params, &child(&format!("{at}/parts"), n))?))).collect(),
        };
        let parts: Vec<(String, Part)> = parts.into_iter().collect::<Option<_>>()?;
        let pages = parts.iter().filter_map(|(_, p)| if let Part::List { page: Some((_, name)), .. } = p { Some(name.clone()) } else { None }).collect();
        let find_inputs = parts.iter().filter_map(|(_, p)| match p {
            Part::One { find, .. } => match find.as_slice() {
                [(ID, Ex::Get(Src::Input, i))] => Some(*i),
                _ => None,
            },
            _ => None,
        }).collect();
        Some(View {
            route: split_route(v.text_of("route")).1,
            roles: roles?,
            params,
            refuse_unknown: v.str_of("unknown") == Some("refuse"),
            parts,
            single,
            pages,
            find_inputs,
            errors: errors?,
        })
    }

    fn part(&self, p: &Json, params: TyId, at: &str) -> Option<Part> {
        let common = Scope { input: Some(params), ..Scope::common() };
        let (kind, body) = p.members().first().map(|(k, b)| (k.as_str(), b))?;
        let at = format!("{at}/{kind}");
        if kind == "one" {
            let ty = self.type_named(body.text_of("type"), &format!("{at}/type"))?;
            let find = self.find(body.map_of("find"), ty, &common, &format!("{at}/find"));
            let shape = self.part_shape(body, ty, &at);
            return Some(Part::One { ty, find: find?, shape: shape? });
        }
        let ty = self.type_named(body.text_of("over"), &format!("{at}/over"))?;
        let s = Scope { row: Some(ty), tally: true, money: true, ..common };
        let pieces = match body.str_of("where") {
            Some(src) => self.pieces(src, &s, ty, params, &format!("{at}/where")),
            None => Some(Vec::new()),
        };
        if kind == "total" {
            let (fold, field, _) = self.fold(body, ty, &at)?;
            return Some(Part::Total { ty, pieces: pieces?, fold, field });
        }
        let latest = match body.get("latest_per") {
            Some(l) => {
                let at = format!("{at}/latest_per");
                let by: Vec<Option<SortKey>> = l.strings_of("by").unwrap_or_default().iter().map(|name| {
                    let (ex, t) = self.checker(&s, &format!("{at}/by")).any(&format!("row.{name}"))?;
                    if matches!(t, T::List(_)) {
                        return self.no("bad_type", &format!("{at}/by"), "a list makes no groups");
                    }
                    Some(SortKey { ex, t, desc: false })
                }).collect();
                let order = self.sort_keys(&l.strings_of("order").unwrap_or_default(), ty, &format!("{at}/order"));
                Some((by.into_iter().collect::<Option<_>>()?, order?))
            }
            None => None,
        };
        let sort = self.sort_keys(&body.strings_of("sort").unwrap_or_default(), ty, &format!("{at}/sort"));
        let shape = self.part_shape(body, ty, &at);
        let page = body.get("page").map(|p| {
            let size = p.get("size").and_then(Json::as_i64).and_then(|n| usize::try_from(n).ok()).unwrap_or(1);
            (size, p.str_of("param").unwrap_or("page").to_string())
        });
        Some(Part::List { ty, pieces: pieces?, latest, sort: sort?, shape: shape?, page })
    }

    /// The filter cut in pieces, each with the parameters that it names.
    fn pieces(&self, src: &str, s: &Scope, ty: TyId, params: TyId, at: &str) -> Option<Vec<Piece>> {
        let c = self.checker(s, at);
        let all: Vec<Option<Piece>> = pieces(c.parse(src)?).iter().map(|ast| {
            let (ex, t) = c.typed(ast)?;
            if !matches!(t, T::Bool | T::Null) {
                return self.no("bad_type", at, format!("{} is not a condition", self.show(&t)));
            }
            let mut named = Vec::new();
            ast.walk(&mut |a| {
                if let Ast::Path(p) = a {
                    if p[0] == "input" {
                        named.extend(p.get(1).and_then(|n| self.types[params].field(n)));
                    }
                }
            });
            Some(Piece { params: named, filter: sql::filter(&self.types, &self.types[ty], ex) })
        }).collect();
        all.into_iter().collect()
    }

    fn part_shape(&self, body: &Json, ty: TyId, at: &str) -> Option<Shape> {
        match body.get("fields") {
            Some(shape) => self.shape(shape, ty, false, &format!("{at}/fields")),
            None => Some(self.default_shape(ty)),
        }
    }

    /// `id`, the declared fields and the states.
    pub(super) fn default_shape(&self, ty: TyId) -> Shape {
        self.all_fields(ty, None)
    }
    fn all_fields(&self, ty: TyId, but: Option<usize>) -> Shape {
        let t = &self.types[ty];
        let fields = t.fields.iter().enumerate().filter(|(f, _)| !(t.has_table() && *f == CREATED) && but != Some(*f));
        Shape::Object(fields.map(|(f, field)| (field.name.clone(), self.leaf(vec![(ty, f)]))).collect())
    }
    /// A path; if it leads to a list, its items with all their fields.
    fn leaf(&self, path: Vec<(TyId, usize)>) -> Shape {
        let end = path.last().and_then(|(ty, f)| self.types[*ty].fields[*f].t.as_ref());
        match end {
            Some(T::List(items)) => {
                // Items with a type of their own do not name their parent.
                let items = self.all_fields(*items, self.types[*items].parent);
                Shape::List(path, Box::new(items))
            }
            _ => Shape::Path(path),
        }
    }

    pub(super) fn shape(&self, j: &Json, ty: TyId, key: bool, at: &str) -> Option<Shape> {
        match j {
            Json::Str(p) if p == "key" && key => Some(Shape::Key),
            Json::Str(p) => Some(self.leaf(self.shape_path(p, ty, at)?)),
            Json::Obj(o) if j.get("$list").is_some() => {
                let at_list = format!("{at}/$list");
                let path = self.shape_path(o.iter().find(|(k, _)| k == "$list").and_then(|(_, v)| v.as_str())?, ty, &at_list)?;
                let (last_ty, last) = *path.last()?;
                let T::List(items) = self.types[last_ty].fields[last].t.as_ref()? else { return self.no("bad_type", &at_list, "this is not a list") };
                let fields = self.shape(j.get("$fields")?, *items, false, &format!("{at}/$fields"))?;
                Some(Shape::List(path, Box::new(fields)))
            }
            _ => {
                let all: Vec<Option<(String, Shape)>> = j.members().iter().map(|(k, v)| Some((k.clone(), self.shape(v, ty, key, &child(at, k))?))).collect();
                Some(Shape::Object(all.into_iter().collect::<Option<_>>()?))
            }
        }
    }

    fn shape_path(&self, path: &str, ty: TyId, at: &str) -> Option<Vec<(TyId, usize)>> {
        let mut ty = ty;
        let mut all = Vec::new();
        let names: Vec<&str> = path.split('.').collect();
        for (i, name) in names.iter().enumerate() {
            let f = self.field_named(ty, name, at)?;
            all.push((ty, f));
            if i + 1 == names.len() {
                self.types[ty].fields[f].t.as_ref()?;
                break;
            }
            match self.types[ty].fields[f].t.as_ref()? {
                T::Ref(to) => ty = *to,
                _ => return self.no("bad_name", at, format!("{name} is not a reference")),
            }
        }
        Some(all)
    }
}
