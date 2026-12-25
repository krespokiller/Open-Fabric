//! The second group of checks (§6.2): environment, time zone, names that repeat, routes. They look only at the
//! document, before anything is resolved.

use super::Fault;
use crate::json::Json;
use crate::model::Segment;
use crate::schema::child;
use crate::time::Zone;
use std::collections::{HashMap, HashSet};

struct Names<'a> {
    sheet: &'a Json,
    faults: Vec<Fault>,
}

pub fn check(sheet: &Json) -> Vec<Fault> {
    let mut n = Names { sheet, faults: Vec::new() };
    if Zone::named(sheet.text_of("timezone")).is_none() {
        n.fault("bad_zone", "/timezone", "unknown time zone");
    }
    n.entries();
    n.records();
    n.inputs();
    n.routes();
    n.faults
}

/// Name and pointer of each entry of an object of the sheet.
fn members<'a>(sheet: &'a Json, key: &'a str) -> impl Iterator<Item = (&'a str, &'a Json, String)> {
    sheet.map_of(key).iter().map(move |(k, v)| (k.as_str(), v, child(&format!("/{key}"), k)))
}
fn elements<'a>(sheet: &'a Json, key: &'a str) -> impl Iterator<Item = (&'a Json, String)> {
    sheet.list_of(key).iter().enumerate().map(move |(i, v)| (v, format!("/{key}/{i}")))
}

/// Method and segments of a route, as the schema already guarantees them.
pub fn split_route(route: &str) -> (String, Vec<Segment>) {
    let (method, path) = route.split_once(' ').unwrap_or((route, "/"));
    let segments = if path == "/" { Vec::new() } else { path[1..].split('/').collect() };
    let segments = segments.into_iter().map(|s| match s.strip_prefix('{') {
        Some(p) => Segment::Param(p.trim_end_matches('}').to_string()),
        None => Segment::Literal(s.to_string()),
    });
    (method.to_string(), segments.collect())
}

