//! JSON as the norm wants it (§3.2): numbers keep their digits, the order of keys is kept, and what
//! RFC 8259 leaves open (repeated keys, lone surrogates, U+0000, depth) is refused.

use num_bigint::BigInt;
use std::collections::HashSet;
use std::fmt::Write as _;

const MAX_DEPTH: usize = 32;

#[derive(Clone, Debug, PartialEq)]
pub enum Json {
    Null,
    Bool(bool),
    /// The digits as they were written.
    Num(String),
    Str(String),
    Arr(Vec<Json>),
    Obj(Vec<(String, Json)>),
}

impl Json {
    pub fn parse(bytes: &[u8]) -> Result<Json, String> {
        let text = std::str::from_utf8(bytes).map_err(|_| "not UTF-8".to_string())?;
        let mut p = Parser { s: text, b: text.as_bytes(), i: 0 };
        p.space();
        let v = p.value(0)?;
        p.space();
        if p.i != p.b.len() {
            return Err(p.fault("text after the value"));
        }
        Ok(v)
    }

    pub fn get(&self, key: &str) -> Option<&Json> {
        match self {
            Json::Obj(o) => o.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            _ => None,
        }
    }
    pub fn is_object(&self) -> bool {
        matches!(self, Json::Obj(_))
    }
    pub fn as_str(&self) -> Option<&str> {
        if let Json::Str(s) = self { Some(s) } else { None }
    }
    pub fn as_bool(&self) -> Option<bool> {
        if let Json::Bool(b) = self { Some(*b) } else { None }
    }
    /// A whole number, written with or without a fraction of zeros.
    pub fn as_i64(&self) -> Option<i64> {
        let r = crate::num::parse_number(if let Json::Num(n) = self { n } else { return None })?;
        if r.is_integer() { i64::try_from(r.to_integer()).ok() } else { None }
    }
    pub fn items(&self) -> &[Json] {
        if let Json::Arr(a) = self { a } else { &[] }
    }
    pub fn members(&self) -> &[(String, Json)] {
        if let Json::Obj(o) = self { o } else { &[] }
    }

    // Shortcuts for a document that already satisfies its schema.
    pub fn str_of(&self, key: &str) -> Option<&str> {
        self.get(key).and_then(Json::as_str)
    }
    pub fn text_of(&self, key: &str) -> &str {
        self.str_of(key).unwrap_or("")
    }
    pub fn list_of(&self, key: &str) -> &[Json] {
        self.get(key).map_or(&[], Json::items)
    }
    pub fn map_of(&self, key: &str) -> &[(String, Json)] {
        self.get(key).map_or(&[], Json::members)
    }
    pub fn flag_of(&self, key: &str, default: bool) -> bool {
        self.get(key).and_then(Json::as_bool).unwrap_or(default)
    }
    pub fn strings_of(&self, key: &str) -> Option<Vec<String>> {
        self.get(key).map(|l| l.items().iter().filter_map(|x| x.as_str().map(String::from)).collect())
    }

    pub fn write(&self, out: &mut String) {
        match self {
            Json::Null => out.push_str("null"),
            Json::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
            Json::Num(n) => out.push_str(n),
            Json::Str(s) => write_str(s, out),
            Json::Arr(a) => {
                out.push('[');
                for (i, v) in a.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    v.write(out);
                }
                out.push(']');
            }
            Json::Obj(o) => {
                out.push('{');
                for (i, (k, v)) in o.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    write_str(k, out);
                    out.push(':');
                    v.write(out);
                }
                out.push('}');
            }
        }
    }

    /// One text for all documents that are equal as JSON values: keys in order, numbers by value.
    pub fn canonical(&self) -> String {
        fn go(j: &Json, out: &mut String) {
            match j {
                Json::Num(n) => out.push_str(&canonical_number(n)),
                Json::Arr(a) => {
                    out.push('[');
                    for v in a {
                        go(v, out);
                        out.push(',');
                    }
                    out.push(']');
                }
                Json::Obj(o) => {
                    let mut keys: Vec<&(String, Json)> = o.iter().collect();
                    keys.sort_by(|a, b| a.0.cmp(&b.0));
                    out.push('{');
                    for (k, v) in keys {
                        write_str(k, out);
                        out.push(':');
                        go(v, out);
                        out.push(',');
                    }
                    out.push('}');
                }
                other => other.write(out),
            }
        }
        let mut s = String::new();
        go(self, &mut s);
        s
    }
}

impl std::fmt::Display for Json {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let mut s = String::new();
        self.write(&mut s);
        f.write_str(&s)
    }
}

