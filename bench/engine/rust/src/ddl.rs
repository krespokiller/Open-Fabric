//! The schema `engine`: made once from the sheet, compared with it at every later start (§1.2).

use crate::db::{Pool, Visitor};
use crate::json::Json;
use crate::model::{Kind, Model, Source, Type};
use crate::num;
use crate::sql::{self, Place, column, condition, literal, pg_type};
use crate::time::write_day;
use crate::value::{T, TyId, Val};
use std::fmt::Write;
use tokio_postgres::Client;

/// Mark of the program that made a schema.
const MAKER: &str = "engine-rs 1";
const VISITOR: &str = "engine_visitor_rs";
/// The number of the advisory lock that lets one engine start at a time.
const START: i64 = 0x0065_6e67_696e_6501;

pub enum Failure {
    /// Another sheet, or a schema of another program.
    Different(String),
    Database(String),
}
impl From<tokio_postgres::Error> for Failure {
    fn from(e: tokio_postgres::Error) -> Failure {
        Failure::Database(crate::db::words(&e))
    }
}

/// Makes the schema or checks the one that is there. Gives how the queries of callers are made.
pub async fn prepare(client: &Client, m: &Model, sheet: &Json) -> Result<Visitor, Failure> {
    client.execute("SELECT pg_advisory_lock($1)", &[&START]).await?;
    let done = locked(client, m, sheet).await;
    client.execute("SELECT pg_advisory_unlock($1)", &[&START]).await?;
    done
}

async fn locked(client: &Client, m: &Model, sheet: &Json) -> Result<Visitor, Failure> {
    let row = client
        .query_one(
            "SELECT rolsuper OR rolbypassrls, EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'engine'), current_setting('server_encoding')
            FROM pg_roles WHERE rolname = current_user",
            &[],
        )
        .await?;
    let (exempt, exists, encoding): (bool, bool, String) = (row.get(0), row.get(1), row.get(2));
    let visitor = if exempt {
        Visitor { enter: format!("SET LOCAL ROLE {VISITOR}; SET LOCAL engine.inside = 'off'"), leave: "RESET ROLE; SET LOCAL engine.inside = 'on'".into() }
    } else {
        Visitor { enter: "SET LOCAL engine.inside = 'off'".into(), leave: "SET LOCAL engine.inside = 'on'".into() }
    };
    if exists {
        same(client, sheet).await?;
        return Ok(visitor);
    }
    if encoding != "UTF8" {
        return Err(Failure::Database(format!("the encoding of the database is {encoding}, not UTF8")));
    }
    if exempt {
        // The role belongs to the whole cluster, so another database can have made it.
        client.batch_execute(&format!("DO $$ BEGIN CREATE ROLE {VISITOR} NOLOGIN; EXCEPTION WHEN duplicate_object OR unique_violation THEN NULL; END $$")).await?;
    }
    client.batch_execute("BEGIN").await?;
    client.batch_execute(FIXED).await?;
    collation(client, &m.language).await?;
    client.batch_execute(&tables(m, exempt)).await?;
    client.execute("INSERT INTO engine.sheet (maker, sheet) VALUES ($1, $2)", &[&MAKER, &sheet.to_string()]).await?;
    client.batch_execute("COMMIT").await?;
    Ok(visitor)
}

async fn same(client: &Client, sheet: &Json) -> Result<(), Failure> {
    let foreign = || Failure::Different("the schema engine was not made by this program".into());
    let row = client.query_opt("SELECT maker, sheet FROM engine.sheet", &[]).await.map_err(|e| if e.as_db_error().is_some() { foreign() } else { e.into() })?.ok_or_else(foreign)?;
    let (maker, stored): (String, String) = (row.try_get(0).map_err(|_| foreign())?, row.try_get(1).map_err(|_| foreign())?);
    if maker != MAKER {
        return Err(foreign());
    }
    match Json::parse(stored.as_bytes()) {
        Ok(stored) if stored.canonical() == sheet.canonical() => Ok(()),
        _ => Err(Failure::Different("the data belongs to another sheet".into())),
    }
}

