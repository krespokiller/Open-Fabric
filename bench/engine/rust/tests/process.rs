//! The engine as a process: exit codes, signals, a second start, and what arrives on the wire (§1, §2).
//! Needs a PostgreSQL (`TEST_DATABASE_URL`) and the programs `psql` and `kill`.

use std::io::{Read, Write};
use std::net::TcpStream;
use std::path::PathBuf;
use std::process::{Child, Command, Output, Stdio};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

const SHEET: &str = r#"{"norm":1,"name":"t","timezone":"UTC","records":{"N":{"fields":{"n":{"type":"int"},"t":{"type":"text","length":{"max":1000000}}}}},
  "actions":{"add":{"route":"POST /n","target":{"type":"N","mode":"create"},"input":{"n":{},"t":{}},"answer":"n"}},
  "views":{"all":{"route":"GET /n","part":{"list":{"over":"N","fields":"n"}}}}}"#;
const ACTOR: &str = r#""actor":{"type":"P","role":"p","admin_key":"OFFICE_KEY"},"records":{"P":{"fields":{"x":{"type":"int"}}},"#;

static TURN: Mutex<()> = Mutex::new(());

fn admin_url() -> String {
    std::env::var("TEST_DATABASE_URL").unwrap_or_else(|_| "postgres://postgres@127.0.0.1:55433/postgres".into())
}

/// A database, a folder with a sheet and a port.
struct Place {
    db: String,
    folder: PathBuf,
    port: u16,
    _turn: MutexGuard<'static, ()>,
}

impl Place {
    fn new(name: &str) -> Place {
        let turn = TURN.lock().unwrap_or_else(PoisonError::into_inner);
        let db = format!("rust_process_{}_{name}", std::process::id());
        let folder = PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(&db);
        std::fs::create_dir_all(&folder).unwrap();
        let port = std::env::var("TEST_PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8131);
        let place = Place { db, folder, port, _turn: turn };
        place.psql(&admin_url(), &format!("CREATE DATABASE {}", place.db));
        place.sheet(SHEET);
        place
    }
    fn url(&self) -> String {
let admin = admin_url();
        format!("{}/{}", admin.rsplit_once('/').unwrap().0, self.db)
    }
    fn psql(&self, url: &str, sql: &str) -> String {
        let out = Command::new("psql").args([url, "-qAt", "-c", sql]).output().unwrap();
        assert!(out.status.success(), "{}", String::from_utf8_lossy(&out.stderr));
        String::from_utf8(out.stdout).unwrap().trim().into()
    }
    fn sheet(&self, text: &str) {
        std::fs::write(self.folder.join("order.json"), text).unwrap();
    }
    fn command(&self) -> Command {
        let mut c = Command::new(env!("CARGO_BIN_EXE_engine"));
        c.current_dir(&self.folder).env("DATABASE_URL", self.url()).env("PORT", self.port.to_string()).env("ENGINE_TEST_CLOCK", "on");
        c.env_remove("ORDER_FILE").stderr(Stdio::piped());
        c
    }
    /// Runs an engine that is expected to end by itself.
    fn ends(&self, change: impl FnOnce(&mut Command)) -> (i32, String) {
        let mut c = self.command();
        change(&mut c);
        let Output { status, stderr, .. } = c.output().unwrap();
        (status.code().unwrap_or(-1), String::from_utf8(stderr).unwrap())
    }
    fn start(&self, change: impl FnOnce(&mut Command)) -> Running<'_> {
        let mut c = self.command();
        change(&mut c);
        let child = c.stderr(Stdio::null()).spawn().unwrap();
        let running = Running { child, place: self };
        let until = Instant::now() + Duration::from_secs(20);
        while TcpStream::connect(("127.0.0.1", self.port)).is_err() {
            assert!(Instant::now() < until, "the engine does not start");
            std::thread::sleep(Duration::from_millis(20));
        }
        running
    }
}
impl Drop for Place {
    fn drop(&mut self) {
        let _ = Command::new("psql").args([&admin_url(), "-qAt", "-c", &format!("DROP DATABASE IF EXISTS {} WITH (FORCE)", self.db)]).status();
        let _ = std::fs::remove_dir_all(&self.folder);
    }
}

