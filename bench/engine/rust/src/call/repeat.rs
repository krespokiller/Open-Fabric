//! Repeat keys (§9.5): the same call sent again gets the first answer.

use super::answer::Out;
use super::{Call, Reply};
use crate::db::{P, Res, Stop, refuse};
use crate::json::Json;
use crate::run::Run;
use crate::value::{T, Val};

/// Where the answer of this call will be kept.
pub struct Slot {
    caller: String,
    scope: String,
    key: String,
    print: [u8; 32],
}

pub enum Known {
    /// The call goes on; its answer is kept if there is a slot.
    New(Option<Slot>),
    Answer(Reply),
}

impl Run<'_> {
    pub fn repeated(&self, action: usize, call: &Call, body: &Json) -> Res<Known> {
        let a = &self.m.actions[action];
        let Some((entry, rules)) = a.repeat.map(|i| (i, &self.m.repeat_keys[i])) else { return Ok(Known::New(None)) };
        let sent = call.header(&rules.header);
        let value = match sent.as_slice() {
            [] => &[][..],
            [one] => one.trim_ascii(),
            _ => return refuse("bad_repeat_key"),
        };
        if value.is_empty() {
            return if rules.required { refuse("repeat_key_missing") } else { Ok(Known::New(None)) };
        }
        let key = std::str::from_utf8(value).ok().filter(|k| k.len() <= 200 && k.bytes().all(|b| (b' '..=b'~').contains(&b)));
        let Some(key) = key else { return refuse("bad_repeat_key") };

        let path = call.path.iter().map(|(k, v)| Json::Arr(vec![Json::Str(k.clone()), Json::Str(v.clone())])).collect();
        let same = Json::Arr(vec![Json::Str(a.name.clone()), Json::Arr(path), body.clone()]);
        let slot = Slot {
            caller: self.caller.word(),
            scope: if rules.all { format!("entry {entry}") } else { format!("action {}", a.name) },
            key: key.to_string(),
            print: crate::secret::digest(same.canonical().as_bytes()),
        };
        let row = self.db.first(
            "SELECT print, stored, status, answer FROM engine.repeat_keys WHERE caller = $1::text AND scope = $2::text AND key = $3::text",
            &[P::Text(slot.caller.clone()), P::Text(slot.scope.clone()), P::Text(slot.key.clone())],
        )?;
        let Some(row) = row else { return Ok(Known::New(Some(slot))) };
        if let (Some(keep), Val::Time(stored)) = (rules.keep, row.value(1, &T::Time)?) {
            if self.m.zone.add(stored, keep) <= self.now {
                return Ok(Known::New(Some(slot)));
            }
        }
        if row.bytes(0)?.as_deref() != Some(&slot.print) && !rules.first_answer {
            return refuse("repeat_differs");
        }
        let kept = Json::parse(row.text(3)?.unwrap_or_default().as_bytes()).map_err(Stop::Fault)?;
        let status = u16::try_from(row.id(2)?).unwrap_or(200);
        Ok(Known::Answer(Reply { status, body: self.masked(&Out::from_json(&kept)?)? }))
    }

    pub fn keep_answer(&self, slot: Slot, status: u16, out: &Out) -> Res<()> {
        let sql = "INSERT INTO engine.repeat_keys (caller, scope, key, print, stored, status, answer) VALUES ($1::text, $2::text, $3::text, $4::bytea, $5::timestamptz, $6::bigint, $7::text) \
            ON CONFLICT (caller, scope, key) DO UPDATE SET print = excluded.print, stored = excluded.stored, status = excluded.status, answer = excluded.answer";
        let params = [
            P::Text(slot.caller), P::Text(slot.scope), P::Text(slot.key), P::Bytes(slot.print.to_vec()), P::Time(self.now), P::Int(i64::from(status)),
            P::Text(out.to_json().to_string()),
        ];
        self.db.exec(sql, &params)?;
        Ok(())
    }
}
