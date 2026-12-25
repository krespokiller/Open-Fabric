//! The order sheet after its checks: every name is an index, every expression is checked.

use crate::expr::ir::{Ex, RateRecords, SortKey, Tally};
use crate::json::Json;
use crate::refusal::{ErrSpec, Errors};
use crate::sql::Filter;
use crate::time::{Duration, Zone};
use crate::value::{Clean, T, TyId, Val};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;

pub struct Model {
    pub zone: Zone,
    pub language: String,
    pub errors: Errors,
    pub error_body: Json,
    /// First the types with a table (records, charges, entries), then the forms of items and inputs.
    pub types: Vec<Type>,
    pub actor: Option<Actor>,
    pub actions: Vec<Action>,
    pub views: Vec<View>,
    pub calendars: Vec<Calendar>,
    pub lifecycles: Vec<Lifecycle>,
    pub repeat_keys: Vec<RepeatKey>,
    pub uniques: Vec<Unique>,
    pub intervals: Vec<Interval>,
    pub assigns: Vec<Assign>,
    pub stocks: Vec<Stock>,
    pub balances: Vec<Balance>,
    pub receivables: Vec<Receivable>,
    pub rate_records: Vec<Arc<RateRecords>>,
    pub series: Vec<Series>,
    pub derived: Vec<Derived>,
    pub follow_ons: Vec<FollowOn>,
    pub codes: Vec<Code>,
    pub waitings: Vec<Waiting>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Record,
    /// `A.charge` of the receivable with this index.
    Charge(usize),
    /// `W.entry` of the waiting list with this index.
    Entry(usize),
    /// Items without a type of their own, and inputs: no table.
    Form,
}

#[derive(Debug)]
pub struct Type {
    pub name: String,
    pub kind: Kind,
    /// Quoted name with the schema.
    pub table: String,
    pub fields: Vec<Field>,
    /// `None`: no `rows` in the sheet.
    pub rows: Option<Vec<RowRule>>,
    pub hide: Vec<HideRule>,
    /// Indices of the lifecycles, in the order of the sheet.
    pub lifecycles: Vec<usize>,
    /// Another type owns the records of this one: the field that names the parent.
    pub parent: Option<usize>,
}

#[derive(Debug)]
pub struct RowRule {
    pub roles: Vec<String>,
    pub filter: Option<Filter>,
}

