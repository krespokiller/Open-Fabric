//! Sheets that must be refused, each with one fault made in a small sound sheet.

use crate::json::Json;
use crate::load::{Fault, load, names, read};

const SHEET: &str = include_str!("load_tests.sheet.json");

fn faults(sheet: &[u8]) -> Vec<Fault> {
    let sheet = match read(sheet) {
        Ok(s) => s,
        Err(f) => return f,
    };
    let two = names::check(&sheet);
    if !two.is_empty() {
        return two;
    }
    load(sheet).err().unwrap_or_default()
}

/// Puts a value at a pointer; `-` at the end of a list adds, `null!` takes the member away.
fn put(j: &mut Json, path: &[&str], v: Option<Json>) {
    let (first, rest) = (path[0], &path[1..]);
    match j {
        Json::Obj(o) => {
            let at = o.iter().position(|(k, _)| k == first);
            match (at, rest.is_empty(), v.clone()) {
                (Some(i), true, Some(v)) => o[i].1 = v,
                (Some(i), true, None) => {
                    o.remove(i);
                }
                (None, true, Some(v)) => o.push((first.into(), v)),
                (Some(i), false, v) => put(&mut o[i].1, rest, v),
                (None, ..) => {
                    let mut inner = if rest[0] == "-" { Json::Arr(vec![]) } else { Json::Obj(vec![]) };
                    put(&mut inner, rest, v);
                    o.push((first.into(), inner));
                }
            }
        }
        Json::Arr(a) => {
            if first == "-" {
                a.push(v.unwrap());
                return;
            }
            let i: usize = first.parse().unwrap();
            match (rest.is_empty(), v) {
                (true, Some(v)) => a[i] = v,
                (true, None) => {
                    a.remove(i);
                }
                (false, v) => put(&mut a[i], rest, v),
            }
        }
        _ => panic!("no place {first}"),
    }
}

fn with(changes: &[(&str, &str)]) -> Vec<Fault> {
    let mut j = Json::parse(SHEET.as_bytes()).unwrap();
    for (at, v) in changes {
        let path: Vec<&str> = at.split('/').skip(1).collect();
        put(&mut j, &path, if v.is_empty() { None } else { Some(Json::parse(v.as_bytes()).unwrap_or_else(|e| panic!("{e}: {v}"))) });
    }
    faults(j.to_string().as_bytes())
}

/// Every fault has this code, and there is at least one.
fn is(code: &str, changes: &[(&str, &str)]) {
    let f = with(changes);
    assert!(!f.is_empty() && f.iter().all(|f| f.code == code), "{code} expected for {changes:?}: {f:#?}");
}
fn one(code: &str, at: &str, v: &str) {
    is(code, &[(at, v)]);
}
fn sound(changes: &[(&str, &str)]) {
    assert_eq!(with(changes), vec![], "{changes:?}");
}

#[test]
fn sound_sheets_load() {
    sound(&[]);
    for f in ["kayaks", "pottery", "allotments"] {
        let s = std::fs::read(format!("{}/../norm/examples/{f}.sheet.json", env!("CARGO_MANIFEST_DIR"))).unwrap();
        assert_eq!(faults(&s), vec![], "{f}");
    }
}

#[test]
fn json_and_shape() {
    assert_eq!(faults(b"{")[0].code, "sheet_json");
    assert_eq!(faults(b"{\"norm\":1,\"norm\":1}")[0].code, "sheet_json");
    one("sheet_shape", "/norm", "2");
    one("sheet_shape", "/other", "1");
    one("sheet_shape", "/rates/price/rows/0/valid_from", "\"2027-02-30\"");
}

