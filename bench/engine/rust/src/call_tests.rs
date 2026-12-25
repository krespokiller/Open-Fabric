//! Whole calls against a real PostgreSQL, without HTTP. The database server comes from `TEST_DATABASE_URL`; each
//! test makes a database of its own and drops it.

use crate::call::{Call, Engine, timed};
use crate::json::Json;
use crate::route::{Found, Routes, split};
use crate::{ddl, load, time};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, LazyLock, Mutex, MutexGuard};
use std::time::{Duration, Instant};
use tokio::runtime::Runtime;
use tokio_postgres::Config;

const OFFICE: &str = "office-key-of-the-tests";
static RUNTIME: LazyLock<Runtime> = LazyLock::new(|| Runtime::new().unwrap());
/// One test at a time, so that few connections are open.
static TURN: Mutex<()> = Mutex::new(());
static COUNT: AtomicUsize = AtomicUsize::new(0);

struct World {
    engine: Arc<Engine>,
    routes: Routes,
    name: String,
    admin: Config,
    _turn: MutexGuard<'static, ()>,
}

impl World {
    fn new(sheet: &str) -> World {
        let turn = TURN.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let url = std::env::var("TEST_DATABASE_URL").unwrap_or_else(|_| "postgres://postgres@127.0.0.1:55433/postgres".into());
        let admin: Config = url.parse().unwrap();
        let name = format!("rust_test_{}_{}", std::process::id(), COUNT.fetch_add(1, Ordering::Relaxed));
        let sheet = load::read(sheet.as_bytes()).unwrap_or_else(|f| panic!("{f:?}"));
        assert_eq!(load::names::check(&sheet), []);
        let model = load::load(sheet.clone()).unwrap_or_else(|f| panic!("{f:?}"));
        let mut config = admin.clone();
        config.dbname(&name);
        let visitor = RUNTIME.block_on(async {
            crate::db::Pool::connect(&admin).await.unwrap().batch_execute(&format!("CREATE DATABASE {name}")).await.unwrap();
            let client = crate::db::Pool::connect(&config).await.unwrap();
            match ddl::prepare(&client, &model, &sheet).await {
                Ok(v) => v,
                Err(ddl::Failure::Different(why) | ddl::Failure::Database(why)) => panic!("{why}"),
            }
        });
        let engine = Engine { timed: timed::has_any(&model), model, pool: Arc::new(crate::db::Pool::new(config, 8)), visitor, admin_key: OFFICE.into() };
        World { routes: Routes::new(&engine.model), engine: Arc::new(engine), name, admin, _turn: turn }
    }

    /// `line`: instant without year and seconds, method and target: `03-01T10:00 POST /things`.
    fn call(&self, line: &str, key: &str, headers: &[(&str, &str)], body: &str) -> (u16, Json) {
        let mut words = line.split(' ');
        let now = time::parse_time(&format!("2027-{}:00Z", words.next().unwrap())).unwrap();
        let method = words.next().unwrap();
        let (path, query) = split(words.next().unwrap()).unwrap();
        let Ok(Found::Goal(goal, path)) = self.routes.find(method, &path) else { panic!("no route: {line}") };
        let mut all: Vec<(String, Vec<u8>)> = headers.iter().map(|(k, v)| (k.to_lowercase(), v.as_bytes().to_vec())).collect();
        if !key.is_empty() {
            let key = if key == "office" { OFFICE } else { key };
            all.push(("authorization".into(), format!("bearer {key}").into_bytes()));
        }
        let call = Call { goal, path, query, headers: all, body: body.into(), now };
        let permit = RUNTIME.block_on(self.engine.pool.permit()).unwrap();
        let db = self.engine.pool.open(permit, RUNTIME.handle().clone(), Instant::now() + Duration::from_secs(10));
        let reply = self.engine.serve(&call, db);
        (reply.status, reply.body)
    }
    /// Checks status and body. An expected string `*` in the first level stands for any value.
    fn expect(&self, line: &str, key: &str, body: &str, status: u16, answer: &str) -> Json {
        let (got, json) = self.call(line, key, &[], body);
        let mut seen = json.clone();
        let want = Json::parse(answer.as_bytes()).unwrap();
        if let Json::Obj(all) = &mut seen {
            for (k, v) in all {
                if want.str_of(k) == Some("*") {
                    *v = Json::Str("*".into());
                }
            }
        }
        assert_eq!((got, seen.to_string()), (status, want.to_string()), "{line} {body}");
        json
    }
    fn refused(&self, line: &str, key: &str, body: &str, status: u16, reason: &str) {
        self.expect(line, key, body, status, &format!(r#"{{"error":"{reason}","message":"{reason}"}}"#));
    }
    fn sql(&self, sql: &str) -> String {
        let mut config = self.admin.clone();
        config.dbname(&self.name);
        RUNTIME.block_on(async {
            let client = crate::db::Pool::connect(&config).await.unwrap();
            let rows = client.simple_query(sql).await.unwrap();
            let first = rows.iter().find_map(|m| if let tokio_postgres::SimpleQueryMessage::Row(r) = m { Some(r.get(0).unwrap_or("").to_string()) } else { None });
            first.unwrap_or_default()
        })
    }
    /// The same call from many callers at once.
    fn together(&self, line: &str, keys: &[&str], body: &str) -> Vec<(u16, Json)> {
        std::thread::scope(|s| {
            let all: Vec<_> = keys.iter().map(|k| s.spawn(move || self.call(line, k, &[], body))).collect();
            all.into_iter().map(|t| t.join().unwrap()).collect()
        })
    }
}

impl Drop for World {
    fn drop(&mut self) {
        let (admin, name) = (self.admin.clone(), self.name.clone());
        RUNTIME.block_on(async {
            if let Ok(client) = crate::db::Pool::connect(&admin).await {
                let _ = client.batch_execute(&format!("DROP DATABASE IF EXISTS {name} WITH (FORCE)")).await;
            }
        });
    }
}

/// A sheet with people that have keys.
fn people(rest: &str) -> String {
    format!(
        r#"{{"norm":1,"name":"t","timezone":"Europe/Madrid",
        "actor":{{"type":"Person","role":"person","admin_key":"OFFICE"}},
        {rest}}}"#
    )
}
const PERSON: &str = r#""Person":{"fields":{"name":{"type":"text","required":true}}}"#;
const JOIN: &str = r#""join":{"route":"POST /people","roles":["public"],"target":{"type":"Person","mode":"create"},"input":{"name":{}},"answer":{"id":"id","key":"key"}}"#;