/// A language that ICU does not know sorts by the root order.
async fn collation(client: &Client, language: &str) -> Result<(), Failure> {
    let make = |tag: &str| format!("CREATE COLLATION engine.sorted (provider = icu, locale = {}, deterministic = false)", literal(&format!("{tag}-u-ks-level2")));
    client.batch_execute("SAVEPOINT c").await?;
    if client.batch_execute(&make(language)).await.is_err() {
        client.batch_execute("ROLLBACK TO c").await?;
        client.batch_execute(&make("und")).await?;
    }
    Ok(())
}

/// What does not depend on the sheet.
const FIXED: &str = r"
CREATE SCHEMA engine;
CREATE TABLE engine.sheet (maker text NOT NULL, sheet text NOT NULL);
CREATE TABLE engine.gate ();
CREATE FUNCTION engine.digest(text) RETURNS bytea LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS 'SELECT pg_catalog.sha256(pg_catalog.convert_to($1, ''UTF8''))';
CREATE TABLE engine.history (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL, action text NOT NULL, target_type text NOT NULL,
    target bigint NOT NULL, now timestamptz NOT NULL, input jsonb NOT NULL);
CREATE TABLE engine.repeat_keys (caller text, scope text, key text, print bytea NOT NULL, stored timestamptz NOT NULL, status int8 NOT NULL, answer text NOT NULL,
    PRIMARY KEY (caller, scope, key));
CREATE TABLE engine.code_tries (code int8, rec int8, wrong int8 NOT NULL, last timestamptz NOT NULL, PRIMARY KEY (code, rec));
CREATE TABLE engine.move_counts (entry int8, rec int8, n int8 NOT NULL, PRIMARY KEY (entry, rec));
CREATE TABLE engine.stock_claims (stock int8, ty int8, rec int8, item int8, quantity int8 NOT NULL CHECK (quantity > 0), PRIMARY KEY (stock, ty, rec, item));
CREATE TABLE engine.series_made (entry int8, target int8, subject int8, period date, PRIMARY KEY (entry, target, subject, period));
";

fn tables(m: &Model, exempt: bool) -> String {
    let mut out = String::new();
    let with_table: Vec<(TyId, &Type)> = m.types.iter().enumerate().filter(|(_, t)| t.has_table()).collect();
    for (ty, t) in &with_table {
        table(&mut out, m, *ty, t);
    }
    for (i, b) in m.balances.iter().enumerate() {
        let of = &m.types[b.of].table;
        let _ = writeln!(out, "CREATE TABLE engine.balance_{i} (id int8 GENERATED ALWAYS AS IDENTITY PRIMARY KEY, holder int8 NOT NULL REFERENCES {of} DEFERRABLE INITIALLY DEFERRED,
            amount int8 NOT NULL, expires timestamptz, at timestamptz NOT NULL, opening boolean NOT NULL);
            CREATE INDEX ON engine.balance_{i} (holder, id);");
    }
    for (i, r) in m.receivables.iter().enumerate() {
        let Some(p) = &r.payments else { continue };
        let (of, payment, charge) = (&m.types[r.of].table, &m.types[p.ty].table, &m.types[r.charge_ty].table);
        let _ = writeln!(out, "CREATE TABLE engine.payment_{i} (id int8 PRIMARY KEY REFERENCES {payment} DEFERRABLE INITIALLY DEFERRED,
            debtor int8 NOT NULL REFERENCES {of} DEFERRABLE INITIALLY DEFERRED,
            amount int8 NOT NULL CHECK (amount >= 0), date date NOT NULL, charge int8 REFERENCES {charge} DEFERRABLE INITIALLY DEFERRED);
            CREATE INDEX ON engine.payment_{i} (debtor); CREATE INDEX ON engine.payment_{i} (charge);");
    }
    for (_, t) in &with_table {
        references(&mut out, m, t);
        security(&mut out, m, t);
        if exempt {
            let _ = writeln!(out, "GRANT SELECT ON {} TO {VISITOR};", t.table);
        }
    }
    if exempt {
        let _ = writeln!(out, "GRANT USAGE ON SCHEMA engine TO {VISITOR};");
    }
    out
}