struct Running<'p> {
    child: Child,
    place: &'p Place,
}
impl Running<'_> {
    fn connect(&self) -> TcpStream {
        let s = TcpStream::connect(("127.0.0.1", self.place.port)).unwrap();
        s.set_read_timeout(Some(Duration::from_secs(15))).unwrap();
        s
    }
    /// Sends bytes and reads until the engine closes the connection.
    fn raw(&self, bytes: &[u8]) -> String {
        let mut s = self.connect();
        s.write_all(bytes).unwrap();
        let mut all = Vec::new();
        let _ = s.read_to_end(&mut all);
        String::from_utf8_lossy(&all).into()
    }
    /// Status and body.
    fn send(&self, line: &str, headers: &str, body: &str) -> (u16, String) {
        let answer = self.raw(format!("{line} HTTP/1.1\r\nHost: x\r\nConnection: close\r\nContent-Length: {}\r\n{headers}\r\n{body}", body.len()).as_bytes());
        let (head, body) = answer.split_once("\r\n\r\n").unwrap_or((&answer, ""));
        (head.split(' ').nth(1).and_then(|s| s.parse().ok()).unwrap_or(0), body.into())
    }
    fn stop(mut self) -> i32 {
        Command::new("kill").args(["-TERM", &self.child.id().to_string()]).status().unwrap();
        self.child.wait().unwrap().code().unwrap_or(-1)
    }
}
impl Drop for Running<'_> {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[test]
fn faults_of_the_environment_and_the_sheet_end_with_2() {
    let p = Place::new("env");
    let codes = |change: &dyn Fn(&mut Command)| {
        let (code, text) = p.ends(change);
        let all: Vec<&str> = text.lines().filter_map(|l| l.strip_prefix("{\"load\":\"")?.split('"').next()).collect();
        format!("{code} {}", all.join(","))
    };
    for (name, value) in [("ENGINE_TEST_CLOCK", "On"), ("PORT", "0"), ("PORT", "65536"), ("PORT", "+80"), ("DATABASE_URL", "mysql://x"), ("DATABASE_URL", "")] {
        assert_eq!(codes(&|c| { c.env(name, value); }), "2 sheet_env", "{name}={value}");
    }
    assert_eq!(codes(&|c| { c.env("ORDER_FILE", "nothing.json"); }), "2 sheet_file");
    p.sheet("{");
    assert_eq!(codes(&|_| ()), "2 sheet_json");
    p.sheet(&SHEET.replace(r#""records":{"#, ACTOR));
    assert_eq!(codes(&|_| ()), "2 sheet_env");
    for key in ["short", &"k".repeat(201), "with a space in the key", "ñññññññññññññññññ"] {
        assert_eq!(codes(&|c| { c.env("OFFICE_KEY", key); }), "2 sheet_env", "{key}");
    }
    // The second group comes before the third, and a fault of the environment is of the second.
    p.sheet(&SHEET.replace("UTC", "Mars/Base").replace("\"answer\":\"n\"", "\"answer\":\"z\""));
    assert_eq!(codes(&|c| { c.env("PORT", "x"); }), "2 bad_zone,sheet_env");
    assert_eq!(p.psql(&p.url(), "SELECT count(*) FROM pg_namespace WHERE nspname = 'engine'"), "0");
}

#[test]
fn a_second_start_finds_the_data_and_only_its_own_sheet() {
    let p = Place::new("again");
    let e = p.start(|_| ());
    assert_eq!(e.send("POST /n", "", r#"{"n":5}"#), (201, "5".into()));
    // Two engines on one database.
    let second = Place { db: p.db.clone(), folder: p.folder.join("second"), port: p.port + 1, _turn: Mutex::lock(Box::leak(Box::new(Mutex::new(())))).unwrap() };
    std::fs::create_dir_all(&second.folder).unwrap();
    // The same sheet with other white space, another order of keys and a number written in another way.
    second.sheet(&SHEET.replace("\"norm\":1,\"name\":\"t\"", "\n\"name\" : \"t\", \"norm\" : 1.0"));
    let f = second.start(|_| ());
    assert_eq!(f.send("GET /n", "", ""), (200, "[5]".into()));
    assert_eq!(f.stop(), 0);
    assert_eq!(e.stop(), 0);
    std::mem::forget(second); // its database is that of `p`

    p.sheet(&SHEET.replace("\"name\":\"t\"", "\"name\":\"u\""));
    assert_eq!(p.ends(|_| ()).0, 3);
    p.sheet(SHEET);
    let e = p.start(|_| ());
    assert_eq!(e.send("GET /n", "", ""), (200, "[5]".into()));
    assert_eq!(e.stop(), 0);
    p.psql(&p.url(), "DROP SCHEMA engine CASCADE; CREATE SCHEMA engine");
    assert_eq!(p.ends(|_| ()).0, 3);
    assert_eq!(p.psql(&p.url(), "SELECT count(*) FROM pg_class WHERE relnamespace = 'engine'::regnamespace"), "0");
}

#[test]
fn what_arrives_on_the_wire() {
    let p = Place::new("wire");
    let e = p.start(|_| ());
    let is = |got: (u16, String), status: u16, code: &str| assert_eq!(got, (status, format!("{{\"error\":\"{code}\",\"message\":\"{code}\"}}")));
    assert_eq!(e.send("GET /health", "", ""), (200, r#"{"status":"ok"}"#.into()));
    is(e.send("GET /health", "X-Engine-Now: soon\r\n", ""), 400, "bad_clock");
    is(e.send("GET /n", "X-Engine-Now: 2027-01-01T00:00:00Z\r\nx-engine-now: 2027-01-01T00:00:00Z\r\n", ""), 400, "bad_clock");
    is(e.send("GET /%zz", "", ""), 400, "bad_request");
    is(e.send(&format!("GET /n?{}", "a".repeat(8192)), "", ""), 400, "bad_request");
    is(e.send("GET /N", "", ""), 404, "no_route");
    is(e.send("GET /n/", "", ""), 404, "no_route");
    is(e.send("PUT /n", "", ""), 405, "no_method");
    is(e.send("PATCH /health", "", ""), 405, "no_method");
    is(e.send("POST /n", "", "[]"), 400, "bad_input");
    is(e.send("POST /n", "", "{\"n\":1,\"n\":1}"), 400, "bad_json");
    is(e.send("POST /n", "", &"[".repeat(1_000_000)), 400, "bad_json");
    assert!(e.raw(b"POST /n HTTP/1.1\r\nHost: x\r\nContent-Length: nine\r\n\r\n").starts_with("HTTP/1.1 400"));

    // The largest body that is legal, and one byte more, also without a length in the header.
    let body = |n: usize| format!("{{\"n\":1{}}}", " ".repeat(n - 7));
    assert_eq!(e.send("POST /n", "", &body(1_048_576)).0, 201);
    is(e.send("POST /n", "", &body(1_048_577)), 413, "too_large");
    is(e.send("POST /n", "", &body(12_000_000)), 413, "too_large");
    let chunked = format!("POST /n HTTP/1.1\r\nHost: x\r\nTransfer-Encoding: chunked\r\n\r\n{:x}\r\n{}\r\n0\r\n\r\n", 2_000_000, "a".repeat(2_000_000));
    assert!(e.raw(chunked.as_bytes()).starts_with("HTTP/1.1 413"));

    // A request that does not arrive: closed without an answer after ten seconds, half a head as well as half a body.
    let began = Instant::now();
    let halves: [&[u8]; 2] = [b"POST /n HTTP/1.1\r\nHo", b"POST /n HTTP/1.1\r\nHost: x\r\nContent-Length: 10\r\n\r\n{"];
    let got: Vec<String> = std::thread::scope(|s| halves.map(|h| s.spawn(|| e.raw(h))).into_iter().map(|t| t.join().unwrap()).collect());
    assert_eq!(got, ["", ""]);
    assert!((9..14).contains(&began.elapsed().as_secs()));
    assert_eq!(e.stop(), 0);

    let e = p.start(|c| { c.env("ENGINE_TEST_CLOCK", ""); });
    is(e.send("GET /health", "X-Engine-Now: 2027-01-01T00:00:00Z\r\n", ""), 400, "test_clock_off");
    assert_eq!(e.send("GET /n", "", ""), (200, "[1]".into()));
}

#[test]
fn a_call_in_progress_ends_before_the_engine_does() {
    let p = Place::new("stop");
    let e = p.start(|_| ());
    // Somebody holds the table for a second and a half: the call has to wait for it.
    let (url, sql) = (p.url(), "BEGIN; LOCK TABLE engine.\"N\"; SELECT pg_sleep(1.5); COMMIT");
    let mut lock = Command::new("psql").args([&url, "-qAt", "-c", sql]).stdout(Stdio::null()).spawn().unwrap();
    std::thread::sleep(Duration::from_millis(500));
    let mut s = e.connect();
    s.write_all(b"POST /n HTTP/1.1\r\nHost: x\r\nContent-Length: 7\r\n\r\n{\"n\":8}").unwrap();
    std::thread::sleep(Duration::from_millis(200));
    let port = p.port;
    let stopping = std::thread::scope(|scope| {
        let stopping = scope.spawn(|| e.stop());
        std::thread::sleep(Duration::from_millis(200));
        assert!(TcpStream::connect(("127.0.0.1", port)).is_err(), "a new connection was accepted");
        let mut answer = String::new();
        s.read_to_string(&mut answer).unwrap();
        assert!(answer.starts_with("HTTP/1.1 201"), "{answer}");
        stopping.join().unwrap()
    });
    assert_eq!(stopping, 0);
    lock.wait().unwrap();
}
