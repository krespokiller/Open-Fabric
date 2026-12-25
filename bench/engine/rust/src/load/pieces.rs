//! What stands inside expressions: Calendars, Calculations, Rate tables and Tallies; and sorting, triggers and
//! states, which many mechanisms share.

use super::{Loader, Node, spec_of};
use crate::expr::check::{Scope, fits};
use crate::expr::ir::{Calc, Ex, Fold, Rate, RateKey, RateRecords, RateRow, RateRows, RecordKey, SortKey, Src, Step, Tally};
use crate::expr::parse::{Ast, ParseFault, parse, parse_calendar};
use crate::json::Json;
use crate::model::{CREATED, Calendar, Exceptions, ID, States, Trigger};
use crate::num::{self, Round};
use crate::schema::child;
use crate::sql;
use crate::time::{self, Unit};
use crate::value::{T, TyId, Val};
use num_bigint::BigInt;
use std::cmp::Ordering;
use std::sync::Arc;

const DAYS: [&str; 7] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/// Numbers from Monday, 0, of a weekday or a range of weekdays.
pub fn weekdays(range: &str) -> Vec<usize> {
    let day = |s: &str| DAYS.iter().position(|d| *d == s).unwrap_or(0);
    let (a, b) = range.split_once('-').unwrap_or((range, range));
    let (a, b) = (day(a), day(b));
    let last = if b < a { b + 7 } else { b };
    (a..=last).map(|d| d % 7).collect()
}

/// Dates that the schema only knows as strings.
pub fn illegal_dates(sheet: &Json) -> Vec<super::Fault> {
    let mut faults = Vec::new();
    for (name, rate) in sheet.map_of("rates") {
        for (i, row) in rate.list_of("rows").iter().enumerate() {
            if row.str_of("valid_from").is_some_and(|d| time::parse_day(d).is_none()) {
                let at = child("/rates", name) + &format!("/rows/{i}/valid_from");
                faults.push(super::Fault { code: "sheet_shape", at, why: "not a day".into() });
            }
        }
    }
    faults
}

impl Loader {
    pub(super) fn build_calendars(&mut self) {
        for (name, c) in self.map("calendars") {
            let calendar = self.calendar(&name, &c);
            self.calendars.push(calendar);
        }
    }

    fn calendar(&self, name: &str, c: &Json) -> Option<Calendar> {
        let at = child("/calendars", name);
        let mut week: [Vec<(i64, i64)>; 7] = Default::default();
        let mut fine = true;
        for (range, hours) in c.map_of("week") {
            for h in hours.items().iter().filter_map(Json::as_str) {
                let (open, close) = h.split_once('-').unwrap_or((h, h));
                let (open, close) = (time::parse_clock(open)?, time::parse_clock(close)?);
                if open == close {
                    self.fault("bad_type", &child(&format!("{at}/week"), range), "opening and closing are equal");
                    fine = false;
                }
                for d in weekdays(range) {
                    week[d].push((open, if close < open { close + 1440 } else { close }));
                }
            }
        }
        let per = match c.str_of("per") {
            Some(ty) => Some(self.type_named(ty, &format!("{at}/per"))?),
            None => None,
        };
        let exceptions = match c.get("exceptions") {
            Some(e) => {
                let at = format!("{at}/exceptions");
                let ty = self.type_named(e.text_of("type"), &format!("{at}/type"))?;
                let field = |key: &str, t: &T, required: bool| {
                    let at = format!("{at}/{key}");
                    let f = self.field_named(ty, e.text_of(key), &at)?;
                    let field = &self.types[ty].fields[f];
                    if field.t.as_ref().is_some_and(|x| x != t) || required && !field.required && !field.is_live() {
                        return self.no("bad_type", &at, format!("this field is {}{}", if required { "required and " } else { "" }, self.show(t)));
                    }
                    Some(f)
                };
                let (day, open, close) = (field("day", &T::Day, true), field("open", &T::Time, false), field("close", &T::Time, false));
                let of = match (e.get("of"), per) {
                    (Some(_), Some(per)) => Some(field("of", &T::Ref(per), true)?),
                    (Some(_), None) | (None, Some(_)) => return self.no("bad_pair", &at, "of and per go together"),
                    (None, None) => None,
                };
                Some(Exceptions { ty, day: day?, open: open?, close: close?, of })
            }
            None if per.is_some() => return self.no("bad_pair", &at, "per goes with exceptions and of"),
            None => None,
        };
        fine.then_some(Calendar { per, week, exceptions })
    }

