//! From the target of a request to an Action or a View (§2).

use crate::call::Goal;
use crate::model::{Model, Segment};

/// Longest path with its query.
const MAX_TARGET: usize = 8192;

struct Route {
    method: String,
    segments: Vec<Segment>,
    goal: Goal,
}

/// In the order in which they are tried: of two routes that match the same path, the one with a literal in the
/// first segment where they differ comes first.
pub struct Routes(Vec<Route>);

#[derive(Debug, PartialEq, Eq)]
pub enum Found {
    Health,
    Goal(Goal, Vec<(String, String)>),
}

pub type Pairs = Vec<(String, String)>;

impl Routes {
    pub fn new(m: &Model) -> Routes {
        let actions = m.actions.iter().enumerate().map(|(i, a)| (a.method.clone(), a.route.clone(), Goal::Action(i)));
        let views = m.views.iter().enumerate().map(|(i, v)| ("GET".to_string(), v.route.clone(), Goal::View(i)));
        Routes::of(actions.chain(views).collect())
    }
    fn of(all: Vec<(String, Vec<Segment>, Goal)>) -> Routes {
        let mut all: Vec<Route> = all.into_iter().map(|(method, segments, goal)| Route { method, segments, goal }).collect();
        all.sort_by_key(|r| r.segments.iter().map(|s| matches!(s, Segment::Param(_))).collect::<Vec<bool>>());
        Routes(all)
    }

    pub fn find(&self, method: &str, path: &[String]) -> Result<Found, &'static str> {
        if path == ["health"] {
            return if method == "GET" { Ok(Found::Health) } else { Err("no_method") };
        }
        let mut exists = false;
        for r in &self.0 {
            if let Some(params) = fits(&r.segments, path) {
                exists = true;
                if r.method == method {
                    return Ok(Found::Goal(r.goal, params));
                }
            }
        }
        Err(if exists { "no_method" } else { "no_route" })
    }
}

/// The parameters, if the path has this form.
fn fits(route: &[Segment], path: &[String]) -> Option<Pairs> {
    // `/` is a route without segments and a path with one empty segment.
    if route.is_empty() {
        return (path == [""]).then(Vec::new);
    }
    if route.len() != path.len() {
        return None;
    }
    let mut params = Vec::new();
    for (r, p) in route.iter().zip(path) {
        match r {
            _ if p.is_empty() => return None,
            Segment::Literal(l) if l == p => {}
            Segment::Literal(_) => return None,
            Segment::Param(name) => params.push((name.clone(), p.clone())),
        }
    }
    Some(params)
}

/// The decoded segments and the decoded query; `None` is `bad_request`.
pub fn split(target: &str) -> Option<(Vec<String>, Pairs)> {
    if target.len() > MAX_TARGET {
        return None;
    }
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    let path = path.strip_prefix('/').unwrap_or(path);
    let path = path.split('/').map(|s| decode(s, false)).collect::<Option<_>>()?;
    let pair = |p: &str| {
        let (k, v) = p.split_once('=').unwrap_or((p, ""));
        Some((decode(k, true)?, decode(v, true)?))
    };
    let query = query.split('&').filter(|p| !p.is_empty()).map(pair).collect::<Option<_>>()?;
    Some((path, query))
}

fn decode(s: &str, in_query: bool) -> Option<String> {
    let hex = |b: Option<&u8>| b.and_then(|b| char::from(*b).to_digit(16)).and_then(|d| u8::try_from(d).ok());
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while let Some(b) = bytes.get(i) {
        match b {
            b'%' => {
                out.push(hex(bytes.get(i + 1))? * 16 + hex(bytes.get(i + 2))?);
                i += 2;
            }
            b'+' if in_query => out.push(b' '),
            b => out.push(*b),
        }
        i += 1;
    }
    String::from_utf8(out).ok().filter(|s| !s.contains('\0'))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::load::names::split_route;

    #[test]
    fn a_literal_wins_at_the_first_difference() {
        let route = |r: &str, goal| {
            let (method, segments) = split_route(r);
            (method, segments, goal)
        };
        let routes = Routes::of(vec![
            route("GET /a/{x}/{y}", Goal::View(0)),
            route("GET /a/{x}/c", Goal::View(1)),
            route("GET /a/b/{y}", Goal::View(2)),
            route("POST /a/b/c", Goal::Action(0)),
            route("GET /", Goal::View(3)),
        ]);
        let find = |method: &str, target: &str| routes.find(method, &split(target).unwrap().0).map(|f| if let Found::Goal(g, _) = f { Some(g) } else { None });
        assert_eq!(find("GET", "/a/b/c?x"), Ok(Some(Goal::View(2))));
        assert_eq!(find("GET", "/a/z/c"), Ok(Some(Goal::View(1))));
        assert_eq!(find("GET", "/a/z/%63d"), Ok(Some(Goal::View(0))));
        assert_eq!(find("DELETE", "/a/b/c"), Err("no_method"));
        assert_eq!(find("GET", "/a/z/"), Err("no_route"));
        assert_eq!(find("GET", "/A/z/c"), Err("no_route"));
        assert_eq!(find("GET", "/"), Ok(Some(Goal::View(3))));
        assert_eq!(find("GET", "//"), Err("no_route"));
        assert_eq!(find("GET", "/health"), Ok(None));
    }

    #[test]
    fn decodes_paths_and_queries() {
        let (path, query) = split("/a%2Fb/c+d?x=1+2&&y&z=%C3%B1=&x=3").unwrap();
        assert_eq!(path, ["a/b", "c+d"]);
        let query: Vec<(&str, &str)> = query.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
        assert_eq!(query, [("x", "1 2"), ("y", ""), ("z", "ñ="), ("x", "3")]);
        for bad in ["/%", "/%4", "/%zz", "/%ff", "/a?%00", "/a?x=%c3", "/%00"] {
            assert_eq!(split(bad), None, "{bad}");
        }
        assert!(split(&format!("/{}", "a".repeat(8191))).is_some());
        assert!(split(&format!("/{}", "a".repeat(8192))).is_none());
    }
}
