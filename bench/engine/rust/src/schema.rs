//! Checks a document against `norm.schema.json`, the copy inside this program. Only the keywords of JSON Schema
//! that the norm uses are known; a test makes sure that there are no others.

use crate::json::Json;
use crate::num::{Num, int, parse_number};
use regex::Regex;
use std::collections::HashMap;

pub const NORM_SCHEMA: &str = include_str!("norm.schema.json");

/// JSON pointers of the places that do not satisfy the schema, with the reason.
pub fn check(doc: &Json) -> Vec<(String, String)> {
    let Ok(root) = Json::parse(NORM_SCHEMA.as_bytes()) else {
        return vec![(String::new(), "the schema inside the program is damaged".into())];
    };
    let mut c = Checker { root: &root, patterns: HashMap::new(), faults: Vec::new() };
    c.visit(&root, doc, "");
    c.faults
}

struct Checker<'a> {
    root: &'a Json,
    patterns: HashMap<&'a str, Option<Regex>>,
    faults: Vec<(String, String)>,
}

fn number(j: &Json) -> Option<Num> {
    if let Json::Num(n) = j { parse_number(n) } else { None }
}

fn is_type(name: &str, v: &Json) -> bool {
    match name {
        "null" => matches!(v, Json::Null),
        "boolean" => matches!(v, Json::Bool(_)),
        "string" => matches!(v, Json::Str(_)),
        "array" => matches!(v, Json::Arr(_)),
        "object" => matches!(v, Json::Obj(_)),
        "number" => matches!(v, Json::Num(_)),
        "integer" => number(v).is_some_and(|n| n.is_integer()),
        _ => false,
    }
}

impl<'a> Checker<'a> {
    fn fault(&mut self, at: &str, why: impl Into<String>) {
        self.faults.push((at.to_string(), why.into()));
    }

    fn passes(&mut self, schema: &'a Json, v: &Json) -> bool {
        let kept = std::mem::take(&mut self.faults);
        self.visit(schema, v, "");
        std::mem::replace(&mut self.faults, kept).is_empty()
    }

    fn matches(&mut self, pattern: &'a str, s: &str) -> bool {
        let re = self.patterns.entry(pattern).or_insert_with(|| Regex::new(pattern).ok());
        re.as_ref().is_some_and(|r| r.is_match(s))
    }

    fn visit(&mut self, schema: &'a Json, v: &Json, at: &str) {
        for (key, rule) in schema.members() {
            let len = match v {
                Json::Str(s) => s.chars().count(),
                Json::Arr(a) => a.len(),
                Json::Obj(o) => o.len(),
                _ => 0,
            };
            let limit = usize::try_from(rule.as_i64().unwrap_or(0)).unwrap_or(0);
            let short = |c: &mut Self, bad: bool| {
                if bad {
                    c.fault(at, format!("breaks {key} {limit}"));
                }
            };
            match (key.as_str(), v) {
                ("$ref", _) => {
                    let name = rule.as_str().and_then(|r| r.rsplit('/').next()).unwrap_or("");
                    if let Some(def) = self.root.get("$defs").and_then(|d| d.get(name)) {
                        self.visit(def, v, at);
                    }
                }
                ("type", _) => {
                    let ok = match rule {
                        Json::Str(t) => is_type(t, v),
                        many => many.items().iter().filter_map(Json::as_str).any(|t| is_type(t, v)),
                    };
                    if !ok {
                        self.fault(at, format!("is not of type {rule}"));
                        return; // nothing else can be said about a value of another type
                    }
                }
                ("const", _) if rule.canonical() != v.canonical() => self.fault(at, format!("is not {rule}")),
                ("enum", _) if !rule.items().contains(v) => self.fault(at, format!("is not one of {rule}")),
                ("pattern", Json::Str(s)) => {
                    let pattern = rule.as_str().unwrap_or("");
                    if !self.matches(pattern, s) {
                        self.fault(at, format!("does not match {pattern}"));
                    }
                }
                ("minLength", Json::Str(_)) | ("minItems", Json::Arr(_)) | ("minProperties", Json::Obj(_)) => short(self, len < limit),
                ("maxLength", Json::Str(_)) | ("maxItems", Json::Arr(_)) => short(self, len > limit),
                ("minimum", Json::Num(_)) => short(self, number(v).is_none_or(|n| n < int(rule.as_i64().unwrap_or(0)))),
                ("maximum", Json::Num(_)) => short(self, number(v).is_none_or(|n| n > int(rule.as_i64().unwrap_or(0)))),
                ("uniqueItems", Json::Arr(a)) => {
                    let mut all: Vec<String> = a.iter().map(Json::canonical).collect();
                    all.sort_unstable();
                    if all.windows(2).any(|w| w[0] == w[1]) {
                        self.fault(at, "has the same element twice");
                    }
                }
                ("items", Json::Arr(a)) => {
                    for (i, x) in a.iter().enumerate() {
                        self.visit(rule, x, &format!("{at}/{i}"));
                    }
                }
                ("properties", Json::Obj(o)) => {
                    for (k, x) in o {
                        if let Some(sub) = rule.get(k) {
                            self.visit(sub, x, &child(at, k));
                        }
                    }
                }
                ("additionalProperties", Json::Obj(o)) => {
                    for (k, x) in o {
                        if schema.get("properties").and_then(|p| p.get(k)).is_some() {
                            continue;
                        }
                        if *rule == Json::Bool(false) {
                            self.fault(&child(at, k), "is not a key of this object");
                        } else {
                            self.visit(rule, x, &child(at, k));
                        }
                    }
                }
                ("propertyNames", Json::Obj(o)) => {
                    for (k, _) in o {
                        self.visit(rule, &Json::Str(k.clone()), &child(at, k));
                    }
                }
                ("required", Json::Obj(_)) => {
                    for k in rule.items().iter().filter_map(Json::as_str) {
                        if v.get(k).is_none() {
                            self.fault(at, format!("lacks {k}"));
                        }
                    }
                }
                ("dependentRequired", Json::Obj(_)) => {
                    for (k, needs) in rule.members() {
                        for n in needs.items().iter().filter_map(Json::as_str) {
                            if v.get(k).is_some() && v.get(n).is_none() {
                                self.fault(at, format!("has {k} but lacks {n}"));
                            }
                        }
                    }
                }
                ("allOf", _) => {
                    for sub in rule.items() {
                        self.visit(sub, v, at);
                    }
                }
                ("anyOf", _) => {
                    if !rule.items().iter().any(|sub| self.passes(sub, v)) {
                        self.fault(at, "fits none of the allowed forms");
                    }
                }
                ("oneOf", _) => {
                    let n = rule.items().iter().filter(|sub| self.passes(sub, v)).count();
                    if n != 1 {
                        self.fault(at, format!("fits {n} of the allowed forms and not one"));
                    }
                }
                ("not", _) => {
                    if self.passes(rule, v) {
                        self.fault(at, format!("has a forbidden form: {rule}"));
                    }
                }
                ("if", _) => {
                    let branch = if self.passes(rule, v) { "then" } else { "else" };
                    if let Some(sub) = schema.get(branch) {
                        self.visit(sub, v, at);
                    }
                }
                _ => {}
            }
        }
    }
}