    /// Calculations, Rate tables and Tallies that nothing uses get at least a look at their grammar (§5.2).
    pub(super) fn grammar_of_all(&self) {
        let look = |src: &str, at: &str| -> Option<Ast> {
            match parse(src) {
                Ok(ast) => Some(ast),
                Err(ParseFault::Expression(why)) => self.no("bad_expression", at, why),
                Err(ParseFault::Complex(why)) => self.no("too_complex", at, why),
            }
        };
        for (i, c) in self.list("calcs").iter().enumerate() {
            let at = format!("/calcs/{i}/steps");
            let steps = c.list_of("steps");
            for (j, step) in steps.iter().enumerate() {
                let at = format!("{at}/{j}");
                let (kind, body) = step_of(step);
                if kind == "start" && j > 0 {
                    self.fault("bad_pair", &at, "start is only the first step");
                }
                if j + 1 == steps.len() && (kind != "round" || step.get("when").is_some()) {
                    self.fault("bad_pair", &at, "the last step is a round without when");
                }
                let mut all: Vec<(String, &str)> = step.str_of("when").map(|w| (format!("{at}/when"), w)).into_iter().collect();
                match (kind, body) {
                    ("start" | "add" | "percent" | "at_least" | "at_most", Json::Str(src)) => all.push((format!("{at}/{kind}"), src)),
                    (_, Json::Obj(o)) => {
                        for (k, v) in o.iter().filter(|(k, _)| !["unit", "round", "items"].contains(&k.as_str()) && !(kind == "each_day" && k == "rate")) {
                            let at = format!("{at}/{kind}/{k}");
                            all.extend(v.as_str().map(|s| (at.clone(), s)));
                            all.extend(v.items().iter().enumerate().filter_map(|(n, x)| x.as_str().map(|s| (format!("{at}/{n}"), s))));
                        }
                    }
                    _ => {}
                }
                for (at, src) in all {
                    let Some(ast) = look(src, &at) else { continue };
                    ast.walk(&mut |x| {
                        let Ast::Path(p) = x else { return };
                        if p[0] == "calc" && p.len() == 2 && self.index_in("calcs", &p[1]).is_some_and(|other| other >= i) {
                            self.fault("cycle", &at, format!("{} does not come before this Calculation", p[1]));
                        }
                    });
                }
            }
        }
        for (name, r) in self.map("rates") {
            for (i, k) in r.list_of("keys").iter().enumerate() {
                look(k.text_of("read"), &format!("{}/keys/{i}/read", child("/rates", &name)));
            }
        }
        for (i, t) in self.list("tallies").iter().enumerate() {
            t.str_of("where").and_then(|w| look(w, &format!("/tallies/{i}/where")));
            self.tally_form(i);
        }
    }

    // ---- Calculations (§9.17).

    pub fn calc(&self, name: &str, s: &Scope, at: &str) -> Option<Arc<Calc>> {
        let Some(i) = self.index_in("calcs", name) else { return self.no("bad_name", at, format!("there is no Calculation {name}")) };
        if self.calc_stack.borrow().last().is_some_and(|inner| i >= *inner) {
            return None; // told by `grammar_of_all`
        }
        self.uses(Node::Calc(i));
        let key = (i, s.clone());
        let known = self.calc_memo.borrow().get(&key).cloned();
        let (calc, needs) = known.unwrap_or_else(|| {
            self.calc_stack.borrow_mut().push(i);
            let (calc, needs) = self.uses_of(|| self.check_calc(i, s).map(Arc::new));
            self.calc_stack.borrow_mut().pop();
            self.calc_memo.borrow_mut().insert(key, (calc.clone(), needs.clone()));
            (calc, needs)
        });
        needs.into_iter().for_each(|n| self.uses(n));
        calc
    }