fn join(w: &World, names: &[&str]) -> Vec<String> {
    names.iter().map(|n| w.call("01-01T00:00 POST /people", "", &[], &format!(r#"{{"name":"{n}"}}"#)).1.text_of("key").to_string()).collect()
}

#[test]
fn names_and_texts_of_the_sheet_cannot_become_sql() {
    let w = World::new(
        r#"{"norm":1,"name":"t'; DROP SCHEMA engine; --","timezone":"UTC","language":"en",
        "records":{
          "User":{"fields":{"select":{"type":"text","required":true},"SELECT":{"type":"int"},"ctid":{"type":"int","default":7},"xmin":{"type":"text"},
            "user":{"type":"choice","options":["a'b","a\\'; DROP TABLE x; --","\\","$1"]}}}},
        "actions":{"add":{"route":"POST /u","target":{"type":"User","mode":"create"},"input":{"select":{},"SELECT":{},"user":{},"xmin":{}}}},
        "views":{"find":{"route":"GET /u","params":{"q":{"type":"text"},"o":{"type":"choice","options":["a'b","a\\'; DROP TABLE x; --","\\","$1"]}},
          "part":{"list":{"over":"User","where":"row.select = input.q and row.user = input.o","sort":["select desc","user"],"page":{"size":2}}}},
          "evil":{"route":"GET /evil","part":{"total":{"over":"User","where":"row.user in ('a\\''; DROP TABLE x; --', '\\') and row.select != '''; DROP SCHEMA engine CASCADE; --'","fn":"count"}}}}}"#,
    );
    let evil = r#"'; DROP SCHEMA engine CASCADE; -- \\ $1"#;
    for (i, o) in ["a'b", r"a\\'; DROP TABLE x; --", r"\\", "$1"].iter().enumerate() {
        w.expect(
            "03-01T10:00 POST /u", "", &format!(r#"{{"select":"{evil}","SELECT":{i},"user":"{o}","xmin":"x"}}"#), 201,
            &format!(r#"{{"id":{},"select":"{evil}","SELECT":{i},"ctid":7,"xmin":"x","user":"{o}"}}"#, i + 1),
        );
    }
    w.expect("03-01T10:01 GET /evil", "", "", 200, "2");
    let (status, found) = w.call("03-01T10:01 GET /u?q=%27%3B%20DROP%20SCHEMA%20engine%20CASCADE%3B%20--%20%5C%20%241&o=%5C", "", &[], "");
    assert_eq!((status, found.items().len()), (200, 1));
    assert_eq!(w.call("03-01T10:01 GET /u?page=2", "", &[], "").1.items().len(), 2);
}

#[test]
fn one_person_cannot_see_what_belongs_to_another() {
    let w = World::new(&people(&format!(
        r#""records":{{{PERSON},
          "Note":{{"fields":{{"owner":{{"type":"ref","to":"Person","required":true}},"code":{{"type":"text","required":true}},"text":{{"type":"text"}},"secret":{{"type":"text"}},
             "about":{{"type":"ref","to":"Note"}}}}}}}},
        "uniques":[{{"type":"Note","fields":["code"]}}],
        "visibility":[{{"type":"Note","rows":[{{"roles":["person"],"where":"row.owner = actor.id"}}],"hide":[{{"fields":["secret"],"roles":["person"],"when":"row.text != 'open'"}}]}},
          {{"type":"Person","rows":[{{"roles":["person"],"where":"row.id = actor.id"}}]}}],
        "repeat_keys":[{{"actions":["add"]}}],
        "actions":{{{JOIN},
          "add":{{"route":"POST /notes","roles":["person"],"target":{{"type":"Note","mode":"create"}},"input":{{"code":{{}},"text":{{}},"secret":{{}},"about":{{"type":"ref","to":"Note","by":"code"}}}},
             "set":{{"owner":"actor.id"}}}},
          "edit":{{"route":"POST /notes/{{id}}","target":{{"type":"Note","mode":"change"}},"input":{{"text":{{}}}},"answer":{{"id":"id","secret":"secret","other":"about.text","owner":"owner.name"}}}},
          "give":{{"route":"POST /notes/{{id}}/give","reach":"any","target":{{"type":"Note","mode":"change"}},"input":{{"to":{{"type":"ref","to":"Person"}}}},"set":{{"owner":"input.to"}}}}}},
        "views":{{"all":{{"route":"GET /notes","params":{{"code":{{"type":"text"}}}},"part":{{"list":{{"over":"Note","where":"row.code = input.code","fields":"code"}}}}}},
          "many":{{"route":"GET /many","part":{{"total":{{"over":"Note","fn":"count"}}}}}}}}"#
    )));
    let keys = join(&w, &["ana", "bo"]);
    let (ana, bo) = (keys[0].as_str(), keys[1].as_str());
    w.expect("03-01T10:00 POST /notes", ana, r#"{"code":"A","text":"t","secret":"s"}"#, 201, r#"{"id":1,"owner":1,"code":"A","text":"t","secret":null,"about":null}"#);
    w.expect("03-01T10:00 POST /notes", bo, r#"{"code":"B","text":"open","secret":"s"}"#, 201, r#"{"id":2,"owner":2,"code":"B","text":"open","secret":"s","about":null}"#);
    // By its natural key, a record of somebody else is as unknown as one that does not exist.
    w.refused("03-01T10:00 POST /notes", bo, r#"{"code":"C","about":"A"}"#, 404, "unknown_ref");
    w.refused("03-01T10:00 POST /notes", bo, r#"{"code":"C","about":"Z"}"#, 404, "unknown_ref");
    w.refused("03-01T10:00 POST /notes/1", bo, "{}", 404, "not_found");
    w.refused("03-01T10:00 POST /notes/9", bo, "{}", 404, "not_found");
    w.refused("03-01T10:00 POST /notes/1/give", ana, r#"{"to":2}"#, 404, "unknown_ref");
    w.expect("03-01T10:00 GET /notes", bo, "", 200, r#"["B"]"#);
    w.expect("03-01T10:00 GET /notes?code=A", bo, "", 200, "[]");
    w.expect("03-01T10:00 GET /many", ana, "", 200, "1");
    w.expect("03-01T10:00 GET /many", "office", "", 200, "2");
    w.refused("03-01T10:00 GET /many", "", "", 401, "no_key");
    w.refused("03-01T10:00 GET /many", "bad", "", 401, "bad_key");

    // A repeated answer has today's masks: the note now belongs to somebody else.
    let send = || w.call("03-01T11:00 POST /notes", ana, &[("Idempotency-Key", " k ")], r#"{"code":"K","text":"open","secret":"x","about":"A"}"#);
    let first = send();
    assert_eq!(first.1.str_of("secret"), Some("x"));
    let id = first.1.get("id").unwrap().to_string();
    assert_eq!(send(), first);
    w.expect(&format!("03-01T11:00 POST /notes/{id}"), ana, r#"{"text":"shut"}"#, 200, &format!(r#"{{"id":{id},"secret":null,"other":"t","owner":"ana"}}"#));
    assert_eq!(send().1.get("secret"), Some(&Json::Null));
    assert_eq!(send().1.str_of("text"), Some("open")); // the value of the first answer
    w.expect(&format!("03-01T11:00 POST /notes/{id}/give"), "office", r#"{"to":2}"#, 200, &format!(r#"{{"id":{id},"owner":2,"code":"K","text":"shut","secret":"x","about":1}}"#));
    // The new owner does not reach the note that this one is about, nor the first person.
    w.expect(&format!("03-01T11:00 POST /notes/{id}"), bo, "{}", 200, &format!(r#"{{"id":{id},"secret":null,"other":null,"owner":"bo"}}"#));
    assert_eq!(send().0, 201);
    // The visitors of PostgreSQL itself see no more than that.
    assert_eq!(w.sql("BEGIN; SET LOCAL ROLE engine_visitor_rs; SELECT set_config('engine.role','person',true), set_config('engine.actor','1',true); SELECT count(*) FROM engine.\"Note\""), "person");
}

const SHOP: &str = r#""records":{PERSON,
  "Item":{"fields":{"name":{"type":"text"},"level":{"type":"int","required":true}}},
  "Order":{"fields":{"who":{"type":"ref","to":"Person"},"lines":{"type":"list","items":{"item":{"type":"ref","to":"Item","required":true},"n":{"type":"int","required":true,"min":1}},"min_items":1}}},
  "Seat":{"fields":{"who":{"type":"ref","to":"Person","required":true},"show":{"type":"text","required":true}}}},
"visibility":[{"type":"Item","rows":[{"roles":["person"]}]},{"type":"Seat","rows":[{"roles":["person"],"where":"row.who = actor.id"}]},{"type":"Order","rows":[{"roles":["person"]}]}],
"lifecycles":[{"field":"Order.state","states":["open","off"],"initial":"open","moves":[{"action":"off","from":["open"],"to":"off"}]},
  {"field":"Seat.state","states":["held","free"],"initial":"held","moves":[{"action":"leave","from":["held"],"to":"free"}]}],
"stocks":[{"level":"Item.level","claims":[{"type":"Order","states":["open"],"items":"rec.lines","quantity":"item.n"}]}],
"tallies":[{"name":"taken","over":"Seat","where":"row.show = new.show and row.state = 'held'","fn":"count","limit":{"max":"2","actions":["sit"]}}],
"actions":{JOIN,
  "item":{"route":"POST /items","target":{"type":"Item","mode":"create"},"roles":["admin"],"input":{"name":{},"level":{}}},
  "order":{"route":"POST /orders","target":{"type":"Order","mode":"create"},"input":{"lines":{}},"set":{"who":"actor.id"},"answer":{"id":"id","left":{"$list":"lines","$fields":"item.level"}}},
  "off":{"route":"POST /orders/{id}/off","target":{"type":"Order","mode":"change"},"answer":"state"},
  "sit":{"route":"POST /seats","target":{"type":"Seat","mode":"create"},"input":{"show":{}},"set":{"who":"actor.id"},"answer":"state"},
  "leave":{"route":"POST /seats/{id}/leave","target":{"type":"Seat","mode":"change"},"answer":"state"}},
"views":{"items":{"route":"GET /items","part":{"list":{"over":"Item","fields":"level"}}},
  "line":{"route":"GET /line","roles":["admin"],"part":{"list":{"over":"queue.entry","fields":["person.name","state"]}}}},"#;

fn shop(offer: &str) -> World {
    let rest = SHOP.replace("PERSON", PERSON).replace("JOIN", JOIN).replace(r#"["person.name","state"]"#, r#"{"who":"person.name","state":"state"}"#);
    World::new(&people(&format!(r#"{rest}"waitings":[{{"name":"queue","for":"sit","group":"input.show","give":{offer}}}]"#)))
}
fn line(w: &World, now: &str) -> String {
    let all = w.call(&format!("{now} GET /line"), "office", &[], "").1;
    all.items().iter().map(|e| format!("{}:{}", e.text_of("who"), e.text_of("state"))).collect::<Vec<_>>().join(" ")
}

#[test]
fn stock_is_never_sold_twice() {
    let w = shop(r#""at_once""#);
    let keys = join(&w, &["ana"]);
    w.expect("03-01T10:00 POST /items", "office", r#"{"name":"a","level":10}"#, 201, r#"{"id":1,"name":"a","level":10}"#);
    w.expect("03-01T10:00 POST /items", "office", r#"{"name":"b","level":100}"#, 201, r#"{"id":2,"name":"b","level":100}"#);
    // Half of them name the items in the other order: no deadlock, and nobody waits for ever.
    let one = [keys[0].as_str(); 12];
    let sold = std::thread::scope(|s| {
        let a = s.spawn(|| w.together("03-01T10:00 POST /orders", &one, r#"{"lines":[{"item":1,"n":1},{"item":2,"n":2}]}"#));
        let b = s.spawn(|| w.together("03-01T10:00 POST /orders", &one, r#"{"lines":[{"item":2,"n":1},{"item":1,"n":1},{"item":2,"n":1}]}"#));
        [a.join().unwrap(), b.join().unwrap()].concat()
    });
    let count = |status| sold.iter().filter(|x| x.0 == status).count();
    assert_eq!((count(201), count(409)), (10, 14), "{sold:?}");
    w.expect("03-01T10:00 GET /items", &keys[0], "", 200, "[0,80]");
    let id = sold.iter().find(|x| x.0 == 201).unwrap().1.get("id").unwrap().to_string();
    w.expect(&format!("03-01T10:01 POST /orders/{id}/off"), &keys[0], "", 200, r#""off""#);
    w.refused(&format!("03-01T10:01 POST /orders/{id}/off"), &keys[0], "", 409, "bad_state");
    w.expect("03-01T10:00 GET /items", &keys[0], "", 200, "[1,82]");
}

#[test]
fn a_place_that_is_left_goes_to_the_first_who_waits() {
    let w = shop(r#""at_once""#);
    let keys = join(&w, &["ana", "bo", "cy", "di"]);
    let k = |i: usize| keys[i].as_str();
    let sit = |i: usize| w.call("03-01T10:00 POST /seats", k(i), &[], r#"{"show":"s"}"#);
    assert_eq!((sit(0).0, sit(1).0, sit(2).0, sit(3).0), (201, 201, 202, 202));
    assert_eq!((sit(2).0, sit(2).1.text_of("error")), (409, "already_waiting"));
    w.refused("03-01T10:00 POST /seats", "office", r#"{"show":"s"}"#, 409, "bad_record");
    assert_eq!(line(&w, "03-01T10:00"), "cy:waiting di:waiting");
    w.expect("03-01T10:05 POST /seats/1/leave", k(0), "", 200, r#""free""#);
    assert_eq!(line(&w, "03-01T10:05"), "cy:given di:waiting");
    // Many at once leave and come; there are never more than two.
    w.together("03-01T10:06 POST /seats", &[k(0), k(1), k(0), k(1)], r#"{"show":"s"}"#);
    assert_eq!(w.sql("SELECT count(*) FROM engine.\"Seat\" WHERE state = 'held'"), "2");
    // Every accepted write left one line: 4 persons, 2 seats, 2 places, 1 left, 1 given, 1 place of ana, 1 of bo.
    assert_eq!(w.sql("SELECT string_agg(action || ' ' || n, ',' ORDER BY action) FROM (SELECT action, count(*) AS n FROM engine.history GROUP BY action) x"), "join 4,leave 1,sit 7");
}

#[test]
fn an_offer_holds_the_place_until_it_lapses() {
    let w = shop(r#"{"offer":"1h"}"#);
    let keys = join(&w, &["ana", "bo", "cy", "di", "ed"]);
    let k = |i: usize| keys[i].as_str();
    let sit = |now: &str, i: usize| w.call(&format!("{now} POST /seats"), k(i), &[], r#"{"show":"s"}"#).0;
    assert_eq!((sit("03-01T10:00", 0), sit("03-01T10:00", 1), sit("03-01T10:00", 2), sit("03-01T10:00", 3)), (201, 201, 202, 202));
    w.expect("03-01T10:00 POST /seats/1/leave", k(0), "", 200, r#""free""#);
    assert_eq!(line(&w, "03-01T10:01"), "cy:offered di:waiting");
    // The free place is held for cy: ed has to wait.
    assert_eq!(sit("03-01T10:02", 4), 202);
    // At eleven the offer lapses and di gets one.
    assert_eq!(line(&w, "03-01T10:59"), "cy:offered di:waiting ed:waiting");
    assert_eq!(line(&w, "03-01T11:00"), "cy:lapsed di:offered ed:waiting");
    assert_eq!(sit("03-01T11:30", 3), 201);
    assert_eq!(line(&w, "03-01T13:00"), "cy:lapsed di:given ed:waiting");
    // cy can wait again.
    assert_eq!(sit("03-01T13:00", 2), 202);
    // An offer in one group does not touch another group.
    assert_eq!(w.call("03-01T13:00 POST /seats", k(4), &[], r#"{"show":"other"}"#).0, 201);
}

#[test]
fn wrong_codes_are_counted_once_each() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"UTC","records":{"Box":{"fields":{"n":{"type":"int","default":0},"code":{"type":"text"}}}},
        "codes":[{"field":"Box.code","make_on":["add"],"length":6,"alphabet":"digits","check":{"action":"open","input":"code"},"max_wrong":3,"lock":"1h"}],
        "actions":{"add":{"route":"POST /b","target":{"type":"Box","mode":"create"}},
          "open":{"route":"POST /b/{id}/open","target":{"type":"Box","mode":"change"},"input":{"code":{"type":"text"}},"set":{"n":"rec.n + 1"},"answer":"n"}}}"#,
    );
    let code = w.call("03-01T10:00 POST /b", "", &[], "").1.text_of("code").to_string();
    assert_eq!(code.len(), 6);
    let tries = w.together("03-01T10:00 POST /b/1/open", &[""; 12], r#"{"code":"no"}"#);
    let count = |word: &str| tries.iter().filter(|t| t.1.text_of("error") == word).count();
    assert_eq!((count("wrong_code"), count("code_locked")), (3, 9), "{tries:?}");
    let right = format!(r#"{{"code":"{code}"}}"#);
    w.refused("03-01T10:59 POST /b/1/open", "", &right, 409, "code_locked");
    w.refused("03-01T11:00 POST /b/1/open", "", r#"{"code":"no"}"#, 409, "wrong_code");
    w.expect("03-01T11:00 POST /b/1/open", "", &right, 200, "1");
    for _ in 0..2 {
        w.refused("03-01T11:00 POST /b/1/open", "", "{}", 409, "wrong_code");
    }
    w.expect("03-01T11:00 POST /b/1/open", "", &right, 200, "2");
}

#[test]
fn equal_calls_at_once_run_once() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"UTC","records":{"N":{"fields":{"n":{"type":"decimal"},"number":{"type":"int","number":{}}}}},"repeat_keys":[{"actions":["add"],"keep":"1d"}],
        "actions":{"add":{"route":"POST /n","target":{"type":"N","mode":"create"},"input":{"n":{}}}}}"#,
    );
    let send = |now: &str, body: &str| w.call(&format!("{now} POST /n"), "", &[("idempotency-key", "x")], body);
    let all: Vec<_> = std::thread::scope(|s| {
        let all: Vec<_> = (0..10).map(|_| s.spawn(|| send("03-01T10:00", r#"{"n":1.50}"#))).collect();
        all.into_iter().map(|t| t.join().unwrap()).collect()
    });
    assert!(all.iter().all(|x| *x == all[0] && x.0 == 201), "{all:?}");
    assert_eq!(send("03-01T10:00", r#"{"n":1.5}"#), all[0]);
    assert_eq!(send("03-01T10:00", r#"{"n":1.5,"m":1}"#).1.text_of("error"), "repeat_differs");
    assert_eq!(send("03-02T09:59", r#"{"n":2}"#).0, 409);
    assert_eq!(send("03-02T10:00", r#"{"n":2}"#).1.get("number").unwrap().to_string(), "2");
    // Numbers without holes, whoever is faster.
    w.together("03-02T10:00 POST /n", &[""; 16], "{}");
    assert_eq!(w.sql("SELECT count(DISTINCT number) || ' ' || max(number) FROM engine.\"N\""), "18 18");
}

#[test]
fn a_series_leaves_out_what_does_not_fit() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"Europe/Madrid","records":{
          "Room":{"fields":{"name":{"type":"text"}}},
          "Holiday":{"fields":{"day":{"type":"day","required":true},"open":{"type":"time"},"close":{"type":"time"}}},
          "Course":{"fields":{"start":{"type":"day","required":true},"n":{"type":"int"},"price":{"type":"money"}}},
          "Lesson":{"fields":{"course":{"type":"ref","to":"Course"},"room":{"type":"ref","to":"Room"},"day":{"type":"day","required":true},"until":{"type":"day"},"label":{"type":"text"}}}},
        "calendars":{"school":{"week":{"mon-fri":["09:00-17:00"]},"exceptions":{"type":"Holiday","day":"day","open":"open","close":"close"}}},
        "intervals":[{"type":"Lesson","resource":"room","from":"day","to":"until"}],
        "uniques":[{"type":"Lesson","fields":["label"]}],
        "calcs":[{"name":"price","steps":[{"start":"input.price"},{"round":"down"}]}],
        "receivables":[{"name":"fee","of":"Course","kinds":["part"],"apply":"oldest_first"}],
        "series":[
          {"on":"start","every":{"unit":"week","weekdays":["mon","wed"]},"first":"input.start","count":"input.n","calendar":"school","past":"skip","on_conflict":"skip",
            "creates":{"type":"Lesson","fields":{"course":"new.id","room":"input.room","day":"period","until":"period + 1d","label":"input.label"}}},
          {"on":"start","every":{"unit":"month"},"first":"input.start","count":"3","leftover_to":"first","amount":{"split":"price"},"creates":{"charge":"fee","debtor":"new.id","kind":"part"}}],
        "actions":{
          "room":{"route":"POST /rooms","target":{"type":"Room","mode":"create"},"input":{"name":{}}},
          "rest":{"route":"POST /holidays","target":{"type":"Holiday","mode":"create"},"input":{"day":{},"open":{},"close":{}}},
          "lesson":{"route":"POST /lessons","target":{"type":"Lesson","mode":"create"},"input":{"day":{},"until":{},"room":{}}},
          "start":{"route":"POST /courses","target":{"type":"Course","mode":"create"},"input":{"start":{},"n":{},"price":{},"room":{"type":"ref","to":"Room"},"label":{"type":"text"}},"answer":"id"}},
        "views":{"lessons":{"route":"GET /courses/{id}","params":{"id":{"type":"ref","to":"Course"}},"parts":{
          "days":{"list":{"over":"Lesson","where":"row.course = input.id","sort":["day"],"fields":"day"}},
          "parts":{"list":{"over":"fee.charge","where":"row.debtor = input.id","sort":["due desc"],"fields":{"amount":"amount","due":"due","period":"period"}}}}}}}"#,
    );
    w.call("03-01T10:00 POST /rooms", "", &[], r#"{"name":"r"}"#);
    // Monday the 8th has only an exception that opens nothing. The 10th is taken from the 9th to the 10th, included.
    w.expect("03-01T10:00 POST /holidays", "", r#"{"day":"2027-03-08","open":"2027-03-08T09:00:00Z"}"#, 201, r#"{"id":1,"day":"2027-03-08","open":"2027-03-08T09:00:00Z","close":null}"#);
    assert_eq!(w.call("03-01T10:00 POST /lessons", "", &[], r#"{"day":"2027-03-09","until":"2027-03-11","room":1}"#).0, 201);
    let start = r#"{"start":"2027-03-03","n":6,"price":1000,"room":1}"#;
    w.expect("03-04T10:00 POST /courses", "", start, 201, "1");
    // Periods: 3 (past), 8 (closed), 10 (no room), 15, 17, 22.
    w.expect(
        "03-04T10:00 GET /courses/1", "", "", 200,
        r#"{"days":["2027-03-15","2027-03-17","2027-03-22"],"parts":[{"amount":333,"due":"2027-05-03","period":"2027-05-03"},{"amount":333,"due":"2027-04-03","period":"2027-04-03"},{"amount":334,"due":"2027-03-03","period":"2027-03-03"}]}"#,
    );
    // With a label all lessons are equal: only the first one stays.
    w.expect("03-04T10:00 POST /courses", "", r#"{"start":"2027-04-05","n":3,"price":2,"room":1,"label":"x"}"#, 201, "2");
    w.expect(
        "03-04T10:00 GET /courses/2", "", "", 200,
        r#"{"days":["2027-04-05"],"parts":[{"amount":0,"due":"2027-06-05","period":"2027-06-05"},{"amount":0,"due":"2027-05-05","period":"2027-05-05"},{"amount":2,"due":"2027-04-05","period":"2027-04-05"}]}"#,
    );
    w.refused("03-04T10:00 POST /courses", "", r#"{"start":"2027-04-05","n":1001,"price":2}"#, 409, "too_many");
    w.refused("03-04T10:00 POST /courses", "", r#"{"start":"2027-04-05","n":1,"price":-2}"#, 409, "bad_amount");
    w.refused("03-04T10:00 POST /courses", "", r#"{"start":"2027-04-05","n":1}"#, 409, "no_value");
    w.refused("03-04T10:00 POST /courses", "", r#"{"start":"2027-04-05","price":1}"#, 409, "no_value");
    w.refused("03-04T10:00 GET /courses/9", "", "", 404, "unknown_ref");
}

#[test]
fn the_clock_moves_records_in_the_order_of_their_instants() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"UTC","records":{
          "Lamp":{"fields":{"name":{"type":"text"},"at":{"type":"time"},"log":{"type":"int","default":0},"last":{"type":"time"}}},
          "Line":{"fields":{"lamp":{"type":"ref","to":"Lamp"},"what":{"type":"text"},"at":{"type":"time"},"role":{"type":"text"}}}},
        "lifecycles":[{"field":"Lamp.state","states":["off","on","dead"],"initial":"off","moves":[{"action":"kill","from":["off","on"],"to":"dead"}],
          "timed":[{"from":["off"],"at":"row.at","to":"on"},{"from":["on"],"at":"row.last + 10min","to":"off"}]}],
        "derived":[{"field":"Lamp.last","value":"now","worked_out":{"on":[{"timed":"Lamp.state","to":["on"]}]}}],
        "tallies":[{"name":"dead","over":"Lamp","where":"row.state = 'dead'","fn":"count"}],
        "follow_ons":[{"after":{"timed":"Lamp.state"},"do":[{"create":{"type":"Line","fields":{"lamp":"new.id","what":"new.name","at":"now","role":"if(actor.role is null, 'clock', 'person')"}}}]},
          {"after":{"timed":"Lamp.state","to":["on"]},"when":"new.name = 'c'","each":{"type":"Lamp","where":"row.state = 'dead'"},"do":[{"move":{"to":"off"}}]}],
        "actions":{"add":{"route":"POST /lamps","target":{"type":"Lamp","mode":"create"},"input":{"name":{},"at":{}},"answer":"state"},
          "kill":{"route":"POST /lamps/{id}/kill","target":{"type":"Lamp","mode":"change"},"answer":"state"}},
        "views":{"lines":{"route":"GET /lines","part":{"list":{"over":"Line","fields":{"what":"what","at":"at","role":"role"}}}},
          "lamps":{"route":"GET /lamps","part":{"list":{"over":"Lamp","fields":"state"}}}}}"#,
    );
    let add = |name: &str, at: &str| w.expect("03-01T09:00 POST /lamps", "", &format!(r#"{{"name":"{name}","at":"2027-03-01T{at}:00Z"}}"#), 201, r#""off""#);
    add("a", "10:00");
    add("b", "09:30");
    // Both are due, b first. Then each is due to go off ten minutes later, and on again: `at` is still in the past.
    // The second round of the circle waits for the next call.
    let line = |what: &str, at: &str| format!(r#"{{"what":"{what}","at":"2027-03-01T{at}:00Z","role":"clock"}}"#);
    w.expect("03-01T10:05 GET /lines", "", "", 200, &format!("[{},{},{}]", line("b", "09:30"), line("b", "09:40"), line("a", "10:00")));
    w.expect("03-01T10:05 GET /lamps", "", "", 200, r#"["on","off"]"#);
    w.expect("03-01T10:05 POST /lamps/1/kill", "", "", 200, r#""dead""#);
    // c would wake a, but `dead` is final: this move is refused each time, and everything else goes on.
    add("c", "10:06");
    w.expect("03-01T10:06 GET /lamps", "", "", 200, r#"["dead","off","off"]"#);
    w.expect("03-01T10:07 POST /lamps/2/kill", "", "", 200, r#""dead""#);
    w.expect("03-01T10:07 GET /lamps", "", "", 200, r#"["dead","dead","off"]"#);
}

#[test]
fn replace_and_upsert_find_or_create() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"UTC","records":{"Vote":{"fields":{"poll":{"type":"text","required":true,"clean":["trim","upper"]},"who":{"type":"int","required":true},
            "choice":{"type":"text","required":true},"note":{"type":"text","default":"none"},"n":{"type":"int","default":1}}}},
        "uniques":[{"type":"Vote","fields":["poll","who"]}],
        "lifecycles":[{"field":"Vote.state","states":["cast","changed"],"initial":"cast","moves":[{"action":"put","from":["none"],"to":"cast"},{"action":"put","from":["cast","changed"],"to":"changed","max_times":2}]}],
        "actions":{
          "put":{"route":"PUT /polls/{poll}/{who}","target":{"type":"Vote","mode":"replace","find":{"poll":"input.poll","who":"input.who"}},"input":{"poll":{},"who":{},"choice":{},"note":{}},"set":{"n":"rec.n + 1"}},
          "patch":{"route":"PATCH /polls/{poll}/{who}","target":{"type":"Vote","mode":"upsert","find":{"poll":"input.poll","who":"input.who"}},"input":{"poll":{},"who":{},"choice":{},"note":{}}}}}"#,
    );
    let vote = |choice: &str, note: &str, n: &str, state: &str| format!(r#"{{"id":"*","poll":"P 1","who":7,"choice":"{choice}","note":{note},"n":{n},"state":"{state}"}}"#);
    w.expect("03-01T10:00 PUT /polls/%20p%201/7", "", r#"{"choice":"a","note":"x"}"#, 200, &vote("a", "\"x\"", "null", "cast"));
    w.expect("03-01T10:00 PUT /polls/P%201/7", "", r#"{"choice":"b"}"#, 200, &vote("b", "\"none\"", "null", "changed"));
    w.expect("03-01T10:00 PATCH /polls/P%201/7", "", r#"{"note":null}"#, 200, &vote("b", "null", "null", "changed"));
    w.expect("03-01T10:00 PATCH /polls/P%201/7", "", "{}", 200, &vote("b", "null", "null", "changed"));
    w.refused("03-01T10:00 PATCH /polls/P%201/7", "", r#"{"choice":null}"#, 400, "bad_input");
    w.refused("03-01T10:00 PATCH /polls/P%201/8", "", "{}", 400, "bad_input");
    w.refused("03-01T10:00 PATCH /polls/P%201/x", "", "{}", 400, "bad_input");
    w.refused("03-01T10:00 PUT /polls/P%201/7", "", "{}", 400, "bad_input");
    assert_eq!(w.call("03-01T10:00 PUT /polls/P%201/7", "", &[], r#"{"choice":"c"}"#).0, 200);
    w.refused("03-01T10:00 PUT /polls/P%201/7", "", r#"{"choice":"d"}"#, 409, "too_many_times");
    w.expect("03-01T10:00 PATCH /polls/q/7", "", r#"{"choice":"z"}"#, 200, r#"{"id":"*","poll":"Q","who":7,"choice":"z","note":"none","n":1,"state":"cast"}"#);
    // Ten first votes at the same moment make one record.
    assert!(w.together("03-01T10:00 PATCH /polls/r/1", &[""; 10], r#"{"choice":"z"}"#).iter().all(|x| x.0 == 200));
    assert_eq!(w.sql("SELECT count(*) FROM engine.\"Vote\""), "3");
}

#[test]
fn units_and_the_clock_of_the_input() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"Europe/Madrid","records":{
          "Van":{"fields":{"name":{"type":"text"},"size":{"type":"int"},"out":{"type":"bool","default":false}}},
          "Trip":{"fields":{"van":{"type":"ref","to":"Van"},"from":{"type":"time","required":true},"to":{"type":"time"},"size":{"type":"int"},"day":{"type":"day"}}}},
        "lifecycles":[{"field":"Trip.state","states":["asked","kept","done"],"initial":"asked","moves":[{"action":"keep","from":["asked"],"to":"kept"},{"action":"end","from":["kept"],"to":"done"}]}],
        "assigns":[{"type":"Trip","into":"van","pool":{"type":"Van","where":"row.size >= new.size and row.out = false"},"order":["size","name desc"],
          "keep":{"states":["kept"],"from":"from","to":"to"},"actions":["keep"],"none_free":"leave_null"}],
        "actions":{
          "van":{"route":"POST /vans","target":{"type":"Van","mode":"create"},"input":{"name":{},"size":{}},"answer":"id"},
          "ask":{"route":"POST /trips","target":{"type":"Trip","mode":"create"},"input":{"from":{},"to":{},"size":{}},"answer":"id"},
          "keep":{"route":"POST /trips/{id}/keep","target":{"type":"Trip","mode":"change"},"answer":"van.name"},
          "end":{"route":"POST /trips/{id}/end","target":{"type":"Trip","mode":"change"},"input":{"at":{"type":"time","required":true}},"clock":{"input":"at","in_order":true},"set":{"to":"now","day":"today"},
             "answer":{"to":"to","day":"day","van":"van.name"}},
          "note":{"route":"POST /trips/{id}/note","target":{"type":"Trip","mode":"change"},"input":{"on":{"type":"day","required":true}},"clock":{"input":"on","in_order":true},"set":{"day":"today"},"answer":"day"}}}"#,
    );
    for v in [r#"{"name":"a","size":3}"#, r#"{"name":"b","size":3}"#, r#"{"name":"c","size":9}"#] {
        w.call("03-01T10:00 POST /vans", "", &[], v);
    }
    let ask = |from: &str, to: &str| {
        let id = w.call("03-01T10:00 POST /trips", "", &[], &format!(r#"{{"from":"2027-03-02T{from}:00Z","to":{to},"size":2}}"#)).1;
        w.call(&format!("03-01T10:00 POST /trips/{id}/keep"), "", &[], "").1.to_string()
    };
    assert_eq!(ask("10:00", r#""2027-03-02T12:00:00Z""#), r#""b""#); // size 3 first, then the name that comes last
    assert_eq!(ask("11:59", "null"), r#""a""#);
    assert_eq!(ask("12:00", r#""2027-03-02T13:00:00Z""#), r#""b""#); // b is free from twelve on
    assert_eq!(ask("12:30", "null"), r#""c""#);
    assert_eq!(ask("12:30", "null"), "null");
    w.refused("03-01T10:00 POST /trips/1/note", "", r#"{"on":null}"#, 400, "bad_input");
    w.expect("03-01T10:00 POST /trips/1/note", "", r#"{"on":"2027-02-20"}"#, 200, r#""2027-02-20""#);
    w.refused("03-01T10:00 POST /trips/1/end", "", r#"{"at":"2027-02-19T22:59:59Z"}"#, 409, "out_of_order");
    // One hour before midnight in UTC is the next day in Madrid.
    w.expect("03-01T10:00 POST /trips/1/end", "", r#"{"at":"2027-03-02T23:00:00Z"}"#, 200, r#"{"to":"2027-03-02T23:00:00Z","day":"2027-03-03","van":"b"}"#);
    w.expect("03-01T10:00 POST /trips/1/note", "", r#"{"on":"2027-03-03"}"#, 200, r#""2027-03-03""#);
    w.refused("03-01T10:00 POST /trips/1/note", "", r#"{"on":"2027-03-02"}"#, 409, "out_of_order");
}

#[test]
fn money_and_places_hold_when_many_come_at_once() {
    let w = World::new(
        r#"{"norm":1,"name":"t","timezone":"UTC","records":{
          "Card":{"fields":{"name":{"type":"text"}}},"Hall":{"fields":{"seats":{"type":"int","required":true}}},"Desk":{"fields":{"name":{"type":"text"}}},
          "Stay":{"fields":{"card":{"type":"ref","to":"Card"},"hall":{"type":"ref","to":"Hall"},"desk":{"type":"ref","to":"Desk"},"n":{"type":"int","min":1},"from":{"type":"time"},"to":{"type":"time"}}},
          "Bill":{"fields":{"card":{"type":"ref","to":"Card","required":true}}},
          "Pay":{"fields":{"cents":{"type":"money","required":true}}}},
        "intervals":[{"type":"Stay","resource":"hall","from":"from","to":"to","amount":"row.n","capacity":"row.seats"},{"type":"Stay","resource":"desk","from":"from","to":"to"}],
        "balances":[{"name":"credit","of":"Card","unit":"count","opening":"10","entries":[{"on":{"action":"stay"},"holder":"new.card","amount":"0 - new.n","when":"new.card is not null"}]}],
        "receivables":[{"name":"bills","of":"Card","kinds":["x"],"apply":"named","charges":[{"on":{"action":"bill"},"debtor":"new.card","amount":"100","due":"today","kind":"x"}],
          "payments":{"on":"pay","amount":"new.cents","date":"today","charge":"input.charge"}}],
        "actions":{
          "card":{"route":"POST /cards","target":{"type":"Card","mode":"create"},"answer":"id"},
          "hall":{"route":"POST /halls","target":{"type":"Hall","mode":"create"},"input":{"seats":{}},"answer":"id"},
          "desk":{"route":"POST /desks","target":{"type":"Desk","mode":"create"},"answer":"id"},
          "stay":{"route":"POST /stays","target":{"type":"Stay","mode":"create"},"input":{"card":{},"hall":{},"desk":{},"n":{},"from":{},"to":{}},"answer":"id"},
          "bill":{"route":"POST /bills","target":{"type":"Bill","mode":"create"},"input":{"card":{}},"answer":"id"},
          "pay":{"route":"POST /pays","target":{"type":"Pay","mode":"create"},"input":{"cents":{},"charge":{"type":"ref","to":"bills.charge","required":true}},"answer":"id"}},
        "views":{"card":{"route":"GET /cards/{id}","params":{"id":{"type":"ref","to":"Card"}},"part":{"one":{"type":"Card","find":{"id":"input.id"},"fields":{"id":"id"}}}}}}"#,
    );
    for (route, body) in [("cards", "{}"), ("cards", "{}"), ("halls", r#"{"seats":7}"#), ("desks", "{}"), ("bills", r#"{"card":1}"#)] {
        assert_eq!(w.call(&format!("03-01T10:00 POST /{route}"), "", &[], body).0, 201, "{route}");
    }
    let count = |all: &[(u16, Json)], word: &str| all.iter().filter(|x| x.0 == 201 && word == "yes" || x.1.str_of("error") == Some(word)).count();
    // Ten credits, two at a time.
    let all = w.together("03-01T10:00 POST /stays", &[""; 12], r#"{"card":1,"n":2}"#);
    assert_eq!((count(&all, "yes"), all.len()), (5, 12), "{all:?}");
    assert_eq!(w.sql("SELECT sum(amount) FROM engine.balance_0 WHERE holder = 1"), "0");
    // Seven seats, two at a time.
    let all = w.together("03-01T10:00 POST /stays", &[""; 12], r#"{"hall":1,"n":2,"from":"2027-03-02T10:00:00Z","to":"2027-03-02T11:00:00Z"}"#);
    assert_eq!(count(&all, "yes"), 3, "{all:?}");
    // One desk, stretches that touch only at their ends and others that cross.
    let all = std::thread::scope(|s| {
        let all: Vec<_> = (0..12).map(|i| s.spawn({
            let w = &w;
            move || w.call("03-01T10:00 POST /stays", "", &[], &format!(r#"{{"desk":1,"n":1,"from":"2027-03-02T{:02}:00:00Z","to":"2027-03-02T{:02}:00:00Z"}}"#, i % 6, i % 6 + 1))
        })).collect();
        all.into_iter().map(|t| t.join().unwrap()).collect::<Vec<_>>()
    });
    assert_eq!(count(&all, "yes"), 6, "{all:?}");
    // A charge of 100 cannot be paid with more.
    let all = w.together("03-01T10:00 POST /pays", &[""; 9], r#"{"cents":30,"charge":1}"#);
    assert_eq!((count(&all, "yes"), count(&all, "overpaid")), (3, 6), "{all:?}");
}