fn write_str(s: &str, out: &mut String) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => {
                let _ = write!(out, "\\u{:04x}", c as u32);
            }
            c => out.push(c),
        }
    }
    out.push('"');
}

/// `[-]digits e exponent` without zeros at either end of the digits; never expands the exponent,
/// so `1e999999999` costs nothing.
fn canonical_number(n: &str) -> String {
    let (sign, rest) = n.strip_prefix('-').map_or(("", n), |r| ("-", r));
    let (mantissa, exp) = rest.split_once(['e', 'E']).unwrap_or((rest, "0"));
    let (whole, frac) = mantissa.split_once('.').unwrap_or((mantissa, ""));
    let digits = format!("{whole}{frac}");
    let kept = digits.trim_end_matches('0');
    let dropped = digits.len() - kept.len();
    let kept = kept.trim_start_matches('0');
    if kept.is_empty() {
        return "0".into();
    }
    if exp.len() > 40 {
        return n.into(); // no declared field takes it, so the call is refused whatever it is compared with
    }
    let exp: BigInt = exp.trim_start_matches('+').parse().unwrap_or_default();
    format!("{sign}{kept}e{}", exp + BigInt::from(dropped) - BigInt::from(frac.len()))
}

struct Parser<'a> {
    s: &'a str,
    b: &'a [u8],
    i: usize,
}