    fn check_calc(&self, i: usize, s: &Scope) -> Option<Calc> {
        let calc = &self.sheet.list_of("calcs")[i];
        let steps: Vec<Option<(Option<Ex>, Step)>> = calc.list_of("steps").iter().enumerate().map(|(j, step)| {
            let at = format!("/calcs/{i}/steps/{j}");
            let when = self.optional_fitting(step, "when", s, &T::Bool, &at);
            let step = self.check_step(step, s, &at);
            Some((when?, step?))
        }).collect();
        Some(Calc { steps: steps.into_iter().collect::<Option<_>>()? })
    }

    fn check_step(&self, step: &Json, s: &Scope, at: &str) -> Option<Step> {
        let (kind, body) = step_of(step);
        let at = format!("{at}/{kind}");
        let number = |src: &str, s: &Scope, at: &str| self.checker(s, at).number(src).map(|n| n.0);
        let simple = |f: fn(Ex) -> Step| number(body.as_str().unwrap_or(""), s, &at).map(f);
        match kind {
            "start" => simple(Step::Start),
            "add" => simple(Step::Add),
            "percent" => simple(Step::Percent),
            "at_least" => simple(Step::AtLeast),
            "at_most" => simple(Step::AtMost),
            "times" => {
                let (a, b) = body.as_str()?.split_once('/')?;
                Some(Step::Times(num::parse_number(a)? / num::parse_number(b)?))
            }
            "round" => {
                let how = match body.as_str()? {
                    "half_up" => Round::HalfUp,
                    "half_even" => Round::HalfEven,
                    "up" => Round::Up,
                    _ => Round::Down,
                };
                let to = step.get("to").and_then(|t| if let Json::Num(n) = t { num::parse_number(n) } else { None }).map_or(BigInt::from(1), |n| n.to_integer());
                Some(Step::Round(how, to))
            }
            "lines" => {
                let (items, item_ty) = self.items_path(body.text_of("items"), s, &format!("{at}/items"))?;
                let inner = Scope { item: Some(item_ty.0), ..s.clone() };
                let quantity = number(body.text_of("quantity"), &inner, &format!("{at}/quantity"));
                let prices: Vec<Option<Ex>> =
                    body.list_of("unit_price").iter().enumerate().map(|(n, p)| number(p.as_str().unwrap_or(""), &inner, &format!("{at}/unit_price/{n}"))).collect();
                Some(Step::Lines { items, of: (!item_ty.1).then_some(item_ty.0), quantity: quantity?, prices: prices.into_iter().collect::<Option<_>>()? })
            }
            "time" => {
                let unit = Unit::from_word(body.text_of("unit"))?;
                let up = body.text_of("round") == "up";
                let rate = number(body.text_of("rate"), s, &format!("{at}/rate"));
                if body.get("length").is_some() {
                    let length = self.fitting(body, "length", s, &T::Int, &at);
                    let per = match unit {
                        Unit::Minute => 1,
                        Unit::Hour => 60,
                        _ => return self.no("bad_type", &format!("{at}/unit"), "a length is counted in minutes or hours"),
                    };
                    return Some(Step::Length { length: length?, per, up, rate: rate? });
                }
                let from = self.checker(s, &format!("{at}/from")).any(body.text_of("from"));
                let to = self.checker(s, &format!("{at}/to")).any(body.text_of("to"));
                let ((from, tf), (to, tt)) = (from?, to?);
                self.checker(s, &at).elapsed(&tf, &tt, unit)?;
                Some(Step::Time { from, to, unit, up, rate: rate? })
            }
            _ => {
                let (from, to) = (self.fitting(body, "from", s, &T::Day, &at), self.fitting(body, "to", s, &T::Day, &at));
                let inner = Scope { period: true, each_day: true, ..s.clone() };
                let at = format!("{at}/rate");
                let rate = self.rate(body.text_of("rate"), &inner, &at)?;
                if !matches!(rate.gives, T::Int | T::Dec) {
                    return self.no("bad_type", &at, "each day needs a number");
                }
                Some(Step::EachDay { from: from?, to: to?, rate })
            }
        }
    }

    /// A path to a list, or to one reference: the items, and if they are a list.
    pub(super) fn items_path(&self, src: &str, s: &Scope, at: &str) -> Option<(Ex, (TyId, bool))> {
        match self.checker(s, at).any(src)? {
            (ex, T::List(ty)) => Some((ex, (ty, true))),
            (ex, T::Ref(ty)) => Some((ex, (ty, false))),
            (_, t) => self.no("bad_type", at, format!("{} is not a list and not a reference", self.show(&t))),
        }
    }