fn table(out: &mut String, m: &Model, ty: TyId, t: &Type) {
    let mut parts = Vec::new();
    for (f, field) in t.fields.iter().enumerate().filter(|(_, f)| f.is_column()) {
        let c = column(&field.name);
        // The unit of an Assignment is written after the record.
        let given_later = m.assigns.iter().any(|a| a.ty == ty && a.into == f);
        parts.push(format!("{c} {}{}", pg_type(field.ty()), if field.required && !given_later { " NOT NULL" } else { "" }));
        if let Some(check) = check(field) {
            parts.push(format!("CHECK ({check})"));
        }
    }
    parts.push("PRIMARY KEY (id)".into());
    let mut after = Vec::new();
    let index = |what: String| format!("CREATE INDEX ON {} ({what});", t.table);
    if m.actor.as_ref().is_some_and(|a| a.ty == ty) {
        parts.push("\"key$\" bytea UNIQUE".into());
    }
    if m.actions.iter().any(|a| a.ty == ty && a.clock.is_some()) {
        parts.push("\"clock$\" timestamptz".into());
    }
    for l in &t.lifecycles {
        after.push(index(column(&t.fields[m.lifecycles[*l].field].name)));
        for timed in m.lifecycles[*l].timed.iter().filter(|t| t.kept) {
            parts.push(format!("\"due${}\" timestamptz", timed.index));
            after.push(format!("CREATE INDEX ON {} (\"due${1}\", id) WHERE \"due${1}\" IS NOT NULL;", t.table, timed.index));
        }
    }
    for (i, e) in m.intervals.iter().enumerate().filter(|(_, e)| e.ty == ty) {
        let resource = column(&t.fields[e.resource].name);
        parts.push(format!("\"lo${i}\" int8, \"hi${i}\" int8"));
        after.push(index(format!("{resource}, \"lo${i}\"")));
        if e.amount.is_none() && e.capacity.is_none() {
            parts.push(apart(&resource, "lo$", "hi$", i));
        }
    }
    for (i, e) in m.assigns.iter().enumerate().filter(|(_, e)| e.ty == ty) {
        parts.push(format!("\"klo${i}\" int8, \"khi${i}\" int8"));
        parts.push(apart(&column(&t.fields[e.into].name), "klo$", "khi$", i));
    }
    for u in m.uniques.iter().filter(|u| u.ty == ty) {
        let keys: Vec<String> = u.fields.iter().map(|f| format!("({}) WITH =", sql::key_of(&t.fields[*f]))).collect();
        let only = match &u.filter {
            None => Some(String::new()),
            Some(f) => condition(&m.types, t, &f.ex, Place::Index).map(|c| format!(" WHERE ({})", c.text())),
        };
        // A condition that an index cannot have is checked only by the engine, inside a SERIALIZABLE transaction.
        if let Some(only) = only {
            parts.push(format!("EXCLUDE USING btree ({}){only} DEFERRABLE INITIALLY DEFERRED", keys.join(", ")));
        }
    }
    for field in &t.fields {
        if let Some(n) = &field.number {
            let keys: Vec<String> = n.per.iter().map(|p| format!("({})", sql::key_of(&t.fields[*p]))).chain([column(&field.name)]).collect();
            after.push(format!("CREATE UNIQUE INDEX ON {} ({}) NULLS NOT DISTINCT;", t.table, keys.join(", ")));
        }
    }
    if let Kind::Entry(_) = t.kind {
        parts.push("\"input$\" jsonb NOT NULL, \"offered$\" int8".into());
        // One place for each person in a group, while it waits.
        let group = &t.fields[crate::model::entry::GROUP];
        after.push(format!("CREATE UNIQUE INDEX ON {} (person, ({})) WHERE state IN ('waiting', 'offered');", t.table, sql::key_of(group)));
    }
    let _ = writeln!(out, "CREATE SEQUENCE engine.seq_{ty} MAXVALUE {};\nCREATE TABLE {} (\n    {}\n);\n{}", num::MAX_INT, t.table, parts.join(",\n    "), after.join("\n"));
}