/// The pointer of a member of the object at `at`.
pub fn child(at: &str, key: &str) -> String {
    format!("{at}/{}", key.replace('~', "~0").replace('/', "~1"))
}

#[cfg(test)]
mod tests {
    use super::*;

    const KNOWN: &[&str] = &["$ref", "type", "const", "enum", "pattern", "minLength", "minItems", "minProperties", "maxLength", "maxItems", "minimum", "maximum",
        "uniqueItems", "items", "properties", "additionalProperties", "propertyNames", "required", "dependentRequired", "allOf", "anyOf", "oneOf", "not", "if",
        "then", "else", "$schema", "$id", "title", "description", "$defs"];

    fn walk(s: &Json) {
        for (k, v) in s.members() {
            assert!(KNOWN.contains(&k.as_str()), "keyword {k} is not known");
            match k.as_str() {
                "properties" | "$defs" => v.members().iter().for_each(|(_, x)| walk(x)),
                "items" | "additionalProperties" | "propertyNames" | "not" | "if" | "then" | "else" => walk(v),
                "allOf" | "anyOf" | "oneOf" => v.items().iter().for_each(walk),
                "pattern" => assert!(Regex::new(v.as_str().unwrap()).is_ok()),
                _ => {}
            }
        }
    }

    #[test]
    fn is_the_schema_of_the_norm() {
        assert_eq!(NORM_SCHEMA, std::fs::read_to_string(concat!(env!("CARGO_MANIFEST_DIR"), "/../norm/norm.schema.json")).unwrap());
    }

    #[test]
    fn knows_every_keyword_of_the_norm() {
        walk(&Json::parse(NORM_SCHEMA.as_bytes()).unwrap());
    }

    #[test]
    fn examples_pass_and_faults_are_found() {
        for f in ["kayaks", "pottery", "allotments"] {
            let s = std::fs::read(format!("{}/../norm/examples/{f}.sheet.json", env!("CARGO_MANIFEST_DIR"))).unwrap();
            assert_eq!(check(&Json::parse(&s).unwrap()), vec![]);
        }
        let faulty = |s: &str| !check(&Json::parse(s.as_bytes()).unwrap()).is_empty();
        let sheet = |records: &str, more: &str| format!(r#"{{"norm":1,"name":"x","timezone":"UTC","records":{records}{more}}}"#);
        assert!(!faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"int"}}}}"#, "")));
        assert!(!faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"int"}}}}"#, "").replace("\"norm\":1", "\"norm\":1.0")));
        assert!(faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"int","options":["a"]}}}}"#, "")));
        assert!(faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"ref"}}}}"#, "")));
        assert!(faulty(&sheet(r#"{"a":{"fields":{"x":{"type":"int"}}}}"#, "")));
        assert!(faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"list"}}}}"#, "")));
        assert!(faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"int"}}}}"#, r#","views":{"v":{"route":"GET /a"}}"#)));
        assert!(faulty(&sheet(r#"{"A":{"fields":{"x":{"type":"int"}}}}"#, r#","other":1"#)));
        assert!(faulty("[]"));
    }
}