    // ---- Rate tables (§9.18).

    pub(super) fn build_rate_records(&mut self) {
        for (name, r) in self.map("rates") {
            let at = child("/rates", &name);
            let gives = gives_of(&r);
            let bands: Vec<bool> = r.list_of("keys").iter().map(|k| k.str_of("match") == Some("band")).collect();
            let graduated = r.str_of("mode") == Some("graduated");
            if graduated && (bands.iter().filter(|b| **b).count() != 1 || !matches!(gives, T::Int | T::Dec)) {
                self.fault("bad_pair", &at, "graduated has exactly one band and gives a number");
            }
            if let Some(v) = r.get("missing").and_then(|m| m.get("value")) {
                if *v != Json::Null && gives.read(v).is_none() {
                    self.fault("bad_type", &format!("{at}/missing/value"), format!("not {}", self.show(&gives)));
                }
            }
            for (i, row) in r.list_of("rows").iter().enumerate() {
                let at = format!("{at}/rows/{i}");
                if gives.read(row.get("value").unwrap_or(&Json::Null)).is_none() {
                    self.fault("bad_type", &format!("{at}/value"), format!("not {}", self.show(&gives)));
                }
                let keys = row.list_of("keys");
                if keys.len() != bands.len() {
                    self.fault("bad_pair", &format!("{at}/keys"), "one element for each key of the table");
                } else if keys.iter().zip(&bands).any(|(k, band)| *band && !is_band(k)) {
                    self.fault("bad_type", &format!("{at}/keys"), "a band is {from, to}");
                }
            }
            let records = match r.get("rows") {
                Some(rows @ Json::Obj(_)) => self.read_rate_records(rows, &bands, &gives, &format!("{at}/rows")).map(Arc::new),
                _ => None,
            };
            self.rate_records.push(records);
        }
    }

    fn read_rate_records(&self, rows: &Json, bands: &[bool], gives: &T, at: &str) -> Option<RateRecords> {
        let ty = self.type_named(rows.text_of("type"), &format!("{at}/type"))?;
        let field = |name: &str, needed: bool, at: &str| {
            let f = self.field_named(ty, name, at)?;
            let field = &self.types[ty].fields[f];
            if field.is_live() {
                return self.no("bad_pair", at, format!("{name} is a live field"));
            }
            if needed && !field.required {
                return self.no("bad_type", at, format!("{name} is not required"));
            }
            Some(f)
        };
        let keys = rows.list_of("keys");
        if keys.len() != bands.len() {
            return self.no("bad_pair", &format!("{at}/keys"), "one element for each key of the table");
        }
        let keys: Vec<Option<RecordKey>> = keys.iter().zip(bands).enumerate().map(|(i, (k, band))| {
            let at = format!("{at}/keys/{i}");
            match (k, band) {
                (Json::Str(name), false) => field(name, true, &at).map(RecordKey::Exact),
                (Json::Obj(_), true) => {
                    let (from, to) = (field(k.text_of("from"), true, &at), field(k.text_of("to"), false, &at));
                    Some(RecordKey::Band(from?, to?))
                }
                _ => self.no("bad_type", &at, "a name for an exact key, {from, to} for a band"),
            }
        }).collect();
        let value = field(rows.text_of("value"), true, &format!("{at}/value"));
        let valid_from = match rows.str_of("valid_from") {
            Some(name) => Some(field(name, false, &format!("{at}/valid_from"))?),
            None => None,
        };
        let value = value?;
        if self.types[ty].fields[value].t.as_ref().is_some_and(|t| !fits(t, gives)) {
            return self.no("bad_type", &format!("{at}/value"), format!("not {}", self.show(gives)));
        }
        if valid_from.is_some_and(|v| self.types[ty].fields[v].t.as_ref().is_some_and(|t| *t != T::Day)) {
            return self.no("bad_type", &format!("{at}/valid_from"), "not a day");
        }
        Some(RateRecords { ty, keys: keys.into_iter().collect::<Option<_>>()?, value, valid_from })
    }

