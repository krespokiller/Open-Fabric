//! Values, their types and their JSON form (§3).

use crate::json::Json;
use crate::num::{self, Num};
use crate::time::{self, Duration};
use std::cmp::Ordering;
use std::sync::Arc;

/// Index of a record type in the model.
pub type TyId = usize;

#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub enum T {
    /// `int` and `money`.
    Int,
    Dec,
    Bool,
    Text,
    Choice(Arc<Vec<String>>),
    Choices(Arc<Vec<String>>),
    Day,
    Time,
    Month,
    Dur,
    Ref(TyId),
    /// The type of the items: a record type, or a type without a table for plain items.
    List(TyId),
    /// Only in expressions: `null`.
    Null,
    /// Only in expressions: one of these text literals.
    Words(Vec<String>),
}

/// A record in memory: one value for each field of its type, in the order of the type.
/// Live fields hold `Null`; they are worked out when they are read.
#[derive(Clone, Debug, PartialEq)]
pub struct Rec {
    pub ty: TyId,
    pub vals: Vec<Val>,
}
pub type R = Arc<Rec>;

impl Rec {
    /// The `id` of a record that has one; 0 for plain items.
    pub fn id(&self) -> i64 {
        if let Some(Val::Ref(id)) = self.vals.first() { *id } else { 0 }
    }
}

#[derive(Clone, Debug, PartialEq)]
pub enum Val {
    Null,
    Num(Num),
    Bool(bool),
    /// `text` and `choice`.
    Text(Arc<str>),
    /// `choices`, in order of rank.
    Words(Arc<Vec<String>>),
    Day(i64),
    Time(i64),
    Month(i64),
    Dur(Duration),
    /// 0 names no record: a reference that could not be resolved.
    Ref(i64),
    List(Arc<Vec<R>>),
}

impl Val {
    pub fn text(s: &str) -> Val {
        Val::Text(s.into())
    }
    pub fn int(n: i64) -> Val {
        Val::Num(num::int(n))
    }
    pub fn is_null(&self) -> bool {
        matches!(self, Val::Null)
    }
    pub fn is_true(&self) -> bool {
        matches!(self, Val::Bool(true))
    }
    pub fn as_str(&self) -> Option<&str> {
        if let Val::Text(s) = self { Some(s) } else { None }
    }
    pub fn as_ref(&self) -> Option<i64> {
        if let Val::Ref(id) = self { Some(*id) } else { None }
    }
    pub fn as_num(&self) -> Option<&Num> {
        if let Val::Num(n) = self { Some(n) } else { None }
    }
    pub fn as_i64(&self) -> Option<i64> {
        self.as_num().and_then(num::to_i64)
    }
    pub fn as_day(&self) -> Option<i64> {
        if let Val::Day(d) = self { Some(*d) } else { None }
    }

    /// The natural order of two values of one type. `None` if they have none, or one is `null`.
    pub fn compare(&self, other: &Val) -> Option<Ordering> {
        Some(match (self, other) {
            (Val::Num(a), Val::Num(b)) => a.cmp(b),
            (Val::Bool(a), Val::Bool(b)) => a.cmp(b),
            (Val::Text(a), Val::Text(b)) => a.cmp(b),
            (Val::Day(a), Val::Day(b)) | (Val::Time(a), Val::Time(b)) | (Val::Month(a), Val::Month(b)) | (Val::Ref(a), Val::Ref(b)) => a.cmp(b),
            (Val::Dur(a), Val::Dur(b)) => a.nominal().cmp(&b.nominal()),
            _ => return None,
        })
    }

    pub fn to_json(&self) -> Json {
        match self {
            Val::Null | Val::List(_) => Json::Null,
            Val::Num(n) => Json::Num(num::format(n)),
            Val::Bool(b) => Json::Bool(*b),
            Val::Text(s) => Json::Str(s.to_string()),
            Val::Words(w) => Json::Arr(w.iter().cloned().map(Json::Str).collect()),
            Val::Day(d) => Json::Str(time::write_day(*d)),
            Val::Time(t) => Json::Str(time::write_time(*t)),
            Val::Month(m) => Json::Str(time::write_month(*m)),
            Val::Dur(d) => Json::Str(d.to_string()),
            Val::Ref(id) => Json::Num(id.to_string()),
        }
    }
}

/// A set of words in order of rank, each once. `None` if one is not an option.
fn choices(options: &Arc<Vec<String>>, words: &[Json]) -> Option<Val> {
    let words: Vec<&str> = words.iter().map(Json::as_str).collect::<Option<_>>()?;
    if !words.iter().all(|w| options.iter().any(|o| o == w)) {
        return None;
    }
    Some(Val::Words(Arc::new(options.iter().filter(|o| words.contains(&o.as_str())).cloned().collect())))
}

impl T {
    /// Reads a value that is not `null`. `None`: it is not a legal value of the type. Lists are read elsewhere.
    pub fn read(&self, j: &Json) -> Option<Val> {
        match (self, j) {
            (T::Int | T::Dec | T::Ref(_), Json::Num(n)) => {
                let n = num::parse_short(n)?;
                match self {
                    T::Int => num::fits_int(&n).then_some(Val::Num(n)),
                    T::Dec => num::fits_decimal(&n).then_some(Val::Num(n)),
                    _ => num::to_i64(&n).filter(|id| (1..=num::MAX_INT).contains(id)).map(Val::Ref),
                }
            }
            (T::Bool, Json::Bool(b)) => Some(Val::Bool(*b)),
            (T::Choices(options), Json::Arr(words)) => choices(options, words),
            (T::Int | T::Dec | T::Ref(_) | T::Bool, _) => None,
            (_, Json::Str(s)) => self.read_str(s),
            _ => None,
        }
    }

