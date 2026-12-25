//! PostgreSQL as the engine uses it: a small pool, one transaction at a time on a connection, statements
//! prepared once, values as parameters, and what each kind of error means for the call.
//!
//! A call runs on a thread of its own and waits here for each query, so the code of the mechanisms is plain.

use crate::num;
use crate::refusal::Refusal;
use crate::time::DAY_MS;
use crate::value::{T, Val};
use bytes::{BufMut, BytesMut};
use std::cell::{Cell, RefCell};
use std::collections::HashMap;
use std::error::Error as StdError;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::runtime::Handle;
use tokio::sync::{OwnedSemaphorePermit, Semaphore};
use tokio_postgres::error::SqlState;
use tokio_postgres::types::{FromSql, IsNull, ToSql, Type as PgType};
use tokio_postgres::{Client, Config, NoTls, Statement};

/// Why a call cannot go on.
#[derive(Debug)]
pub enum Stop {
    Refuse(Refusal),
    /// Another call was faster: roll back and begin again.
    Retry(String),
    /// No time left, or the database went away.
    Busy(String),
    /// A fault of the engine.
    Fault(String),
}
pub type Res<X> = Result<X, Stop>;

impl From<Refusal> for Stop {
    fn from(r: Refusal) -> Stop {
        Stop::Refuse(r)
    }
}
pub fn refuse<X>(reason: &'static str) -> Res<X> {
    Err(Stop::Refuse(Refusal::plain(reason)))
}
pub fn fault<X>(why: impl Into<String>) -> Res<X> {
    Err(Stop::Fault(why.into()))
}

// ---- Values on the wire.

/// A parameter. The SQL always names its type (`$1::bigint`), so the form sent is the right one.
#[derive(Clone, Debug, PartialEq)]
pub enum P {
    Null,
    Int(i64),
    Bool(bool),
    Text(String),
    Day(i64),
    Time(i64),
    Bytes(Vec<u8>),
    Json(String),
    Ints(Vec<i64>),
    Texts(Vec<String>),
}

impl From<i64> for P {
    fn from(n: i64) -> P {
        P::Int(n)
    }
}
impl From<&str> for P {
    fn from(s: &str) -> P {
        P::Text(s.to_string())
    }
}
impl From<Option<i64>> for P {
    fn from(n: Option<i64>) -> P {
        n.map_or(P::Null, P::Int)
    }
}

/// Days from 1970 to 2000, where the dates of PostgreSQL begin.
const PG_EPOCH: i64 = 10_957;

/// The parameter for a value of a field. `decimal` goes as text, which `cast` turns into `numeric`.
pub fn param(v: &Val) -> P {
    match v {
        Val::Null | Val::List(_) => P::Null,
        Val::Num(n) if n.is_integer() => num::to_i64(n).map_or_else(|| P::Text(num::format(n)), P::Int),
        Val::Num(n) => P::Text(num::format(n)),
        Val::Bool(b) => P::Bool(*b),
        Val::Text(s) => P::Text(s.to_string()),
        Val::Words(w) => P::Texts(w.to_vec()),
        Val::Day(d) => P::Day(*d),
        Val::Month(m) => P::Day(crate::time::month_start(*m)),
        Val::Time(t) => P::Time(*t),
        Val::Dur(d) => P::Text(d.to_string()),
        Val::Ref(id) => P::Int(*id),
    }
}

/// `$n` with its type. Numbers of any size travel as text.
pub fn cast(n: usize, pg_type: &str) -> String {
    if pg_type == "numeric" { format!("${n}::text::numeric") } else { format!("${n}::{pg_type}") }
}
/// The parameter that goes with `cast` for this PostgreSQL type. `None`: the value has no form in that type.
pub fn param_as(v: &Val, pg_type: &str) -> Option<P> {
    Some(match (pg_type, v) {
        ("numeric", Val::Num(n)) => P::Text(decimal_text(n)?),
        ("bigint", Val::Num(n)) => P::Int(num::to_i64(n)?),
        _ => param(v),
    })
}
/// Comparisons with a fraction that has no decimal form are left to the engine.
fn decimal_text(n: &num::Num) -> Option<String> {
    (num::to_decimal(n) == *n).then(|| num::format(n))
}