    pub fn rate(&self, name: &str, s: &Scope, at: &str) -> Option<Arc<Rate>> {
        let Some(i) = self.sheet.map_of("rates").iter().position(|(n, _)| n == name) else {
            return self.no("bad_name", at, format!("there is no Rate table {name}"));
        };
        self.uses(Node::Rate(i));
        let key = (i, s.clone());
        let known = self.rate_memo.borrow().get(&key).cloned();
        let (rate, needs) = known.unwrap_or_else(|| {
            let (rate, needs) = self.uses_of(|| self.check_rate(i, s).map(Arc::new));
            self.rate_memo.borrow_mut().insert(key, (rate.clone(), needs.clone()));
            (rate, needs)
        });
        needs.into_iter().for_each(|n| self.uses(n));
        rate
    }

    fn check_rate(&self, i: usize, s: &Scope) -> Option<Rate> {
        let (name, r) = &self.sheet.map_of("rates")[i];
        let at = child("/rates", name);
        let gives = gives_of(r);
        let graduated = r.str_of("mode") == Some("graduated");
        let keys: Vec<Option<(Ex, T, bool)>> = r.list_of("keys").iter().enumerate().map(|(j, k)| {
            let at = format!("{at}/keys/{j}/read");
            let (ex, t) = self.checker(s, &at).any(k.text_of("read"))?;
            let band = k.str_of("match") == Some("band");
            let fine = if band { matches!(t, T::Int | T::Dec | T::Day | T::Time | T::Null) } else { !matches!(t, T::Choices(_) | T::List(_)) };
            if !fine {
                return self.no("bad_type", &at, format!("{} cannot be this key", self.show(&t)));
            }
            Some((ex, if matches!(t, T::Words(_)) { T::Text } else { t }, band))
        }).collect();
        let keys: Vec<(Ex, T, bool)> = keys.into_iter().collect::<Option<_>>()?;
        if graduated {
            for (j, (_, t, band)) in keys.iter().enumerate() {
                let at = format!("{at}/keys/{j}/read");
                match t {
                    T::Day | T::Time if *band => return self.no("bad_pair", &at, "graduated is over a number"),
                    T::Dec if *band && gives != T::Dec => return self.no("bad_type", &at, "with a decimal key the table gives a decimal"),
                    _ => {}
                }
            }
        }
        let rows = match r.get("rows") {
            Some(Json::Arr(rows)) => RateRows::List(self.rate_rows(rows, &keys, &gives, &format!("{at}/rows"))?),
            _ => {
                let records = self.rate_records[i].clone()?;
                for (j, (k, (_, t, _))) in records.keys.iter().zip(&keys).enumerate() {
                    let fields = match k {
                        RecordKey::Exact(f) => vec![*f],
                        RecordKey::Band(a, b) => vec![*a, *b],
                    };
                    for f in fields {
                        let ft = self.types[records.ty].fields[f].t.as_ref()?;
                        let same = match (ft, t) {
                            (T::Choices(_) | T::List(_), _) => false,
                            (T::Choice(_), T::Choice(_)) => true,
                            _ => crate::expr::check::join(ft, t).is_some(),
                        };
                        if !same {
                            return self.no("bad_type", &format!("{at}/rows/keys/{j}"), format!("{} is not {}", self.show(ft), self.show(t)));
                        }
                    }
                }
                RateRows::Records(records)
            }
        };
        let missing = r.get("missing").and_then(|m| m.get("value")).map(|v| gives.read(v).unwrap_or(Val::Null));
        let reads = keys.into_iter().map(|k| k.0).collect();
        Some(Rate { gives, reads, rows, graduated, missing, spec: Arc::new(spec_of(r)), by_period: s.each_day })
    }