/// No two records keep one thing in stretches with a common point. `&&` on two one-number ranges is `=`, so
/// that no extension is needed.
fn apart(thing: &str, lo: &str, hi: &str, i: usize) -> String {
    format!("EXCLUDE USING gist (int8range({thing}, {thing}, '[]') WITH &&, int8range(\"{lo}{i}\", \"{hi}{i}\") WITH &&) WHERE (\"{lo}{i}\" IS NOT NULL) DEFERRABLE INITIALLY DEFERRED")
}

/// The rules of one field that PostgreSQL can keep.
fn check(field: &crate::model::Field) -> Option<String> {
    let c = column(&field.name);
    let mut all = Vec::new();
    let value = |v: &Val| match v {
        Val::Num(n) => Some(num::format(n)),
        Val::Day(d) => Some(format!("'{}'::date", write_day(*d))),
        _ => None,
    };
    if let Some(v) = field.min.as_ref().and_then(value) {
        all.push(format!("{c} >= {v}"));
    }
    if let Some(v) = field.max.as_ref().and_then(value) {
        all.push(format!("{c} <= {v}"));
    }
    match field.ty() {
        T::Text => all.push(format!("char_length({c}) BETWEEN {} AND {}", field.length.0, field.length.1)),
        // `kinds` of a Receivable can be empty, and `NULL = ANY` of nothing is false.
        T::Choice(options) => all.push(format!("({c} IS NULL OR {c} = ANY ({}))", words(options))),
        T::Choices(options) => all.push(format!("{c} <@ {}", words(options))),
        T::Int => all.push(format!("{c} BETWEEN -{0} AND {0}", num::MAX_INT)),
        _ => {}
    }
    if field.owner == crate::model::Owner::Level {
        all.push(format!("{c} >= 0"));
    }
    (!all.is_empty()).then(|| all.join(" AND "))
}

fn words(all: &[String]) -> String {
    format!("ARRAY[{}]::text[]", all.iter().map(|w| literal(w)).collect::<Vec<_>>().join(", "))
}

fn references(out: &mut String, m: &Model, t: &Type) {
    for f in t.fields.iter().skip(1) {
        let (T::Ref(to), Source::Column) = (f.ty(), &f.source) else { continue };
        let c = column(&f.name);
        let _ = writeln!(out, "ALTER TABLE {} ADD FOREIGN KEY ({c}) REFERENCES {} DEFERRABLE INITIALLY DEFERRED; CREATE INDEX ON {} ({c});", t.table, m.types[*to].table, t.table);
    }
}

/// Row security for a type with `rows`: what PostgreSQL can decide of them. The engine then applies the whole
/// filter to what comes through.
fn security(out: &mut String, m: &Model, t: &Type) {
    let Some(rows) = &t.rows else { return };
    let mut reach = Vec::new();
    for r in rows {
        let role = format!("current_setting('engine.role', true) = ANY ({})", words(&r.roles));
        let filter = r.filter.as_ref().and_then(|f| condition(&m.types, t, &f.ex, Place::Policy));
        reach.push(filter.map_or_else(|| format!("({role})"), |f| format!("({role} AND {})", f.text())));
    }
    if !rows.iter().any(|r| r.roles.iter().any(|r| r == "admin")) {
        reach.push("current_setting('engine.role', true) = 'admin'".into());
    }
    let _ = writeln!(out, "ALTER TABLE {0} ENABLE ROW LEVEL SECURITY; ALTER TABLE {0} FORCE ROW LEVEL SECURITY;
        CREATE POLICY reach ON {0} USING (current_setting('engine.inside', true) = 'on' OR {1});", t.table, reach.join(" OR "));
}

/// `SELECT 1` within the time of `/health`.
pub async fn alive(pool_config: &tokio_postgres::Config, kept: &tokio::sync::Mutex<Option<Client>>) -> bool {
    let look = async {
        let mut kept = kept.lock().await;
        if kept.as_ref().is_none_or(Client::is_closed) {
            *kept = Some(Pool::connect(pool_config).await.ok()?);
        }
        let answer = kept.as_ref()?.simple_query("SELECT 1").await;
        if answer.is_err() {
            *kept = None;
        }
        answer.ok()
    };
    matches!(tokio::time::timeout(std::time::Duration::from_secs(2), look).await, Ok(Some(_)))
}