impl ToSql for P {
    fn to_sql(&self, ty: &PgType, out: &mut BytesMut) -> Result<IsNull, Box<dyn StdError + Sync + Send>> {
        match self {
            P::Null => return Ok(IsNull::Yes),
            P::Int(n) => n.to_sql(&PgType::INT8, out)?,
            P::Bool(b) => b.to_sql(&PgType::BOOL, out)?,
            P::Text(s) => s.as_str().to_sql(&PgType::TEXT, out)?,
            P::Bytes(b) => b.as_slice().to_sql(&PgType::BYTEA, out)?,
            P::Day(d) => {
                out.put_i32(i32::try_from(d - PG_EPOCH)?);
                IsNull::No
            }
            P::Time(t) => {
                out.put_i64((t - PG_EPOCH * DAY_MS) * 1000);
                IsNull::No
            }
            P::Json(s) => {
                out.put_u8(1);
                out.put_slice(s.as_bytes());
                IsNull::No
            }
            P::Ints(all) => all.to_sql(&PgType::INT8_ARRAY, out)?,
            P::Texts(all) => all.to_sql(&PgType::TEXT_ARRAY, out)?,
        };
        let _ = ty;
        Ok(IsNull::No)
    }
    fn accepts(_: &PgType) -> bool {
        true
    }
    tokio_postgres::types::to_sql_checked!();
}

/// The bytes of one column of an answer.
struct Raw(Option<Vec<u8>>);
impl<'a> FromSql<'a> for Raw {
    fn from_sql(_: &PgType, raw: &'a [u8]) -> Result<Raw, Box<dyn StdError + Sync + Send>> {
        Ok(Raw(Some(raw.to_vec())))
    }
    fn from_sql_null(_: &PgType) -> Result<Raw, Box<dyn StdError + Sync + Send>> {
        Ok(Raw(None))
    }
    fn accepts(_: &PgType) -> bool {
        true
    }
}

pub struct Row(tokio_postgres::Row);

impl Row {
    fn raw(&self, i: usize) -> Res<Option<Vec<u8>>> {
        self.0.try_get::<_, Raw>(i).map(|r| r.0).map_err(|e| Stop::Fault(e.to_string()))
    }
    pub fn int(&self, i: usize) -> Res<Option<i64>> {
        Ok(match self.raw(i)? {
            None => None,
            Some(b) => Some(match b.len() {
                8 => i64::from_be_bytes(b.try_into().unwrap_or_default()),
                4 => i64::from(i32::from_be_bytes(b.try_into().unwrap_or_default())),
                _ => return fault("not a whole number in the database"),
            }),
        })
    }
    pub fn id(&self, i: usize) -> Res<i64> {
        self.int(i)?.ok_or_else(|| Stop::Fault("a number is missing in the database".into()))
    }
    pub fn text(&self, i: usize) -> Res<Option<String>> {
        self.raw(i)?.map(|b| String::from_utf8(b).map_err(|e| Stop::Fault(e.to_string()))).transpose()
    }
    pub fn bytes(&self, i: usize) -> Res<Option<Vec<u8>>> {
        self.raw(i)
    }
    /// A column read by `sql::read_column`.
    pub fn value(&self, i: usize, t: &T) -> Res<Val> {
        let Some(b) = self.raw(i)? else { return Ok(Val::Null) };
        let long = |b: &[u8]| b.try_into().map(i64::from_be_bytes);
        let bad = |_| Stop::Fault("a value of the database has another form".into());
        Ok(match t {
            T::Int => Val::int(long(&b).map_err(bad)?),
            T::Ref(_) => Val::Ref(long(&b).map_err(bad)?),
            T::Bool => Val::Bool(b == [1]),
            T::Time => Val::Time(long(&b).map_err(bad)?.div_euclid(1000) + PG_EPOCH * DAY_MS),
            T::Day | T::Month => {
                let d = i64::from(i32::from_be_bytes(b.as_slice().try_into().map_err(bad)?)) + PG_EPOCH;
                if *t == T::Day { Val::Day(d) } else { Val::Month(crate::time::month_of(d)) }
            }
            T::Choices(_) => Val::Words(Arc::new(self.0.try_get::<_, Vec<String>>(i).map_err(|e| Stop::Fault(e.to_string()))?)),
            T::Dec | T::Dur | T::Text | T::Choice(_) | T::Words(_) | T::Null | T::List(_) => {
                let s = String::from_utf8(b).map_err(|e| Stop::Fault(e.to_string()))?;
                match t {
                    T::Dec => Val::Num(num::parse_number(&s).ok_or_else(|| Stop::Fault("not a decimal in the database".into()))?),
                    T::Dur => crate::time::Duration::parse(&s).map(Val::Dur).ok_or_else(|| Stop::Fault("not a duration in the database".into()))?,
                    _ => Val::text(&s),
                }
            }
        })
    }
}

// ---- Connections.

struct Conn {
    client: Client,
    statements: Mutex<HashMap<String, Statement>>,
}

pub struct Pool {
    config: Config,
    free: Mutex<Vec<Arc<Conn>>>,
    permits: Arc<Semaphore>,
}

/// How long PostgreSQL itself lets a statement or a forgotten transaction live. Longer than any call.
const SESSION: &str = "SET statement_timeout = '15s'; SET idle_in_transaction_session_timeout = '20s'; SET TimeZone = 'UTC'; SET client_min_messages = 'warning'; \
    SET search_path = pg_catalog; SET engine.inside = 'on'";