    /// The rows of a list, read by the types of the keys, and no two of them overlapping.
    fn rate_rows(&self, rows: &[Json], keys: &[(Ex, T, bool)], gives: &T, at: &str) -> Option<Vec<RateRow>> {
        if rows.iter().any(|r| r.list_of("keys").len() != keys.len()) {
            return None; // reported with the table itself
        }
        let mut all: Vec<RateRow> = Vec::new();
        for (i, row) in rows.iter().enumerate() {
            let at = format!("{at}/{i}");
            let mut read = Vec::new();
            for (k, (_, t, band)) in row.list_of("keys").iter().zip(keys) {
                // A literal beside a number is a number, whole or not.
                let t = if *t == T::Int && *band { &T::Dec } else { t };
                let lit = |j: Option<&Json>| match j {
                    None | Some(Json::Null) => Some(Val::Null),
                    Some(j) => t.read(j),
                };
                let key = if *band {
                    match (lit(k.get("from")), lit(k.get("to"))) {
                        (Some(from), Some(to)) if !from.is_null() => Some(RateKey::Band(from, to)),
                        _ => None,
                    }
                } else {
                    t.read(k).map(RateKey::Exact)
                };
                match key {
                    Some(key) => read.push(key),
                    None => return self.no("bad_type", &format!("{at}/keys"), format!("{k} is not {}", self.show(t))),
                }
            }
            let row = RateRow { keys: read, value: gives.read(row.get("value")?)?, valid_from: row.str_of("valid_from").and_then(time::parse_day) };
            if all.iter().any(|other| other.valid_from == row.valid_from && other.keys.iter().zip(&row.keys).all(|(a, b)| keys_touch(a, b))) {
                return self.no("bad_pair", &at, "this row overlaps another one");
            }
            all.push(row);
        }
        Some(all)
    }

    // ---- Tallies (§9.11).

    /// What does not depend on the place that uses the Tally: the type, the function, its field and its order.
    fn tally_form(&self, i: usize) -> Option<(TyId, Fold, Option<usize>, Vec<SortKey>, T)> {
        let t = &self.sheet.list_of("tallies")[i];
        let at = format!("/tallies/{i}");
        let over = self.type_named(t.text_of("over"), &format!("{at}/over"))?;
        let (result, needs) = self.uses_of(|| {
            let (fold, field, t_result) = self.fold(t, over, &at)?;
            let order = match t.strings_of("order") {
                Some(keys) => self.sort_keys(&keys, over, &format!("{at}/order"))?,
                None => vec![SortKey { ex: Ex::Get(Src::Row, ID), t: T::Ref(over), desc: false }],
            };
            Some((over, fold, field, order, t_result))
        });
        self.tally_needs.borrow_mut().push((needs, at));
        result
    }

    /// `fn` and `field` of a Tally or of a `total` of a View, and the type of the result.
    pub(super) fn fold(&self, t: &Json, over: TyId, at: &str) -> Option<(Fold, Option<usize>, T)> {
        let fold = match t.text_of("fn") {
            "count" => Fold::Count,
            "count_distinct" => Fold::CountDistinct,
            "sum" => Fold::Sum,
            "min" => Fold::Min,
            "max" => Fold::Max,
            "first" => Fold::First,
            _ => Fold::Last,
        };
        let needs_field = matches!(fold, Fold::CountDistinct | Fold::Sum | Fold::Min | Fold::Max);
        let at = format!("{at}/field");
        if needs_field != t.get("field").is_some() {
            return self.no("bad_pair", &at, format!("{} {} a field", t.text_of("fn"), if needs_field { "needs" } else { "does not take" }));
        }
        if !needs_field {
            return Some((fold, None, if fold == Fold::Count { T::Int } else { T::Ref(over) }));
        }
        let f = self.field_named(over, t.text_of("field"), &at)?;
        if self.types[over].fields[f].code.is_some() {
            return self.no("bad_name", &at, "no rule can read a Secret code");
        }
        if self.types[over].fields[f].is_live() {
            self.uses(Node::Live(over, f));
        }
        let ft = self.types[over].fields[f].t.clone()?;
        let fine = match fold {
            Fold::Sum => matches!(ft, T::Int | T::Dec),
            Fold::Min | Fold::Max => matches!(ft, T::Int | T::Dec | T::Day | T::Time | T::Month),
            _ => !matches!(ft, T::List(_)),
        };
        if !fine {
            return self.no("bad_type", &at, format!("no {} of {}", t.text_of("fn"), self.show(&ft)));
        }
        Some((fold, Some(f), if fold == Fold::CountDistinct { T::Int } else { ft }))
    }