    /// Types whose JSON form is a string.
    fn read_str(&self, s: &str) -> Option<Val> {
        match self {
            T::Text => Some(Val::text(s)),
            T::Choice(options) => options.iter().any(|o| o == s).then(|| Val::text(s)),
            T::Day => time::parse_day(s).map(Val::Day),
            T::Time => time::parse_time(s).map(Val::Time),
            T::Month => time::parse_month(s).map(Val::Month),
            T::Dur => Duration::parse(s).map(Val::Dur),
            _ => None,
        }
    }

    /// Reads a value from a path or a query, where all arrive as text.
    pub fn read_url(&self, s: &str) -> Option<Val> {
        let whole = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit()) && (s == "0" || !s.starts_with('0'));
        let unsigned = s.strip_prefix('-').unwrap_or(s);
        match self {
            T::Int if whole(unsigned) => self.read(&Json::Num(s.into())),
            T::Dec => {
                let legal = match unsigned.split_once('.') {
                    None => whole(unsigned),
                    Some((w, f)) => whole(w) && !f.is_empty() && f.bytes().all(|b| b.is_ascii_digit()),
                };
                if legal { self.read(&Json::Num(s.into())) } else { None }
            }
            T::Ref(_) if whole(s) && s != "0" && s.len() <= 16 => self.read(&Json::Num(s.into())),
            T::Bool => match s {
                "true" => Some(Val::Bool(true)),
                "false" => Some(Val::Bool(false)),
                _ => None,
            },
            T::Int | T::Ref(_) => None,
            _ => self.read_str(s),
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Clean {
    Trim,
    Upper,
    Lower,
    NoSpaces,
    DigitsOnly,
}

/// The steps in the fixed order of §3.3; `steps` is sorted when the sheet is loaded.
pub fn clean(steps: &[Clean], s: &str) -> String {
    fn single(c: char, mut mapped: impl Iterator<Item = char>) -> char {
        match (mapped.next(), mapped.next()) {
            (Some(m), None) => m,
            _ => c,
        }
    }
    let mut s = s.to_string();
    for step in steps {
        s = match step {
            Clean::Trim => s.trim().to_string(),
            Clean::Upper => s.chars().map(|c| single(c, c.to_uppercase())).collect(),
            Clean::Lower => s.chars().map(|c| single(c, c.to_lowercase())).collect(),
            Clean::NoSpaces => s.chars().filter(|c| !c.is_whitespace()).collect(),
            Clean::DigitsOnly => s.chars().filter(char::is_ascii_digit).collect(),
        };
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    fn read(t: &T, s: &str) -> Option<Json> {
        t.read(&Json::parse(s.as_bytes()).unwrap()).map(|v| v.to_json())
    }
    fn is(t: &T, s: &str, out: &str) {
        assert_eq!(read(t, s).map(|j| j.to_string()).as_deref(), Some(out), "{s}");
    }

    #[test]
    fn numbers_in() {
        is(&T::Int, "5.0", "5");
        is(&T::Int, "-0", "0");
        is(&T::Int, "9007199254740991", "9007199254740991");
        is(&T::Dec, "1.5000000", "1.5");
        is(&T::Dec, "-0.0", "0");
        for (t, s) in [(&T::Int, "5e0"), (&T::Int, "9007199254740992"), (&T::Int, "0.5"), (&T::Int, "\"5\""), (&T::Dec, "0.0000001"), (&T::Dec, "1e1"),
            (&T::Dec, "1000000000000"), (&T::Ref(0), "0"), (&T::Ref(0), "-1"), (&T::Bool, "1"), (&T::Text, "1"), (&T::Day, "20270101")] {
            assert!(read(t, s).is_none(), "{s}");
        }
    }

    #[test]
    fn url_forms() {
        let ok = |t: &T, s: &str| t.read_url(s).is_some();
        assert!(ok(&T::Int, "-5") && ok(&T::Int, "0") && ok(&T::Dec, "0.50") && ok(&T::Ref(0), "12") && ok(&T::Bool, "true") && ok(&T::Text, ""));
        for (t, s) in [(&T::Int, "05"), (&T::Int, "5.0"), (&T::Int, ""), (&T::Int, "+5"), (&T::Dec, ".5"), (&T::Dec, "5."), (&T::Ref(0), "01"), (&T::Ref(0), "0"),
            (&T::Ref(0), "99999999999999999"), (&T::Bool, "1"), (&T::Day, "")] {
            assert!(!ok(t, s), "{s}");
        }
    }

    #[test]
    fn sets_have_the_order_of_the_options() {
        let t = T::Choices(Arc::new(vec!["a".into(), "b".into(), "c".into()]));
        is(&t, r#"["c","a","c"]"#, r#"["a","c"]"#);
        assert!(read(&t, r#"["d"]"#).is_none() && read(&t, "\"a\"").is_none());
    }

    #[test]
    fn cleaning() {
        assert_eq!(clean(&[Clean::Trim, Clean::Upper], "\u{a0} straße\u{2003}"), "STRAßE");
        assert_eq!(clean(&[Clean::Lower], "ΑΣ İ"), "ας İ".replace('ς', "σ"));
        assert_eq!(clean(&[Clean::NoSpaces], " a b\tc\u{3000}"), "abc");
        assert_eq!(clean(&[Clean::DigitsOnly], "+57 300-١"), "57300");
    }
}