/// Statements kept on a connection. The sheet decides how many there are; a filter can add some.
const KEPT_STATEMENTS: usize = 1000;

impl Pool {
    pub fn new(config: Config, size: usize) -> Pool {
        Pool { config, free: Mutex::new(Vec::new()), permits: Arc::new(Semaphore::new(size)) }
    }

    pub async fn connect(config: &Config) -> Result<Client, tokio_postgres::Error> {
        let (client, connection) = config.connect(NoTls).await?;
        tokio::spawn(async move {
            // The error is seen by the query that needed the connection.
            let _ = connection.await;
        });
        client.batch_execute(SESSION).await?;
        Ok(client)
    }

    /// A right to one connection; without it a call waits here and not in PostgreSQL.
    pub async fn permit(&self) -> Option<OwnedSemaphorePermit> {
        self.permits.clone().acquire_owned().await.ok()
    }

    pub fn open(self: &Arc<Pool>, permit: OwnedSemaphorePermit, handle: Handle, deadline: Instant) -> Res<Db> {
        let kept = {
            let mut free = locked(&self.free);
            free.retain(|c| !c.client.is_closed());
            free.pop()
        };
        let conn = match kept {
            Some(c) => c,
            None => {
                let until = tokio::time::Instant::from_std(deadline);
                let client = handle.block_on(async { tokio::time::timeout_at(until, Pool::connect(&self.config)).await });
                match client {
                    Ok(Ok(client)) => Arc::new(Conn { client, statements: Mutex::default() }),
                    Ok(Err(e)) => return Err(Stop::Busy(words(&e))),
                    Err(_) => return Err(Stop::Busy("no connection in time".into())),
                }
            }
        };
        Ok(Db { conn, pool: self.clone(), handle, deadline, clean: Cell::new(true), savepoints: Cell::new(0), settings: RefCell::new(None), _permit: permit })
    }
}

/// How a query of a caller is made subject to row security, and how that ends.
#[derive(Clone, Debug, Default)]
pub struct Visitor {
    pub enter: String,
    pub leave: String,
}

/// One connection in the hands of one call.
pub struct Db {
    conn: Arc<Conn>,
    pool: Arc<Pool>,
    handle: Handle,
    pub deadline: Instant,
    /// Outside a transaction and in order: the connection can go back to the pool.
    clean: Cell<bool>,
    savepoints: Cell<usize>,
    /// What the policies were last told in this transaction.
    settings: RefCell<Option<[String; 4]>>,
    _permit: OwnedSemaphorePermit,
}

impl Drop for Db {
    fn drop(&mut self) {
        // A connection that is not in order closes, and PostgreSQL rolls back.
        if self.clean.get() && !self.conn.client.is_closed() {
            locked(&self.pool.free).push(self.conn.clone());
        }
    }
}

fn locked<X>(m: &Mutex<X>) -> std::sync::MutexGuard<'_, X> {
    m.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

impl Db {
    fn wait<X>(&self, what: impl Future<Output = Result<X, tokio_postgres::Error>>) -> Res<X> {
        let until = tokio::time::Instant::from_std(self.deadline);
        match self.handle.block_on(async { tokio::time::timeout_at(until, what).await }) {
            Ok(Ok(x)) => Ok(x),
            Ok(Err(e)) => Err(meaning(&e)),
            Err(_) => {
                self.clean.set(false);
                Err(Stop::Busy("the time of the call is over".into()))
            }
        }
    }

    fn statement(&self, sql: &str) -> Res<Statement> {
        if let Some(s) = locked(&self.conn.statements).get(sql) {
            return Ok(s.clone());
        }
        let s = self.wait(self.conn.client.prepare(sql))?;
        let mut kept = locked(&self.conn.statements);
        if kept.len() >= KEPT_STATEMENTS {
            kept.clear();
        }
        kept.insert(sql.to_string(), s.clone());
        Ok(s)
    }

    pub fn query(&self, sql: &str, params: &[P]) -> Res<Vec<Row>> {
        let s = self.statement(sql)?;
        let params = refs(params);
        let rows = self.wait(self.conn.client.query(&s, &params))?;
        Ok(rows.into_iter().map(Row).collect())
    }
    pub fn first(&self, sql: &str, params: &[P]) -> Res<Option<Row>> {
        Ok(self.query(sql, params)?.into_iter().next())
    }
    pub fn exec(&self, sql: &str, params: &[P]) -> Res<u64> {
        let s = self.statement(sql)?;
        let params = refs(params);
        self.wait(self.conn.client.execute(&s, &params))
    }
    pub fn batch(&self, sql: &str) -> Res<()> {
        self.wait(self.conn.client.batch_execute(sql))
    }