    pub fn tally(&self, name: &str, s: &Scope, at: &str) -> Option<Arc<Tally>> {
        let Some(i) = self.index_in("tallies", name) else { return self.no("bad_name", at, format!("there is no Tally {name}")) };
        self.uses(Node::Tally(i));
        let key = (i, s.clone());
        let known = self.tally_memo.borrow().get(&key).cloned();
        let (tally, needs) = known.unwrap_or_else(|| {
            let (tally, needs) = self.uses_of(|| self.check_tally(i, s).map(Arc::new));
            self.tally_needs.borrow_mut().push((needs.clone(), format!("/tallies/{i}/where")));
            self.tally_memo.borrow_mut().insert(key, (tally.clone(), needs.clone()));
            (tally, needs)
        });
        needs.into_iter().for_each(|n| self.uses(n));
        tally
    }

    fn check_tally(&self, i: usize, place: &Scope) -> Option<Tally> {
        let t = &self.sheet.list_of("tallies")[i];
        let (over, fold, field, order, result) = self.tally_form(i)?;
        let s = Scope { row: Some(over), outer: place.row, item: None, money: true, in_tally: true, code_matches: false, own_fields: false, all_item_fields: false, ..place.clone() };
        let filter = self.optional_fitting(t, "where", &s, &T::Bool, &format!("/tallies/{i}"))?;
        let filter = filter.map(|ex| sql::filter(&self.types, &self.types[over], ex));
        Some(Tally { over, filter, fold, field, order, t: result })
    }

    // ---- What several mechanisms share.

    /// `"path"`, `"path asc"`, `"path desc"` over records of `ty` (§9.23).
    pub(super) fn sort_keys(&self, keys: &[String], ty: TyId, at: &str) -> Option<Vec<SortKey>> {
        let s = Scope { row: Some(ty), ..Scope::default() };
        let keys: Vec<Option<SortKey>> = keys.iter().enumerate().map(|(i, k)| {
            let at = format!("{at}/{i}");
            let (path, dir) = k.split_once(' ').unwrap_or((k, "asc"));
            let (ex, t) = self.checker(&s, &at).any(&format!("row.{path}"))?;
            if matches!(t, T::Choices(_) | T::Dur | T::List(_)) {
                return self.no("bad_type", &at, format!("{} cannot be sorted", self.show(&t)));
            }
            // `created` goes by id.
            Some(match ex {
                Ex::Get(src, CREATED) if self.is_table_row(&src, ty) => SortKey { ex: Ex::Get(src, ID), t: T::Ref(ty), desc: dir == "desc" },
                ex => SortKey { ex, t, desc: dir == "desc" },
            })
        }).collect();
        keys.into_iter().collect()
    }
    fn is_table_row(&self, src: &Src, ty: TyId) -> bool {
        match src {
            Src::Of(_, ty) => self.types[*ty].has_table(),
            _ => self.types[ty].has_table(),
        }
    }

    /// `"T.f"` of a Lifecycle: its index.
    pub(super) fn lifecycle_named(&self, field: &str, at: &str) -> Option<usize> {
        match self.sheet.list_of("lifecycles").iter().position(|l| l.text_of("field") == field) {
            Some(i) => Some(i),
            None => self.no("bad_name", at, format!("{field} is not the field of a Lifecycle")),
        }
    }
    /// The states of a list, all of which exist in the Lifecycle. `none` is allowed where the record can be new.
    pub(super) fn states(&self, lifecycle: usize, states: Option<Vec<String>>, none: bool, at: &str) -> Option<Option<Vec<String>>> {
        let known = self.sheet.list_of("lifecycles")[lifecycle].strings_of("states").unwrap_or_default();
        for s in states.iter().flatten() {
            if !known.contains(s) && !(none && s == "none") {
                return self.no("bad_name", at, format!("there is no state {s}"));
            }
        }
        Some(states)
    }
    /// The trigger of an entry, and the type of the record that it is about.
    pub(super) fn trigger(&self, on: &Json, at: &str) -> Option<(Trigger, TyId)> {
        if let Some(name) = on.str_of("action") {
            let i = self.action_named(name, &format!("{at}/action"))?;
            return Some((Trigger::Action(i), self.actions[i].as_ref()?.ty));
        }
        let timed_only = on.get("timed").is_some();
        let key = if timed_only { "timed" } else { "move" };
        let lifecycle = self.lifecycle_named(on.text_of(key), &format!("{at}/{key}"))?;
        let from = self.states(lifecycle, on.strings_of("from"), true, &format!("{at}/from"));
        let to = self.states(lifecycle, on.strings_of("to"), false, &format!("{at}/to"));
        let ty = on.text_of(key).split('.').next().and_then(|t| self.type_index.get(t)).copied()?;
        Some((Trigger::Move { lifecycle, from: from?, to: to?, timed_only }, ty))
    }
    /// The names of an entry that is tied to this trigger.
    pub(super) fn trigger_scope(&self, on: &Trigger, ty: TyId) -> Option<Scope> {
        let s = Scope { rec: Some(ty), new: Some(ty), ..Scope::common().with_n() };
        Some(match on {
            Trigger::Action(a) => Scope { input: Some(self.actions[*a].as_ref()?.input), ..s },
            Trigger::Move { .. } => s,
        })
    }