#[test]
fn names_that_repeat() {
    let d = |at: &str, v: &str| one("duplicate_name", at, v);
    d("/records/Car/fields/id", r#"{"type":"int"}"#);
    d("/records/Person/fields/key", r#"{"type":"int"}"#);
    sound(&[("/records/Car/fields/key", r#"{"type":"int"}"#)]);
    d("/records/Car/fields/size/options", r#"["small","small"]"#);
    d("/records/Hire/fields/state", r#"{"type":"int"}"#);
    d("/lifecycles/0/states/-", r#""none""#);
    d("/lifecycles/-", r#"{"field":"Hire.state","states":["a"],"initial":"a"}"#);
    d("/actor/role", r#""admin""#);
    d("/visibility/-", r#"{"type":"Car","rows":[{"roles":["admin"]}]}"#);
    d("/repeat_keys/-", r#"{"actions":["hire"]}"#);
    d("/calendars/office/week/fri", r#"["09:00-10:00"]"#);
    d("/derived/-", r#"{"field":"Person.points","value":"1","worked_out":"live"}"#);
    d("/derived/-", r#"{"field":"Person.points","value":"1","worked_out":{"on":[{"action":"sign_up"}]}}"#);
    d("/actions/hire/input/note", r#"{"type":"text","wire":"day"}"#);
    d("/views/cars/params/page", r#"{"type":"int"}"#);
    d("/calcs/-", r#"{"name":"cost","steps":[{"round":"up"}]}"#);
    is("duplicate_name", &[("/waitings/-", r#"{"name":"rent","for":"hire","group":"input.car","give":"at_once"}"#)]);
}

#[test]
fn routes_and_zone() {
    one("bad_zone", "/timezone", "\"Europe/Nowhere\"");
    one("bad_zone", "/timezone", "\"europe/amsterdam\"");
    one("bad_route", "/actions/end/route", "\"POST /cars\"");
    one("bad_route", "/actions/end/route", "\"POST /hires/{other}\"");
    one("bad_route", "/views/cars/route", "\"GET /health\"");
    one("bad_route", "/views/car/route", "\"GET /people/{id}/{id}\"");
    is("bad_route", &[("/actions/x", r#"{"route":"POST /hires/{number}/end","target":{"type":"Hire","mode":"create"},"input":{"number":{"type":"int"}}}"#)]);
}

#[test]
fn names_that_do_not_exist() {
    let b = |at: &str, v: &str| one("bad_name", at, v);
    b("/records/Hire/fields/car/to", "\"Boat\"");
    b("/actions/hire/set/nothing", "\"1\"");
    b("/actions/hire/set/person", "\"input.nobody\"");
    b("/actions/hire/set/person", "\"new.person\"");
    b("/actions/hire/set/person", "\"row.person\"");
    b("/actions/hire/set/person", "\"foo\"");
    b("/actions/hire/roles", r#"["king"]"#);
    b("/actions/hire/input/unknown", "{}");
    b("/actions/hire/errors", r#"{"no_such":{}}"#);
    b("/errors", r#"{"no_such":{}}"#);
    b("/lifecycles/0/initial", "\"nowhere\"");
    b("/lifecycles/0/moves/0/from", r#"["nowhere"]"#);
    b("/lifecycles/0/moves/0/action", "\"nobody\"");
    b("/lifecycles/0/moves/0/action", "\"sign_up\"");
    b("/lifecycles/0/moves/0/when", "\"code_matches\"");
    b("/lifecycles/0/timed", r#"[{"from":["on"],"at":"now","to":"off"}]"#);
    b("/guards/0/actions", r#"["hire","nobody"]"#);
    b("/guards/0/actions", r#"["hire","end"]"#); // end has no input.car
    b("/guards/0/require", "\"rate.nothing = 1\"");
    b("/guards/0/require", "\"calc.nothing = 1\"");
    b("/guards/0/require", "\"tally.nothing = 1\"");
    b("/guards/0/require", "\"balance.nothing(rec.person) = 1\"");
    b("/guards/0/require", "\"account.rent(rec.person).nothing = 1\"");
    b("/guards/0/require", "\"input.car.nothing = 1\"");
    b("/guards/0/require", "\"input.day.nothing = 1\"");
    b("/guards/0/require", "\"period = today\"");
    b("/guards/0/require", "\"next_open(nowhere, today) = today\"");
    b("/uniques/-", r#"{"type":"Car","fields":["nothing"]}"#);
    b("/uniques/-", r#"{"type":"Car","fields":["size"],"while":"row.nothing = 1"}"#);
    b("/intervals/0/counts_in", r#"["nowhere"]"#);
    b("/balances/0/entries/0/on", r#"{"move":"Hire.nothing"}"#);
    b("/balances/0/entries/0/on", r#"{"move":"Hire.state","to":["none"]}"#);
    b("/balances/0/entries/0/amount", "\"input.day\"");
    b("/receivables/0/charges/0/kind", "\"other\"");
    b("/views/cars/part/list/fields", "\"nothing\"");
    b("/views/cars/part/list/sort", r#"["nothing"]"#);
    b("/views/cars/part/list/over", "\"Boat\"");
    b("/visibility/0/hide", r#"[{"fields":["nothing"]}]"#);
    b("/visibility/0/rows/0/where", "\"calc.cost = 1\"");
    b("/actor/blocked_when", "\"actor.id = row.id\"");
    b("/codes/0/valid_while", "\"rec.pin = 'x'\"");
    b("/tallies/0/where", "\"outer.id = 1\"");
    b("/views/cars/part/list/fields", "\"key\"");
    b("/calcs/0/steps/0", r#"{"start":"input.nothing"}"#);
    b("/calendars/office/exceptions/day", "\"nothing\"");
}

#[test]
fn unused_pieces_are_only_read() {
    sound(&[("/tallies/-", r#"{"name":"free","over":"Hire","where":"row.anything = whatever.x","fn":"count"}"#)]);
    one("bad_expression", "/tallies/-", r#"{"name":"free","over":"Hire","where":"row.x = = 1","fn":"count"}"#);
    sound(&[("/calcs/-", r#"{"name":"free","steps":[{"add":"input.whatever"},{"round":"up"}]}"#)]);
    one("cycle", "/calcs/-", r#"{"name":"free","steps":[{"add":"calc.free"},{"round":"up"}]}"#);
}

#[test]
fn grammar_and_size() {
    one("bad_expression", "/guards/0/require", "\"input.day >\"");
    one("bad_expression", "/guards/0/require", "\"frob(1) = 1\"");
    one("bad_expression", "/guards/0/require", "\"size() = 1\"");
    one("too_complex", "/guards/0/require", "\"1+1+1+1+1+1+1+1+1+1+1+1 = 12 and true\"");
    one("too_complex", "/guards/0/require", "\"if(true, if(true, if(true, 1, 2), 2), 2) = 1\"");
    sound(&[("/records/Car/fields/next", r#"{"type":"ref","to":"Car"}"#), ("/guards/0/require", "\"rec.car.next.next.price = 1\"")]);
    is("too_complex", &[("/records/Car/fields/next", r#"{"type":"ref","to":"Car"}"#), ("/guards/0/require", "\"rec.car.next.next.next.price = 1\"")]);
}

#[test]
fn types_that_do_not_fit() {
    let b = |at: &str, v: &str| one("bad_type", at, v);
    for x in ["1", "input.day", "input.day > now", "input.car.size = 'huge'", "input.car.size > input.day", "input.car.plate = 1", "input.car.plate < 'a'", "true + 1 = 2",
        "input.day + 5min > today", "input.day - today = 1d", "input.car = input.car.plate", "if(true, 1, 'a') = 1", "min('a','b') = 'a'", "elapsed(input.day, today, 'hour', 'up') = 1",
        "elapsed(input.day, now, 'day', 'up') = 1", "start_of('day', now) = today", "size(input.day) = 1", "weekday(input.day) = 'monday'", "input.car.size in ('small', 'huge')",
        "actor.role < 'admin'", "actor.role = 'king'", "next_open(office(input.car), today) = today", "minutes(1.5) = 1h", "actor.id = input.car", "not 1", "coalesce(1, today) = 1",
        "balance.points(input.car) = 1", "days(input.car.price / 2) = 1d"] {
        b("/guards/0/require", &format!("\"{x}\""));
    }
    for x in ["input.day > today", "input.car.size in ('small', null)", "input.car.size < 'large'", "'large' > input.car.size", "actor.id = 'admin'", "actor.role in ('admin','person')",
        "null", "day(now) = today", "2 * 1.5 = 3", "input.car.price / 2 < 10", "input.car.price != null", "2d = 48h", "weekday(today) >= 'fri'", "month(today) = month(now)",
        "if(input.day is null, 'small', 'large') = input.car.size", "input.day + if(true, 1d, 1w) > today", "start_of('year', 2027) = today", "actor.id.name = 'x'", "tally.hires <= 5"] {
        sound(&[("/guards/0/require", &format!("\"{x}\""))]);
    }
    b("/records/Car/fields/price/min", "\"a\"");
    b("/records/Car/fields/price/default", "1.5");
    b("/records/Car/fields/size/default", "\"huge\"");
    b("/actions/hire/set/person", "\"1\"");
    b("/actions/hire/input/end", r#"{"type":"text"}"#);
    b("/rates/price/rows/0/keys", r#"["huge"]"#);
    b("/rates/price/rows/0/value", "\"a\"");
    b("/calcs/0/steps/0", r#"{"start":"'a'"}"#);
    b("/stocks/0/level", "\"Car.price\"");
    b("/windows/0/step", "\"1d\"");
    b("/windows/0/step", "\"0min\"");
    b("/views/cars/part/list/sort", r#"["extras"]"#);
    b("/views/cars/params/tags", r#"{"type":"choices","options":["a"]}"#);
    b("/tallies/0", r#"{"name":"hires","over":"Hire","fn":"sum","field":"day"}"#);
    b("/calendars/office/week/sat", r#"["09:00-09:00"]"#);
    b("/calendars/office/exceptions/day", "\"open\"");
    b("/uniques/-", r#"{"type":"Car","fields":["extras"]}"#);
    is("bad_type", &[("/actions/add_car/set", r#"{"price":"input.price / 2"}"#)]);
}

#[test]
fn cycles() {
    one("cycle", "/derived/0/value", "\"row.points + 1\"");
    one("cycle", "/tallies/0/where", "\"tally.hires = 1\"");
    is("cycle", &[("/records/Hire/fields/n", r#"{"type":"int"}"#), ("/derived/-", r#"{"field":"Hire.n","value":"tally.hires","worked_out":"live"}"#), ("/tallies/0/where", "\"row.n = 1\"")]);
    is("cycle", &[("/records/Hire/fields/n", r#"{"type":"int"}"#), ("/derived/-", r#"{"field":"Hire.n","value":"rate.price","worked_out":"live"}"#),
        ("/rates/price", r#"{"gives":"money","keys":[{"read":"row.car.price"}],"rows":[]}"#), ("/calcs/0/steps", r#"[{"round":"up"}]"#), ("/tallies/0", r#"{"name":"hires","over":"Hire","fn":"sum","field":"n"}"#)]);
    is("cycle", &[("/records/Hire/fields/n", r#"{"type":"int"}"#), ("/records/Car/fields/m", r#"{"type":"int"}"#), ("/derived/-", r#"{"field":"Hire.n","value":"row.car.m","worked_out":"live"}"#),
        ("/derived/-", r#"{"field":"Car.m","value":"tally.of","worked_out":"live"}"#), ("/tallies/-", r#"{"name":"of","over":"Hire","where":"row.car = outer.id and row.n = 1","fn":"count"}"#)]);
}

#[test]
fn sources_and_writers() {
    one("missing_field", "/actions/hire/set/person", "");
    one("missing_field", "/records/Person/fields/email", r#"{"type":"text","required":true}"#);
    one("missing_field", "/records/Person/fields/list", r#"{"type":"list","items":{"a":{"type":"int"}},"min_items":1}"#);
    sound(&[("/records/Person/fields/email", r#"{"type":"text","required":true,"default":"x"}"#)]);
    one("missing_field", "/derived/1/when", "\"true\"");
    one("missing_field", "/follow_ons/0/do/-", r#"{"create":{"type":"Car","fields":{"plate":"'a'"}}}"#);
    one("not_writable", "/actions/hire/set/state", "\"'on'\"");
    one("not_writable", "/actions/hire/set/id", "\"1\"");
    one("not_writable", "/actions/hire/set/total", "\"1\"");
    one("not_writable", "/actions/end/set", r#"{"car":"rec.car"}"#); // number.per
    one("not_writable", "/actions/restock/set", r#"{"level":"5"}"#);
    one("not_writable", "/follow_ons/0/do/0", r#"{"set":{"state":"'off'"}}"#);
}

#[test]
fn keys_and_pairs() {
    let p = |at: &str, v: &str| one("bad_pair", at, v);
    one("bad_key", "/actions/hire/input/car/by", "\"price\"");
    one("bad_key", "/actions/end/target/find", r#"{"day":"today"}"#);
    is("bad_key", &[("/uniques/0/while", "\"row.price > 1\"")]);
    one("bad_key", "/views/car/part/one/find", r#"{"price":"1"}"#);
    p("/actions/hire/target/find", r#"{"id":"input.car"}"#);
    p("/lifecycles/0/moves/-", r#"{"action":"hire","from":["on"],"to":"off"}"#);
    p("/lifecycles/0/moves/0/from/-", "\"none\"");
    p("/windows/0/calendar", "");
    p("/calcs/0/steps/-", r#"{"round":"up","when":"true"}"#);
    p("/calcs/0/steps/1", r#"{"start":"1"}"#);
    p("/tallies/0/field", "\"day\"");
    p("/rates/price/rows/1/keys", r#"["small"]"#);
    p("/rates/price/mode", "\"graduated\"");
    sound(&[("/receivables/0/apply", "\"named\"")]);
    p("/receivables/0/payments", r#"{"on":"hire","amount":"1","date":"today","charge":"null"}"#);
    p("/receivables/0/payments", r#"{"on":"end","amount":"1","date":"today","debtor":"rec.person"}"#);
    is("bad_pair", &[("/receivables/0/apply", "\"named\""), ("/receivables/0/excess", "\"credit\"")]);
    p("/intervals/0/resource", "\"spot\"");
    p("/assigns/0/none_free", "\"leave_null\"");
    p("/stocks/0/claims/0/item", "");
    p("/derived/0/when", "\"true\"");
    p("/records/Hire/fields/pin/required", "true");
    is("bad_pair", &[("/waitings/0/for", "\"end\""), ("/waitings/0/group", "\"rec.car\"")]);
    p("/follow_ons/0/each", "");
    p("/follow_ons/0/do/-", r#"{"create":{"type":"Person","fields":{"name":"'x'"}}}"#);
    p("/uniques/-", r#"{"type":"Person","fields":["points"]}"#);
    p("/series/0/every/weekdays", r#"["mon"]"#);
    p("/series/0/amount/into", "\"due\"");
    p("/calendars/office/per", "\"Car\"");
    assert!(with(&[("/actor", "")]).iter().any(|f| f.code == "bad_pair" && f.at == "/waitings/0"));
}

/// Sentences of §9 that name a load error and that the other tests do not reach.
#[test]
fn what_each_mechanism_refuses() {
    let n = |at: &str, v: &str| one("bad_name", at, v);
    let t = |at: &str, v: &str| one("bad_type", at, v);
    let p = |at: &str, v: &str| one("bad_pair", at, v);
    // Lifecycle, Window, Tally.
    n("/lifecycles/0/timed", r#"[{"from":["none"],"at":"row.created","to":"off"}]"#);
    is("bad_pair", &[("/actions/end/input/at", r#"{"type":"time","required":true}"#), ("/actions/end/clock", r#"{"input":"at"}"#), ("/lifecycles/0/timed", r#"[{"from":["on"],"at":"row.created","to":"off"}]"#)]);
    p("/actions/hire/clock", r#"{"input":"day","in_order":true}"#);
    sound(&[("/actions/hire/clock", r#"{"input":"day"}"#)]);
    t("/actions/hire/clock", r#"{"input":"end"}"#); // not required
    t("/actions/end/clock", r#"{"input":"pin"}"#);
    let window = |v: &str| format!(r#"{{"actions":["hire"],{v}}}"#);
    t("/windows/0", &window(r#""value":"input.day","from":"now""#));
    sound(&[("/windows/0", &window(r#""value":"now","from":"today","to":"now + 1d""#))]);
    t("/windows/0", &window(r#""value":"input.day","step":"5min""#));
    t("/windows/0", &window(r#""value":"input.day","calendar":"office","whole_until":"now""#));
    t("/windows/0", &window(r#""value":"1","from":"0""#));
    is("bad_type", &[("/tallies/0/fn", "\"min\""), ("/tallies/0/field", "\"day\"")]);
    t("/tallies/0/limit/max", "\"today\"");
    // Interval, Assignment, Stock.
    t("/intervals/0/before", "\"2h\"");
    t("/intervals/0/to", "\"created\"");
    t("/intervals/0/resource", "\"day\"");
    n("/intervals/0/amount", "\"row.car.price\"");
    n("/intervals/0/capacity", "\"new.price\"");
    t("/assigns/0/keep/to", "\"created\"");
    is("bad_type", &[("/intervals", ""), ("/assigns/0/into", "\"car\"")]);
    let two = ("/lifecycles/-", r#"{"field":"Hire.phase","states":["a","b"],"initial":"a"}"#);
    let f = with(&[two]);
    assert!(f.iter().all(|f| f.code == "bad_pair") && f.len() >= 3, "{f:?}");
    sound(&[two, ("/intervals/0/state_field", "\"state\""), ("/assigns/0/state_field", "\"state\""), ("/stocks/0/claims/0/state_field", "\"state\""), ("/follow_ons/0/do/0/move/field", "\"state\"")]);
    n("/stocks/0/claims/0/quantity", "\"now\"");
    n("/stocks/0/claims/0/quantity", "\"new.end\"");
    t("/stocks/0/claims/0/quantity", "\"1.5\"");
    t("/stocks/0/add/0/item", "\"actor.id\"");
    n("/stocks/0/add/0/action", "\"nobody\"");
    // Money.
    t("/balances/0/entries/0/amount", "\"1.5\"");
    t("/balances/0/expires", "\"today\"");
    n("/balances/0/expires", "\"actor.id\"");
    n("/balances/0/entries/0/holder", "\"input.car\"");
    is("bad_name", &[("/receivables/0/kinds", "")]);
    p("/receivables/0/payments", r#"{"on":"hire","amount":"1","date":"today"}"#);
    is("bad_pair", &[("/receivables/0/apply", "\"named\""), ("/receivables/0/order", r#"["due"]"#)]);
    n("/receivables/0/payments", r#"{"on":"hire","amount":"1","date":"today","debtor":"new.person","counts_while":"row.person.name = 'x'"}"#);
    // Calculation, Rate table.
    p("/calcs/0/steps/2", "");
    t("/calcs/0/steps/1", r#"{"time":{"length":"90","unit":"day","round":"up","rate":"1"}}"#);
    t("/calcs/0/steps/1", r#"{"time":{"from":"now","to":"today","unit":"hour","round":"up","rate":"1"}}"#);
    n("/calcs/0/steps/1", r#"{"each_day":{"from":"input.day","to":"input.end","rate":"nothing"}}"#);
    t("/calcs/0/steps/1", r#"{"lines":{"items":"input.car.size","quantity":"1","unit_price":["1"]}}"#);
    t("/calcs/0/steps/1", r#"{"add":"input.day"}"#);
    p("/rates/price", r#"{"gives":"money","keys":[{"read":"input.day","match":"band"}],"mode":"graduated","rows":[]}"#);
    t("/rates/price", r#"{"gives":"money","keys":[{"read":"input.car.price / 2","match":"band"}],"mode":"graduated","rows":[{"keys":[{"from":0}],"value":1}]}"#);
    p("/rates/price", r#"{"gives":"money","keys":[{"read":"input.car.price","match":"band"}],"rows":[{"keys":[{"from":0,"to":10}],"value":1},{"keys":[{"from":9}],"value":1}]}"#);
    sound(&[("/rates/price", r#"{"gives":"money","keys":[{"read":"input.car.price","match":"band"}],"rows":[{"keys":[{"from":0,"to":10}],"value":1},{"keys":[{"from":10}],"value":1}]}"#)]);
    t("/rates/price", r#"{"gives":"money","keys":[{"read":"input.car.extras"}],"rows":[]}"#);
    // Series, Derived, Follow-on.
    p("/series/0/amount", "");
    is("bad_pair", &[("/series/0/amount", r#"{"split":"cost"}"#), ("/series/0/on_conflict", "\"skip\"")]);
    n("/series/0/amount/same", "\"nothing\"");
    n("/series/0/first", "\"period\"");
    t("/series/0/first", "\"now\"");
    p("/series/0/creates", r#"{"type":"Person","fields":{"name":"'x'"}}"#);
    p("/records/Person/fields/points/required", "true");
    p("/records/Person/fields/points/default", "1");
    t("/derived/1/worked_out/on/0/action", "\"add_car\"");
    n("/derived/1/worked_out/on/-", r#"{"move":"Hire.state","to":["off"]}"#); // the Calculation reads the input
    n("/follow_ons/0/each/where", "\"rate.price = 1\"");
    n("/follow_ons/0/do/0/move/to", "\"nowhere\"");
    t("/follow_ons/0/do/-", r#"{"entry":{"balance":"points","holder":"rec.car","amount":"1"}}"#);
    n("/follow_ons/0/do/-", r#"{"entry":{"balance":"nothing","holder":"rec.person","amount":"1"}}"#);
    n("/follow_ons/0/do/-", r#"{"charge":{"receivable":"rent","debtor":"rec.person","amount":"1","due":"today","kind":"x"}}"#);
    // Secret code, Waiting list, View.
    n("/codes/0/make_on", r#"["add_car"]"#);
    p("/records/Hire/fields/pin/default", "\"1234\"");
    t("/actions/end/input/pin", r#"{"type":"int","required":true}"#);
    n("/views/cars/part/list/where", "\"rec.size = 'small'\"");
    n("/guards/-", r#"{"actions":["end"],"require":"rec.pin = input.pin"}"#);
    t("/waitings/0/group", "\"input.car.extras\"");
    t("/waitings/0/group", "\"input.car.price / 2\"");
    p("/waitings/-", r#"{"name":"other","for":"hire","group":"input.car","give":"at_once"}"#);
    t("/views/cars/part/list/fields", r#"{"$list":"plate","$fields":"id"}"#);
    is("bad_pair", &[("/views/cars/part", r#"{"total":{"over":"Car","fn":"count","field":"price"}}"#)]);
    // Find and target.
    one("bad_key", "/actions/x", r#"{"route":"PUT /cars/{id}","target":{"type":"Car","mode":"replace","find":{"id":"input.id"}},"input":{"id":{"type":"ref","to":"Car"},"plate":{},"size":{},"price":{}}}"#);
    let put = |more: &str| format!(r#"{{"route":"PUT /cars/{{plate}}","target":{{"type":"Car","mode":"replace","find":{{"plate":"input.plate"}}}},"input":{{"plate":{{}},"size":{{}}{more}}}}}"#);
    one("missing_field", "/actions/x", &put(""));
    sound(&[("/actions/x", &put(r#","price":{}"#))]);
    one("not_writable", "/actions/x", &put(r#","price":{}},"set":{"plate":"'a'""#));
    // Items that are records.
    let items = [("/records/Bill", r#"{"fields":{"rows":{"type":"list","items_type":"Row","parent":"bill"}}}"#), ("/records/Row", r#"{"fields":{"bill":{"type":"ref","to":"Bill","required":true},"n":{"type":"int"}}}"#)];
    sound(&items);
    let with_items = |code: &str, at: &str, v: &str| is(code, &[items[0], items[1], (at, v)]);
    with_items("bad_pair", "/actions/x", r#"{"route":"POST /rows","target":{"type":"Row","mode":"create"},"input":{"bill":{}}}"#);
    with_items("bad_pair", "/actions/x", r#"{"route":"POST /bills/{id}","target":{"type":"Bill","mode":"change"},"input":{"rows":{}}}"#);
    with_items("bad_pair", "/follow_ons/0/do/-", r#"{"create":{"type":"Row","fields":{"n":"1"}}}"#);
    with_items("not_writable", "/actions/x", r#"{"route":"POST /rows/{id}","target":{"type":"Row","mode":"change"},"set":{"bill":"rec.bill"}}"#);
    is("bad_type", &[items[0], ("/records/Row", r#"{"fields":{"bill":{"type":"ref","to":"Bill"},"n":{"type":"int"}}}"#)]);
}