    /// A query that row security applies to, with the caller and the clock that the policies read.
    pub fn query_as(&self, visitor: &Visitor, settings: [String; 4], sql: &str, params: &[P]) -> Res<Vec<Row>> {
        if self.settings.borrow().as_ref() != Some(&settings) {
            let sql = "SELECT set_config('engine.role', $1::text, true), set_config('engine.actor', $2::text, true), \
                set_config('engine.now', $3::text, true), set_config('engine.today', $4::text, true)";
            let params: Vec<P> = settings.iter().map(|s| P::Text(s.clone())).collect();
            self.exec(sql, &params)?;
            *self.settings.borrow_mut() = Some(settings);
        }
        let s = self.statement(sql)?;
        let params = refs(params);
        let conn = &self.conn;
        // The three messages leave together. If the query fails the transaction is over, and with it the role.
        let all = async {
            let (a, rows, b) = futures_util::future::join3(conn.client.batch_execute(&visitor.enter), conn.client.query(&s, &params), conn.client.batch_execute(&visitor.leave)).await;
            a?;
            let rows = rows?;
            b?;
            Ok(rows)
        };
        Ok(self.wait(all)?.into_iter().map(Row).collect())
    }

    // ---- Transactions.

    /// `alone`: no other writing call runs at the same time. LOCK TABLE takes no snapshot, so the transaction
    /// sees everything that was committed while it waited here.
    pub fn begin_write(&self, alone: bool) -> Res<()> {
        self.begin(&format!("BEGIN ISOLATION LEVEL SERIALIZABLE; LOCK TABLE engine.gate IN {} MODE", if alone { "EXCLUSIVE" } else { "ROW SHARE" }))
    }
    pub fn begin_read(&self) -> Res<()> {
        self.begin("BEGIN ISOLATION LEVEL SERIALIZABLE READ ONLY")
    }
    fn begin(&self, sql: &str) -> Res<()> {
        self.clean.set(false);
        self.savepoints.set(0);
        *self.settings.borrow_mut() = None;
        self.batch(sql)
    }
    /// The commit itself is waited for beyond the deadline: once it is sent, only its answer tells what is true.
    pub fn commit(&self) -> Res<()> {
        let until = tokio::time::Instant::from_std(self.deadline.max(Instant::now()) + Duration::from_secs(5));
        let conn = &self.conn;
        let done = self.handle.block_on(async { tokio::time::timeout_at(until, conn.client.batch_execute("COMMIT")).await });
        match done {
            Ok(Ok(())) => {
                self.clean.set(true);
                Ok(())
            }
            Ok(Err(e)) => {
                self.clean.set(e.as_db_error().is_some());
                Err(meaning(&e))
            }
            Err(_) => Err(Stop::Busy("the commit was not answered".into())),
        }
    }
    pub fn rollback(&self) -> Res<()> {
        self.batch("ROLLBACK")?;
        self.clean.set(true);
        Ok(())
    }
    pub fn savepoint(&self) -> Res<usize> {
        let n = self.savepoints.get() + 1;
        self.savepoints.set(n);
        self.batch(&format!("SAVEPOINT s{n}"))?;
        Ok(n)
    }
    pub fn rollback_to(&self, n: usize) -> Res<()> {
        self.savepoints.set(n - 1);
        *self.settings.borrow_mut() = None;
        self.batch(&format!("ROLLBACK TO s{n}; RELEASE s{n}"))
    }
    pub fn release(&self, n: usize) -> Res<()> {
        self.savepoints.set(n - 1);
        self.batch(&format!("RELEASE s{n}"))
    }
}

fn refs(params: &[P]) -> Vec<&(dyn ToSql + Sync)> {
    params.iter().map(|p| p as &(dyn ToSql + Sync)).collect()
}

pub fn words(e: &tokio_postgres::Error) -> String {
    e.as_db_error().map_or_else(|| e.to_string(), |d| format!("{} {}", d.code().code(), d.message()))
}

/// What an error of PostgreSQL means for the call (§8.4).
fn meaning(e: &tokio_postgres::Error) -> Stop {
    let faster = [SqlState::T_R_SERIALIZATION_FAILURE, SqlState::T_R_DEADLOCK_DETECTED, SqlState::UNIQUE_VIOLATION, SqlState::EXCLUSION_VIOLATION, SqlState::CHECK_VIOLATION];
    match e.as_db_error() {
        Some(d) if faster.contains(d.code()) => Stop::Retry(words(e)),
        Some(d) if d.code().code().starts_with("57") || d.code().code().starts_with("53") => Stop::Busy(d.message().to_string()),
        Some(_) => Stop::Fault(words(e)),
        None => Stop::Busy(e.to_string()),
    }
}
