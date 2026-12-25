//! An engine that runs the server of a business from its order sheet, by the norm. This file is the process:
//! environment, start, signals and exit codes (§1).

mod call;
#[cfg(test)]
mod call_tests;
mod db;
mod ddl;
mod effect;
mod expr;
mod http;
mod json;
mod load;
#[cfg(test)]
mod load_tests;
mod model;
mod num;
mod refusal;
mod route;
mod run;
mod schema;
mod secret;
mod sql;
mod time;
mod value;

use crate::json::Json;
use crate::load::Fault;
use crate::model::Model;
use std::process::ExitCode;
use std::sync::Arc;
use std::time::{Duration, Instant};

/// Stack of the thread that loads the sheet: expressions nest as deep as their 4000 characters allow.
pub const LOAD_STACK: usize = 256 << 20;
/// Stack of the threads that run calls, for the same expressions when they are worked out.
const CALL_STACK: usize = 32 << 20;
/// How long the engine tries to reach the database when it starts.
const CONNECT: Duration = Duration::from_secs(30);

const BAD_SHEET: u8 = 2;
const OTHER_SHEET: u8 = 3;
const NO_DATABASE: u8 = 4;

struct Settings {
    database: tokio_postgres::Config,
    port: u16,
    admin_key: Vec<u8>,
    test_clock: bool,
    pool: usize,
}

fn main() -> ExitCode {
    let loading = std::thread::Builder::new().stack_size(LOAD_STACK).spawn(read_sheet).map(std::thread::JoinHandle::join);
    let (sheet, model, settings) = match loading {
        Ok(Ok(Ok(x))) => x,
        Ok(Ok(Err(faults))) => {
            for f in faults {
                eprintln!("{}", f.line());
            }
            return ExitCode::from(BAD_SHEET);
        }
        _ => {
            eprintln!("the sheet could not be read");
            return ExitCode::FAILURE;
        }
    };
    let runtime = tokio::runtime::Builder::new_multi_thread().enable_all().thread_stack_size(CALL_STACK).build();
    match runtime {
        Ok(r) => {
            let code = r.block_on(start(&sheet, model, settings));
            // What still runs has had its 10 seconds.
            r.shutdown_background();
            code
        }
        Err(e) => {
            eprintln!("{e}");
            ExitCode::FAILURE
        }
    }
}

/// The three groups of checks (§6.2).
fn read_sheet() -> Result<(Json, Model, Settings), Vec<Fault>> {
    let path = std::env::var_os("ORDER_FILE").filter(|p| !p.is_empty()).unwrap_or_else(|| "./order.json".into());
    let bytes = std::fs::read(&path).map_err(|e| vec![Fault { code: "sheet_file", at: String::new(), why: e.to_string() }])?;
    let sheet = load::read(&bytes)?;
    let mut faults = load::names::check(&sheet);
    let settings = settings(&sheet).map_err(|why| faults.extend(why));
    let Ok(settings) = settings else { return Err(faults) };
    if !faults.is_empty() {
        return Err(faults);
    }
    let model = load::load(sheet.clone())?;
    Ok((sheet, model, settings))
}