impl Parser<'_> {
    fn fault(&self, what: &str) -> String {
        format!("{what} at byte {}", self.i)
    }
    fn space(&mut self) {
        while matches!(self.b.get(self.i), Some(b' ' | b'\t' | b'\n' | b'\r')) {
            self.i += 1;
        }
    }
    fn eat(&mut self, c: u8) -> bool {
        let hit = self.b.get(self.i) == Some(&c);
        self.i += usize::from(hit);
        hit
    }
    fn word(&mut self, w: &str, v: Json) -> Result<Json, String> {
        if self.s[self.i..].starts_with(w) {
            self.i += w.len();
            Ok(v)
        } else {
            Err(self.fault("unknown word"))
        }
    }
    fn value(&mut self, depth: usize) -> Result<Json, String> {
        match self.b.get(self.i) {
            Some(b'n') => self.word("null", Json::Null),
            Some(b't') => self.word("true", Json::Bool(true)),
            Some(b'f') => self.word("false", Json::Bool(false)),
            Some(b'"') => self.string().map(Json::Str),
            Some(b'-' | b'0'..=b'9') => self.number(),
            Some(b'[' | b'{') if depth == MAX_DEPTH => Err(self.fault("too deep")),
            Some(b'[') => {
                self.i += 1;
                let mut a = Vec::new();
                self.space();
                if self.eat(b']') {
                    return Ok(Json::Arr(a));
                }
                loop {
                    self.space();
                    a.push(self.value(depth + 1)?);
                    self.space();
                    if self.eat(b']') {
                        return Ok(Json::Arr(a));
                    }
                    if !self.eat(b',') {
                        return Err(self.fault("expected , or ]"));
                    }
                }
            }
            Some(b'{') => {
                self.i += 1;
                let mut o: Vec<(String, Json)> = Vec::new();
                let mut seen = HashSet::new();
                self.space();
                if self.eat(b'}') {
                    return Ok(Json::Obj(o));
                }
                loop {
                    self.space();
                    if self.b.get(self.i) != Some(&b'"') {
                        return Err(self.fault("expected a key"));
                    }
                    let k = self.string()?;
                    if !seen.insert(k.clone()) {
                        return Err(self.fault("the same key twice"));
                    }
                    self.space();
                    if !self.eat(b':') {
                        return Err(self.fault("expected :"));
                    }
                    self.space();
                    let v = self.value(depth + 1)?;
                    o.push((k, v));
                    self.space();
                    if self.eat(b'}') {
                        return Ok(Json::Obj(o));
                    }
                    if !self.eat(b',') {
                        return Err(self.fault("expected , or }"));
                    }
                }
            }
            _ => Err(self.fault("expected a value")),
        }
    }
    fn digits(&mut self) -> usize {
        let from = self.i;
        while matches!(self.b.get(self.i), Some(b'0'..=b'9')) {
            self.i += 1;
        }
        self.i - from
    }
    fn number(&mut self) -> Result<Json, String> {
        let from = self.i;
        self.eat(b'-');
        if !self.eat(b'0') && self.digits() == 0 {
            return Err(self.fault("bad number"));
        }
        if self.eat(b'.') && self.digits() == 0 {
            return Err(self.fault("bad number"));
        }
        if self.eat(b'e') || self.eat(b'E') {
            if !self.eat(b'+') {
                self.eat(b'-');
            }
            if self.digits() == 0 {
                return Err(self.fault("bad number"));
            }
        }
        Ok(Json::Num(self.s[from..self.i].to_string()))
    }
    fn hex4(&mut self) -> Result<u32, String> {
        let h = self.b.get(self.i..self.i + 4).filter(|h| h.iter().all(u8::is_ascii_hexdigit));
        let h = h.ok_or_else(|| self.fault("bad escape"))?;
        let v = h.iter().fold(0, |v, d| v * 16 + (*d as char).to_digit(16).unwrap_or(0));
        self.i += 4;
        Ok(v)
    }
    fn string(&mut self) -> Result<String, String> {
        self.i += 1;
        let mut out = String::new();
        loop {
            let from = self.i;
            while matches!(self.b.get(self.i), Some(c) if *c >= 0x20 && *c != b'"' && *c != b'\\') {
                self.i += 1;
            }
            out.push_str(&self.s[from..self.i]);
            match self.b.get(self.i) {
                Some(b'"') => {
                    self.i += 1;
                    return Ok(out);
                }
                Some(b'\\') => {
                    self.i += 1;
                    let c = *self.b.get(self.i).ok_or_else(|| self.fault("bad escape"))?;
                    self.i += 1;
                    out.push(match c {
                        b'"' | b'\\' | b'/' => c as char,
                        b'b' => '\u{8}',
                        b'f' => '\u{c}',
                        b'n' => '\n',
                        b'r' => '\r',
                        b't' => '\t',
                        b'u' => {
                            let hi = self.hex4()?;
                            let code = if (0xD800..0xDC00).contains(&hi) {
                                if !(self.eat(b'\\') && self.eat(b'u')) {
                                    return Err(self.fault("surrogate without its pair"));
                                }
                                let lo = self.hex4()?;
                                if !(0xDC00..0xE000).contains(&lo) {
                                    return Err(self.fault("surrogate without its pair"));
                                }
                                0x10000 + ((hi - 0xD800) << 10) + (lo - 0xDC00)
                            } else {
                                hi
                            };
                            match char::from_u32(code) {
                                Some('\0') | None => return Err(self.fault("forbidden character")),
                                Some(c) => c,
                            }
                        }
                        _ => return Err(self.fault("bad escape")),
                    });
                }
                _ => return Err(self.fault("bad string")),
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(s: &str) -> Json {
        Json::parse(s.as_bytes()).unwrap()
    }
    fn bad(s: &[u8]) {
        assert!(Json::parse(s).is_err(), "{:?}", String::from_utf8_lossy(s));
    }

    #[test]
    fn refuses_what_the_norm_refuses() {
        for s in ["", " ", "{", "[1,]", "{\"a\":1,}", "01", "1.", ".5", "+1", "'a'", "nul", "1 2", "{\"a\":1,\"\\u0061\":2}", "\"\\u0000\"",
            "\"\\ud800\"", "\"\\ud800\\u0041\"", "\"\\udc00\"", "\"a\nb\"", "\u{feff}{}", "NaN", "{\"a\" 1}", "[\"\\x\"]"] {
            bad(s.as_bytes());
        }
        bad(b"\"\xff\"");
        bad(b"\"\x00\"");
        assert!(Json::parse("[".repeat(32).as_bytes()).is_err());
        let deep = |n: usize| "[".repeat(n) + &"]".repeat(n);
        ok(&deep(32));
        bad(deep(33).as_bytes());
        bad("[".repeat(900_000).as_bytes());
    }

    #[test]
    fn keeps_digits_and_writes_back() {
        let s = r#"{"b":[1.50,-0,1e5,true,null],"a":"x\"\\\nñ\u001f"}"#;
        assert_eq!(ok(s).to_string(), s);
        assert_eq!(ok("\"\\ud83d\\ude00\""), Json::Str("\u{1F600}".into()));
    }

    #[test]
    fn equality_by_value() {
        assert_eq!(ok("{\"a\":1.0,\"b\":[100,0]}").canonical(), ok("{\"b\":[1e2,-0.0],\"a\":1}").canonical());
        assert_ne!(ok("[1,2]").canonical(), ok("[2,1]").canonical());
        assert_ne!(ok("1e999999999999999999999").canonical(), ok("1e999999999999999999998").canonical());
        assert_eq!(ok("0.10").canonical(), ok("1e-1").canonical());
        assert_ne!(ok("\"1\"").canonical(), ok("1").canonical());
    }
}