impl Names<'_> {
    fn fault(&mut self, code: &'static str, at: &str, why: impl Into<String>) {
        self.faults.push(Fault { code, at: at.to_string(), why: why.into() });
    }

    fn unique<'x>(&mut self, all: impl Iterator<Item = (&'x str, String)>, what: &str) {
        let mut seen = HashSet::new();
        for (name, at) in all {
            if !seen.insert(name) {
                self.fault("duplicate_name", &at, format!("two {what} {name}"));
            }
        }
    }

    fn entries(&mut self) {
        let sheet = self.sheet;
        for key in ["calcs", "tallies", "balances"] {
            self.unique(elements(sheet, key).map(|(e, at)| (e.text_of("name"), at)), key);
        }
        let queues = elements(sheet, "receivables").chain(elements(sheet, "waitings"));
        self.unique(queues.map(|(e, at)| (e.text_of("name"), at)), "receivables or waitings");
        self.unique(elements(sheet, "visibility").map(|(e, at)| (e.text_of("type"), at)), "visibility entries of");
        self.unique(elements(sheet, "lifecycles").map(|(e, at)| (e.text_of("field"), at)), "lifecycles of");
        self.unique(elements(sheet, "codes").map(|(e, at)| (e.text_of("field"), at)), "codes of");
        self.unique(elements(sheet, "stocks").map(|(e, at)| (e.text_of("level"), at)), "stocks of");
        let repeated = elements(sheet, "repeat_keys").flat_map(|(e, at)| e.list_of("actions").iter().filter_map(Json::as_str).map(move |a| (a, at.clone())));
        self.unique(repeated, "repeat keys of action");
        let live = |e: &Json| e.get("worked_out").is_some_and(|w| w.as_str() == Some("live"));
        self.unique(elements(sheet, "derived").filter(|(e, _)| live(e)).map(|(e, at)| (e.text_of("field"), at)), "live values of");
        let live_fields: HashSet<&str> = elements(sheet, "derived").filter(|(e, _)| live(e)).map(|(e, _)| e.text_of("field")).collect();
        for (e, at) in elements(sheet, "derived").filter(|(e, _)| !live(e)) {
            if live_fields.contains(e.text_of("field")) {
                self.fault("duplicate_name", &at, format!("{} is live and stored", e.text_of("field")));
            }
        }
        for (e, at) in elements(sheet, "lifecycles") {
            if e.list_of("states").iter().any(|s| s.as_str() == Some("none")) {
                self.fault("duplicate_name", &at, "no state is called none");
            }
            let (ty, field) = e.text_of("field").split_once('.').unwrap_or(("", ""));
            if sheet.get("records").and_then(|r| r.get(ty)).and_then(|t| t.get("fields")).is_some_and(|f| f.get(field).is_some()) {
                self.fault("duplicate_name", &at, format!("{ty} declares {field} already"));
            }
        }
        for (_, c, at) in members(sheet, "calendars") {
            let days = c.map_of("week").iter().flat_map(|(range, _)| super::pieces::weekdays(range)).collect::<Vec<_>>();
            if days.iter().collect::<HashSet<_>>().len() < days.len() {
                self.fault("duplicate_name", &at, "a weekday is named twice");
            }
        }
        if let Some(actor) = sheet.get("actor") {
            let roles = match actor.str_of("role_field") {
                Some(f) => {
                    let field = sheet.get("records").and_then(|r| r.get(actor.text_of("type"))).and_then(|t| t.get("fields")).and_then(|t| t.get(f));
                    field.and_then(|f| f.strings_of("options")).unwrap_or_default()
                }
                None => vec![actor.text_of("role").to_string()],
            };
            if roles.iter().any(|r| r == "admin" || r == "public") {
                self.fault("duplicate_name", "/actor", "admin and public are roles of the engine");
            }
        }
    }

    /// Options of a declaration and of the items inside it.
    fn options(&mut self, decl: &Json, at: &str) {
        if let Some(options) = decl.strings_of("options") {
            if options.iter().collect::<HashSet<_>>().len() < options.len() {
                self.fault("duplicate_name", &format!("{at}/options"), "an option is there twice");
            }
        }
        for (k, item) in decl.map_of("items") {
            self.options(item, &child(&format!("{at}/items"), k));
        }
    }

    fn records(&mut self) {
        let sheet = self.sheet;
        let actor = sheet.get("actor").map_or("", |a| a.text_of("type"));
        for (name, r, at) in members(sheet, "records") {
            for (f, decl) in r.map_of("fields") {
                let at = child(&format!("{at}/fields"), f);
                if f == "id" || f == "created" || (f == "key" && name == actor) {
                    self.fault("duplicate_name", &at, format!("{f} is a field of the engine"));
                }
                self.options(decl, &at);
            }
        }
    }

    /// Two inputs that would be the same field of the body.
    fn wires(&mut self, decls: &[(String, Json)], path: &[Segment], at: &str) {
        let in_path = |name: &str| path.contains(&Segment::Param(name.to_string()));
        let wires = decls.iter().filter(|(n, _)| !in_path(n)).map(|(n, d)| (d.str_of("wire").unwrap_or(n), child(at, n)));
        self.unique(wires, "inputs with the wire name");
        for (n, d) in decls {
            self.options(d, &child(at, n));
            if d.get("items").is_some() {
                self.wires(d.map_of("items"), &[], &format!("{}/items", child(at, n)));
            }
        }
    }

    fn inputs(&mut self) {
        let sheet = self.sheet;
        for (_, a, at) in members(sheet, "actions") {
            self.wires(a.map_of("input"), &split_route(a.text_of("route")).1, &format!("{at}/input"));
        }
        for (_, v, at) in members(sheet, "views") {
            self.wires(v.map_of("params"), &split_route(v.text_of("route")).1, &format!("{at}/params"));
            let parts = v.get("part").into_iter().chain(v.map_of("parts").iter().map(|p| &p.1));
            for page in parts.filter_map(|p| p.get("list").and_then(|l| l.get("page"))) {
                let name = page.str_of("param").unwrap_or("page");
                if v.map_of("params").iter().any(|(n, d)| n == name || d.str_of("wire") == Some(name)) {
                    self.fault("duplicate_name", &at, format!("the page parameter {name} is a parameter too"));
                }
            }
        }
    }

    fn routes(&mut self) {
        let sheet = self.sheet;
        let mut seen: HashMap<String, String> = HashMap::new();
        let actions = members(sheet, "actions").map(|(_, a, at)| (a, at, "input"));
        let views = members(sheet, "views").map(|(_, v, at)| (v, at, "params"));
        for (e, at, inputs) in actions.chain(views).collect::<Vec<_>>() {
            let (method, segments) = split_route(e.text_of("route"));
            let at = format!("{at}/route");
            let form = segments.iter().fold(method, |s, x| s + "/" + if let Segment::Literal(l) = x { l } else { "{}" });
            if segments == [Segment::Literal("health".into())] {
                self.fault("bad_route", &at, "/health belongs to the engine");
            }
            if let Some(other) = seen.insert(form, at.clone()) {
                self.fault("bad_route", &at, format!("the same route as {other}"));
            }
            let mut params = HashSet::new();
            for s in &segments {
                let Segment::Param(p) = s else { continue };
                let target = e.get("target");
                let implied = p == "id" && target.is_some_and(|t| t.text_of("mode") == "change");
                if e.get(inputs).is_none_or(|i| i.get(p).is_none()) && !implied {
                    self.fault("bad_route", &at, format!("the parameter {p} is not an input"));
                }
                if !params.insert(p) {
                    self.fault("bad_route", &at, format!("the parameter {p} is there twice"));
                }
            }
        }
    }
}