#[derive(Debug)]
pub struct HideRule {
    pub fields: Vec<usize>,
    pub roles: Option<Vec<String>>,
    pub when: Option<Ex>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Owner {
    /// Actions, Follow-ons and Series can write it.
    Caller,
    /// Only when the record is created: the level of a Stock.
    Level,
    /// Only the engine.
    Engine,
}

#[derive(Debug)]
pub enum Source {
    Column,
    /// Filled after all types are known; `None` only while the sheet is loaded.
    Live(Option<Ex>),
    ChargePaid,
    ChargeLeft,
    ChargeStatus,
    /// A list whose items are records: the field of the item that names the parent.
    Children(usize),
}

#[derive(Debug)]
pub struct Field {
    pub name: String,
    pub t: Option<T>,
    pub source: Source,
    pub owner: Owner,
    pub required: bool,
    /// `Null`: none.
    pub default: Val,
    pub min: Option<Val>,
    pub max: Option<Val>,
    pub length: (usize, usize),
    pub clean: Vec<Clean>,
    pub list: Option<ListRules>,
    pub number: Option<Number>,
    /// A field of `number.per` of its type: nothing writes it after the creation.
    pub fixed: bool,
    /// Index of the Secret code that owns the field.
    pub code: Option<usize>,
    /// For items: filled by the engine from this path over the item (`row`).
    pub copy: Option<Ex>,
    pub is_copy: bool,
    // Only for inputs.
    pub wire: String,
    pub by: Option<(TyId, usize)>,
    pub in_path: bool,
    /// The caller can send it. False for `copy` and `parent` fields of an inherited list.
    pub sent: bool,
}

#[derive(Debug)]
pub struct Number {
    pub per: Vec<usize>,
    pub start: i64,
}

#[derive(Debug)]
pub struct ListRules {
    pub min_items: usize,
    pub max_items: usize,
    pub unique_by: Option<usize>,
    pub total: Option<Total>,
    pub at_least: Option<AtLeast>,
}

#[derive(Debug)]
pub struct Total {
    pub field: usize,
    pub min: Option<crate::num::Num>,
    pub max: Option<crate::num::Num>,
}

#[derive(Debug)]
pub struct AtLeast {
    pub filter: Ex,
    pub n: usize,
    pub when: Option<Ex>,
    /// It reads more than the call itself brings, so it waits until the references are known.
    pub late: bool,
}

#[derive(Debug)]
pub struct Actor {
    pub ty: TyId,
    /// The field with the role, or the one role of all.
    pub role_field: Option<usize>,
    pub role: String,
    pub header: String,
    pub prefix: String,
    pub blocked_when: Option<Ex>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Segment {
    Literal(String),
    Param(String),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    Create,
    Change,
    Replace,
    Upsert,
}

/// `roles` and `when` of an entry.
#[derive(Debug, Default)]
pub struct Applies {
    pub roles: Option<Vec<String>>,
    pub when: Option<Ex>,
}

#[derive(Debug)]
pub struct Action {
    pub name: String,
    pub method: String,
    pub route: Vec<Segment>,
    pub roles: Option<Vec<String>>,
    pub ty: TyId,
    pub mode: Mode,
    pub find: Vec<(usize, Ex)>,
    /// The input that is only `find.id` and is not checked again as a reference.
    pub find_input: Option<usize>,
    pub reach_any: bool,
    pub input: TyId,
    pub refuse_unknown: bool,
    /// Input field to field of the target.
    pub copies: Vec<(usize, usize)>,
    pub set: Vec<(usize, Ex)>,
    pub clock: Option<(usize, bool)>,
    pub status: u16,
    pub answer: Shape,
    pub errors: Errors,
    pub repeat: Option<usize>,
    /// Required fields that must have a value when an `upsert` creates the record.
    pub needed: Vec<usize>,
    pub as_is: Vec<Ex>,
    /// For each lifecycle of the type that names this action, its entries.
    pub moves: Vec<(usize, Vec<Move>)>,
    pub windows: Vec<Window>,
    pub guards: Vec<Guard>,
    pub limits: Vec<Limit>,
    /// Index of the Secret code that this action checks.
    pub checks_code: Option<usize>,
    /// Index of the Waiting list for this action.
    pub waiting: Option<usize>,
}

#[derive(Debug)]
pub struct Move {
    /// Identifies the entry in the count of `max_times`.
    pub entry: usize,
    pub from: Vec<String>,
    pub to: String,
    pub applies: Applies,
    pub max_times: Option<i64>,
}

#[derive(Debug)]
pub struct Window {
    pub applies: Applies,
    pub value: Ex,
    pub from: Option<(Ex, bool)>,
    pub to: Option<(Ex, bool)>,
    pub calendar: Option<crate::expr::ir::CalendarUse>,
    pub whole_until: Option<Ex>,
    pub step: Option<Duration>,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Guard {
    pub applies: Applies,
    pub require: Ex,
    pub reason: &'static str,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Limit {
    pub applies: Applies,
    pub tally: Arc<Tally>,
    pub bound: Ex,
    pub is_max: bool,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Lifecycle {
    pub ty: TyId,
    pub field: usize,
    pub initial: String,
    pub timed: Vec<Timed>,
    /// States from which no entry leads away.
    pub finals: HashSet<String>,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Timed {
    /// Number of the entry in the whole sheet, for the name of its column.
    pub index: usize,
    pub from: Vec<String>,
    pub to: String,
    pub at: Ex,
    /// `at` depends only on stored fields of the record, so it is kept in a column with an index.
    pub kept: bool,
}

#[derive(Debug)]
pub struct Calendar {
    pub per: Option<TyId>,
    /// Opening and closing in minutes for each weekday from Monday; the closing can be over 1440.
    pub week: [Vec<(i64, i64)>; 7],
    pub exceptions: Option<Exceptions>,
}

#[derive(Debug)]
pub struct Exceptions {
    pub ty: TyId,
    pub day: usize,
    pub open: usize,
    pub close: usize,
    pub of: Option<usize>,
}

#[derive(Debug)]
pub struct RepeatKey {
    pub header: String,
    pub required: bool,
    pub all: bool,
    pub first_answer: bool,
    pub keep: Option<Duration>,
}

#[derive(Debug)]
pub struct Unique {
    pub ty: TyId,
    pub fields: Vec<usize>,
    pub filter: Option<Filter>,
    pub spec: ErrSpec,
}

/// The states of a record that count for a mechanism: the field and the words.
pub type States = (usize, Vec<String>);

#[derive(Debug)]
pub struct Interval {
    pub ty: TyId,
    pub resource: usize,
    pub resource_ty: TyId,
    pub from: usize,
    pub to: usize,
    pub amount: Option<Ex>,
    pub capacity: Option<Ex>,
    pub before: Duration,
    pub after: Duration,
    pub counts_in: Option<States>,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Assign {
    pub ty: TyId,
    pub into: usize,
    pub pool: TyId,
    pub by_action: HashMap<usize, (Applies, Option<Filter>)>,
    pub order: Vec<SortKey>,
    pub keep: States,
    pub stretch: Option<(usize, usize)>,
    pub leave_null: bool,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Stock {
    pub ty: TyId,
    pub field: usize,
    pub claims: Vec<Claim>,
    pub adds: Vec<Add>,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Claim {
    pub ty: TyId,
    pub states: States,
    pub items: Ex,
    /// For a list, the field of the item that names the stocked record; for one reference `None`.
    pub item: Option<usize>,
    pub quantity: Option<Ex>,
    pub when: Option<Ex>,
}

#[derive(Debug)]
pub struct Add {
    pub action: usize,
    pub item: Ex,
    pub quantity: Ex,
    pub can_reduce: bool,
    pub applies: Applies,
}

/// The event that an entry is tied to (§8.2). `None` for `from` or `to` means any state.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Trigger {
    Action(usize),
    Move { lifecycle: usize, from: Option<Vec<String>>, to: Option<Vec<String>>, timed_only: bool },
}

#[derive(Debug)]
pub struct Balance {
    pub of: TyId,
    pub opening: Option<Ex>,
    pub expires: Option<Ex>,
    pub entries: Vec<BalanceEntry>,
}

#[derive(Debug)]
pub struct BalanceEntry {
    pub on: Trigger,
    pub applies: Applies,
    pub holder: Ex,
    pub amount: Ex,
    /// `None`: no limit.
    pub floor: Option<i64>,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Receivable {
    pub of: TyId,
    pub charge_ty: TyId,
    pub charges: Vec<ChargeEntry>,
    pub payments: Option<Payments>,
    /// `named`; else `oldest_first`.
    pub named: bool,
    pub order: Vec<usize>,
    pub credit: bool,
}

#[derive(Debug)]
pub struct ChargeEntry {
    pub on: Trigger,
    pub applies: Applies,
    pub debtor: Ex,
    pub amount: Ex,
    pub due: Ex,
    pub kind: Option<String>,
    pub lines: Vec<(String, Ex)>,
}

#[derive(Debug)]
pub struct Payments {
    pub action: usize,
    pub ty: TyId,
    pub debtor: Option<Ex>,
    pub amount: Ex,
    pub date: Ex,
    pub charge: Option<Ex>,
    pub counts_while: Option<Ex>,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Series {
    pub action: usize,
    pub applies: Applies,
    pub for_each: Option<(TyId, Option<Filter>)>,
    pub unit: crate::time::Unit,
    pub n: i64,
    pub weekdays: Vec<i64>,
    pub first: Ex,
    /// `Ok`: `count`; `Err`: `until`.
    pub end: Result<Ex, Ex>,
    pub calendar: Option<crate::expr::ir::CalendarUse>,
    pub creates: Creates,
    pub amount: Option<(Ex, bool)>,
    pub leftover_first: bool,
    pub skip_past: bool,
    pub skip: bool,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub enum Creates {
    Record { ty: TyId, fields: Vec<(usize, Ex)>, into: Option<usize> },
    Charge { receivable: usize, debtor: Ex, due: Option<Ex>, kind: Option<String> },
}

/// A stored Derived field.
#[derive(Debug)]
pub struct Derived {
    pub ty: TyId,
    pub field: usize,
    pub on: Vec<(Trigger, Applies, Ex)>,
}

#[derive(Debug)]
pub struct FollowOn {
    pub after: Trigger,
    pub applies: Applies,
    pub each: Option<(TyId, Filter)>,
    /// Lifecycle and state of each `move`, then field and value of each `set`.
    pub moves: Vec<(usize, String)>,
    pub sets: Vec<(usize, Ex)>,
    pub then: Vec<Do>,
}

#[derive(Debug)]
pub enum Do {
    Create { ty: TyId, fields: Vec<(usize, Ex)> },
    Entry { balance: usize, holder: Ex, amount: Ex, floor: Option<i64> },
    Charge { receivable: usize, debtor: Ex, amount: Ex, due: Ex, kind: Option<String> },
}

#[derive(Debug)]
pub struct Code {
    pub ty: TyId,
    pub field: usize,
    pub make_on: Vec<usize>,
    pub length: usize,
    pub letters: bool,
    pub valid_while: Option<Ex>,
    pub input: usize,
    pub max_wrong: i64,
    pub in_a_row: bool,
    pub lock: Duration,
    pub spec: ErrSpec,
}

#[derive(Debug)]
pub struct Waiting {
    pub action: usize,
    pub entry_ty: TyId,
    pub group: Ex,
    pub order: Vec<SortKey>,
    pub max_length: Option<i64>,
    pub offer: Option<Duration>,
    pub stop: bool,
    pub status: u16,
    pub answer: Shape,
}

/// Fields of a `W.entry`, in the order of its type.
pub mod entry {
    pub const PERSON: usize = 2;
    pub const GROUP: usize = 3;
    pub const STATE: usize = 4;
    pub const OFFER_UNTIL: usize = 5;
}
/// Fields of an `A.charge`, in the order of its type.
pub mod charge {
    pub const DEBTOR: usize = 2;
    pub const AMOUNT: usize = 3;
    pub const DUE: usize = 4;
    pub const MONTH: usize = 5;
    pub const KIND: usize = 6;
    pub const PERIOD: usize = 7;
    pub const LINES: usize = 8;
}
/// Position of `id` and `created` in every type with a table.
pub const ID: usize = 0;
pub const CREATED: usize = 1;

#[derive(Debug)]
pub struct View {
    pub route: Vec<Segment>,
    pub roles: Option<Vec<String>>,
    pub params: TyId,
    pub refuse_unknown: bool,
    pub parts: Vec<(String, Part)>,
    /// The value of the only part is the whole body.
    pub single: bool,
    /// Names of the query that are page numbers.
    pub pages: Vec<String>,
    /// Parameters that are only `find.id` of a `one`.
    pub find_inputs: Vec<usize>,
    pub errors: Errors,
}

#[derive(Debug)]
pub enum Part {
    One { ty: TyId, find: Vec<(usize, Ex)>, shape: Shape },
    List { ty: TyId, pieces: Vec<Piece>, latest: Option<(Vec<SortKey>, Vec<SortKey>)>, sort: Vec<SortKey>, shape: Shape, page: Option<(usize, String)> },
    Total { ty: TyId, pieces: Vec<Piece>, fold: crate::expr::ir::Fold, field: Option<usize> },
}

/// A piece of the filter of a View. It counts only if all these parameters were sent.
#[derive(Debug)]
pub struct Piece {
    pub params: Vec<usize>,
    pub filter: Filter,
}

/// The form of an answer (§9.23).
#[derive(Debug)]
pub enum Shape {
    /// Fields to follow; all but the last are references.
    Path(Vec<(TyId, usize)>),
    /// The key of a new actor.
    Key,
    Object(Vec<(String, Shape)>),
    List(Vec<(TyId, usize)>, Box<Shape>),
}

impl Type {
    pub fn field(&self, name: &str) -> Option<usize> {
        self.fields.iter().position(|f| f.name == name)
    }
    pub fn has_table(&self) -> bool {
        self.kind != Kind::Form
    }
}

impl Field {
    /// The type of a field of a sheet that was accepted is always known.
    pub fn ty(&self) -> &T {
        self.t.as_ref().unwrap_or(&T::Null)
    }
    pub fn is_live(&self) -> bool {
        matches!(self.source, Source::Live(_) | Source::ChargePaid | Source::ChargeLeft | Source::ChargeStatus)
    }
    pub fn is_column(&self) -> bool {
        matches!(self.source, Source::Column)
    }
}

impl Model {
    pub fn field(&self, ty: TyId, f: usize) -> &Field {
        &self.types[ty].fields[f]
    }
}