    /// The states in which a record counts: with several Lifecycles `state_field` says which (§9.12).
    pub(super) fn counted_states(&self, e: &Json, key: &str, states: Vec<String>, ty: TyId, at: &str) -> Option<States> {
        let lifecycles = &self.types[ty].lifecycles;
        let lifecycle = match e.str_of("state_field") {
            Some(name) => self.lifecycle_named(&format!("{}.{name}", self.type_name(ty)), &format!("{at}/state_field"))?,
            None => match lifecycles.as_slice() {
                [] => return self.no("bad_name", &format!("{at}/{key}"), format!("{} has no states", self.type_name(ty))),
                [one] => *one,
                _ => return self.no("bad_pair", at, format!("{} has several Lifecycles: state_field is missing", self.type_name(ty))),
            },
        };
        let states = self.states(lifecycle, Some(states), false, &format!("{at}/{key}"))??;
        let field = self.sheet.list_of("lifecycles")[lifecycle].text_of("field").split('.').nth(1).unwrap_or("");
        Some((self.types[ty].field(field)?, states))
    }

    /// A stored field that a mechanism names, of a type that `fine` accepts.
    pub(super) fn stored_field(&self, ty: TyId, name: &str, at: &str, fine: impl Fn(&T) -> bool) -> Option<usize> {
        let f = self.field_named(ty, name, at)?;
        let field = &self.types[ty].fields[f];
        if field.is_live() {
            return self.no("bad_pair", at, format!("{name} is a live field"));
        }
        match &field.t {
            None => None,
            Some(t) if !fine(t) => self.no("bad_type", at, format!("{name} is {}", self.show(t))),
            Some(_) => Some(f),
        }
    }

    /// The Calendar and record of a `calendar` key, if there is one.
    pub(super) fn calendar_key(&self, e: &Json, s: &Scope, at: &str) -> Option<Option<crate::expr::ir::CalendarUse>> {
        self.optional(e, "calendar", at, |src, at| {
            if let Err(ParseFault::Expression(why)) = parse_calendar(src) {
                return self.no("bad_expression", at, why);
            }
            self.checker(s, at).calendar(src)
        })
    }
}

/// The kind of a step and what it holds.
fn step_of(step: &Json) -> (&str, &Json) {
    let kinds = ["start", "add", "lines", "time", "each_day", "percent", "times", "at_least", "at_most", "round"];
    step.members().iter().find(|(k, _)| kinds.contains(&k.as_str())).map_or(("", &Json::Null), |(k, v)| (k.as_str(), v))
}

fn gives_of(r: &Json) -> T {
    match r.text_of("gives") {
        "int" | "money" => T::Int,
        "decimal" => T::Dec,
        "bool" => T::Bool,
        "text" => T::Text,
        _ => T::Dur,
    }
}

fn is_band(k: &Json) -> bool {
    k.get("from").is_some_and(|f| *f != Json::Null) && k.members().iter().all(|(n, _)| n == "from" || n == "to")
}

/// Have the two keys a common value?
pub fn keys_touch(a: &RateKey, b: &RateKey) -> bool {
    match (a, b) {
        (RateKey::Exact(a), RateKey::Exact(b)) => a.compare(b) == Some(Ordering::Equal),
        (RateKey::Band(a, b), RateKey::Band(c, d)) => {
            let below = |x: &Val, end: &Val| end.is_null() || x.compare(end) == Some(Ordering::Less);
            below(a, b) && below(c, d) && below(a, d) && below(c, b)
        }
        _ => false,
    }
}
