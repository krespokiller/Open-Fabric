//! Reasons of a refusal and the answer that each one gives (§7).

use crate::json::Json;
use std::collections::HashMap;

/// Every reason of the table of §7 with its status.
pub const REASONS: &[(&str, u16)] = &[
    ("test_clock_off", 400),
    ("bad_clock", 400),
    ("too_large", 413),
    ("bad_request", 400),
    ("no_route", 404),
    ("no_method", 405),
    ("no_key", 401),
    ("bad_key", 401),
    ("forbidden_role", 403),
    ("bad_json", 400),
    ("repeat_key_missing", 400),
    ("bad_repeat_key", 400),
    ("repeat_differs", 409),
    ("bad_input", 400),
    ("not_found", 404),
    ("unknown_ref", 404),
    ("out_of_order", 409),
    ("bad_state", 409),
    ("move_forbidden", 403),
    ("too_many_times", 409),
    ("outside_window", 409),
    ("code_locked", 409),
    ("wrong_code", 409),
    ("rate_missing", 409),
    ("overflow", 409),
    ("too_many", 409),
    ("invalid", 400),
    ("forbidden", 403),
    ("conflict", 409),
    ("bad_record", 409),
    ("rate_overlap", 409),
    ("bad_stretch", 409),
    ("no_room", 409),
    ("no_unit", 409),
    ("unit_taken", 409),
    ("out_of_stock", 409),
    ("below_floor", 409),
    ("overpaid", 409),
    ("bad_amount", 409),
    ("no_value", 409),
    ("period_exists", 409),
    ("closed_day", 409),
    ("final_state", 409),
    ("duplicate", 409),
    ("over_limit", 409),
    ("already_waiting", 409),
    ("busy", 503),
    ("internal", 500),
];

/// What an entry of the sheet says about its own refusal: the keys `error`, `status`, `code`, `message`.
#[derive(Clone, Debug, Default)]
pub struct ErrSpec {
    pub word: Option<String>,
    pub status: Option<u16>,
    pub code: Option<String>,
    pub message: Option<String>,
}

pub type Errors = HashMap<String, ErrSpec>;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Refusal {
    pub reason: &'static str,
    /// From the entry that refuses, already set apart from `errors`.
    pub status: Option<u16>,
    pub word_status: Option<u16>,
    pub code: Option<String>,
    pub message: Option<String>,
}

pub fn status_of(reason: &str) -> Option<(&'static str, u16)> {
    REASONS.iter().find(|r| r.0 == reason).copied()
}

impl Refusal {
    pub fn plain(reason: &'static str) -> Refusal {
        Refusal { reason, status: None, word_status: None, code: None, message: None }
    }
    pub fn of(reason: &'static str, spec: &ErrSpec) -> Refusal {
        Refusal {
            reason,
            status: spec.status,
            word_status: spec.word.as_deref().and_then(status_of).map(|r| r.1),
            code: spec.code.clone(),
            message: spec.message.clone(),
        }
    }

    /// Status and body: the entry first, then `errors` of the action or view, then those of the sheet.
    pub fn answer(&self, sheet: &Errors, own: Option<&Errors>, body: &Json) -> (u16, Json) {
        let own = own.and_then(|e| e.get(self.reason));
        let sheet = sheet.get(self.reason);
        let default = status_of(self.reason).map_or(500, |r| r.1);
        let status = if default >= 500 {
            default
        } else {
            self.status.or(self.word_status).or(own.and_then(|e| e.status)).or(sheet.and_then(|e| e.status)).unwrap_or(default)
        };
        let code = self.code.as_ref().or(own.and_then(|e| e.code.as_ref())).or(sheet.and_then(|e| e.code.as_ref()));
        let code = code.map_or(self.reason, String::as_str);
        let message = self.message.as_ref().or(own.and_then(|e| e.message.as_ref())).or(sheet.and_then(|e| e.message.as_ref()));
        let message = message.map_or(code, String::as_str);
        (status, fill(body, status, code, message))
    }
}

pub fn default_body() -> Json {
    Json::Obj(vec![("error".into(), Json::Str("$code".into())), ("message".into(), Json::Str("$message".into()))])
}

fn fill(body: &Json, status: u16, code: &str, message: &str) -> Json {
    match body {
        Json::Str(s) if s == "$code" => Json::Str(code.into()),
        Json::Str(s) if s == "$message" => Json::Str(message.into()),
        Json::Str(s) if s == "$status" => Json::Num(status.to_string()),
        Json::Arr(a) => Json::Arr(a.iter().map(|x| fill(x, status, code, message)).collect()),
        Json::Obj(o) => Json::Obj(o.iter().map(|(k, x)| (k.clone(), fill(x, status, code, message))).collect()),
        other => other.clone(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_first_that_gives_a_key_wins() {
        let body = Json::parse(br#"{"e":["$code",{"m":"$message"},"$status","x$code"]}"#).unwrap();
        let sheet = Errors::from([("conflict".into(), ErrSpec { status: Some(410), message: Some("sheet".into()), ..ErrSpec::default() })]);
        let own = Errors::from([("conflict".into(), ErrSpec { code: Some("own".into()), ..ErrSpec::default() })]);
        let r = Refusal::plain("conflict");
        assert_eq!(r.answer(&sheet, Some(&own), &body).1.to_string(), r#"{"e":["own",{"m":"sheet"},410,"x$code"]}"#);
        // The word `error` of an entry stands between the entry and `errors`.
        let spec = ErrSpec { word: Some("not_found".into()), code: Some("C".into()), ..ErrSpec::default() };
        assert_eq!(Refusal::of("outside_window", &spec).answer(&Errors::new(), None, &default_body()).1.to_string(), r#"{"error":"C","message":"C"}"#);
        assert_eq!(Refusal::of("outside_window", &spec).answer(&Errors::new(), None, &body).0, 404);
        let busy = Errors::from([("busy".into(), ErrSpec { status: Some(429), code: Some("later".into()), ..ErrSpec::default() })]);
        assert_eq!(Refusal::plain("busy").answer(&busy, None, &default_body()).0, 503);
    }
}