/// §1.1.
fn settings(sheet: &Json) -> Result<Settings, Vec<Fault>> {
    let mut faults = Vec::new();
    let mut fault = |at: &str, why: String| faults.push(Fault { code: "sheet_env", at: at.into(), why });
    let var = |name: &str| std::env::var_os(name).map(|v| v.into_string().unwrap_or_else(|_| "\0".into())).filter(|v| !v.is_empty());

    let url = var("DATABASE_URL").filter(|u| u.starts_with("postgres://") || u.starts_with("postgresql://"));
    let database = url.and_then(|u| u.parse::<tokio_postgres::Config>().ok()).filter(|c| !c.get_hosts().is_empty());
    if database.is_none() {
        fault("", "DATABASE_URL is not a postgres:// URL".into());
    }
    let port = var("PORT").map_or(Some(8080), |p| p.bytes().all(|b| b.is_ascii_digit()).then(|| p.parse().ok()).flatten()).filter(|p| *p > 0);
    if port.is_none() {
        fault("", "PORT is not a port".into());
    }
    let test_clock = var("ENGINE_TEST_CLOCK");
    if test_clock.as_deref().is_some_and(|c| c != "on") {
        fault("", "ENGINE_TEST_CLOCK can only be on".into());
    }
    let mut admin_key = Vec::new();
    if let Some(name) = sheet.get("actor").map(|a| a.text_of("admin_key")) {
        let key = var(name).filter(|k| (16..=200).contains(&k.len()) && k.bytes().all(|b| (b'!'..=b'~').contains(&b)));
        match key {
            Some(k) => admin_key = k.into_bytes(),
            None => fault("/actor/admin_key", format!("{name} is not a key of 16 to 200 characters")),
        }
    }
    // Not of the norm: how many calls work at once.
    let pool = var("ENGINE_POOL").map_or(Some(10), |p| p.parse().ok()).filter(|p| (1..=500).contains(p));
    if pool.is_none() {
        fault("", "ENGINE_POOL is not a number from 1 to 500".into());
    }
    match (database, port, pool) {
        (Some(mut database), Some(port), Some(pool)) if faults.is_empty() => {
            database.connect_timeout(Duration::from_secs(5)).application_name("engine");
            Ok(Settings { database, port, admin_key, test_clock: test_clock.is_some(), pool })
        }
        _ => Err(faults),
    }
}

async fn start(sheet: &Json, model: Model, settings: Settings) -> ExitCode {
    let began = Instant::now();
    let client = loop {
        match db::Pool::connect(&settings.database).await {
            Ok(client) => break client,
            Err(e) if began.elapsed() >= CONNECT => {
                eprintln!("no connection to the database: {}", db::words(&e));
                return ExitCode::from(NO_DATABASE);
            }
            Err(_) => tokio::time::sleep(Duration::from_millis(250)).await,
        }
    };
    let visitor = match ddl::prepare(&client, &model, sheet).await {
        Ok(v) => v,
        Err(ddl::Failure::Different(why)) => {
            eprintln!("{why}");
            return ExitCode::from(OTHER_SHEET);
        }
        Err(ddl::Failure::Database(why)) => {
            eprintln!("the database could not be prepared: {why}");
            return ExitCode::from(NO_DATABASE);
        }
    };

    let listener = match listen(settings.port).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("port {}: {e}", settings.port);
            return ExitCode::FAILURE;
        }
    };
    let server = http::Server {
        routes: route::Routes::new(&model),
        engine: call::Engine {
            timed: call::timed::has_any(&model),
            model,
            pool: Arc::new(db::Pool::new(settings.database.clone(), settings.pool)),
            visitor,
            admin_key: settings.admin_key,
        },
        test_clock: settings.test_clock,
        database: settings.database,
        health: tokio::sync::Mutex::new(Some(client)),
    };
    let stop = match signals() {
        Ok(s) => s,
        Err(e) => {
            eprintln!("signals: {e}");
            return ExitCode::FAILURE;
        }
    };
    eprintln!("listening on port {}", settings.port);
    http::serve(Arc::new(server), listener, stop).await;
    ExitCode::SUCCESS
}

/// All interfaces: IPv6 with IPv4 where the machine has both.
async fn listen(port: u16) -> std::io::Result<tokio::net::TcpListener> {
    match tokio::net::TcpListener::bind((std::net::Ipv6Addr::UNSPECIFIED, port)).await {
        Err(e) if e.kind() != std::io::ErrorKind::AddrInUse => tokio::net::TcpListener::bind((std::net::Ipv4Addr::UNSPECIFIED, port)).await,
        other => other,
    }
}

/// Ends at the first SIGTERM or SIGINT.
fn signals() -> std::io::Result<impl Future<Output = ()>> {
    use tokio::signal::unix::{SignalKind, signal};
    let (mut term, mut int) = (signal(SignalKind::terminate())?, signal(SignalKind::interrupt())?);
    Ok(async move {
        tokio::select! {
            _ = term.recv() => {}
            _ = int.recv() => {}
        }
    })
}
