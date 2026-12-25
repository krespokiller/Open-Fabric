//! Checked expressions: every name is resolved and every type fits. What the engine evaluates.

use super::parse::Op;
use crate::num::{Num, Round};
use crate::refusal::ErrSpec;
use crate::sql::Filter;
use crate::time::Unit;
use crate::value::{T, TyId, Val};
use num_bigint::BigInt;
use std::sync::Arc;

pub type B = Box<Ex>;

/// Where a field is read from. The type of the record is known when the sheet is loaded.
#[derive(Clone, Debug)]
pub enum Src {
    Rec,
    New,
    Row,
    Outer,
    Item,
    Input,
    /// The record that a reference names.
    Of(B, TyId),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AccountField {
    Owed,
    TotalOpen,
    Credit,
    OpenDueCount,
}

#[derive(Clone, Debug)]
pub enum Ex {
    Lit(Val),
    Now,
    Today,
    Period,
    CodeMatches,
    ActorId,
    ActorRole,
    /// `actor.id = 'admin'`.
    IsAdmin,
    Get(Src, usize),
    Not(B),
    And(B, B),
    Or(B, B),
    /// With the options of a `choice` if the comparison goes by rank.
    Cmp(Op, Option<Arc<Vec<String>>>, B, B),
    IsNull(B, bool),
    In(B, Vec<Val>),
    Add(B, B),
    Sub(B, B),
    Mul(B, B),
    Div(B, Num),
    /// A day or an instant with a duration, added or subtracted.
    Shift(B, B, bool),
    If(B, B, B),
    Coalesce(Vec<Ex>),
    Extreme(Vec<Ex>, bool),
    HasAny(B, B),
    HasAll(B, B),
    Size(B),
    DayOf(B),
    MonthOf(B),
    YearOf(B),
    WeekdayOf(B),
    StartOf(Unit, B),
    MakeDur(Unit, B),
    Elapsed { from: B, to: B, unit: Unit, up: bool },
    NextOpen(CalendarUse, B),
    OpenDays(CalendarUse, B, B),
    Calc(Arc<Calc>),
    Rate(Arc<Rate>),
    Tally(Arc<Tally>),
    Balance(usize, B),
    Account(usize, B, AccountField),
    /// Field `give` of the first item of `list` whose field `key` equals `value`.
    Prior { list: B, key: usize, value: B, give: usize },
}

/// A Calendar and, if it is `per` a type, its record.
#[derive(Clone, Debug)]
pub struct CalendarUse {
    pub calendar: usize,
    pub of: Option<B>,
}

#[derive(Debug)]
pub struct Calc {
    pub steps: Vec<(Option<Ex>, Step)>,
}

#[derive(Debug)]
pub enum Step {
    Start(Ex),
    Add(Ex),
    /// `items` gives a list or one reference.
    Lines { items: Ex, of: Option<TyId>, quantity: Ex, prices: Vec<Ex> },
    Time { from: Ex, to: Ex, unit: Unit, up: bool, rate: Ex },
    Length { length: Ex, per: i64, up: bool, rate: Ex },
    EachDay { from: Ex, to: Ex, rate: Arc<Rate> },
    Percent(Ex),
    Times(Num),
    AtLeast(Ex),
    AtMost(Ex),
    Round(Round, BigInt),
}

#[derive(Debug)]
pub struct Rate {
    pub gives: T,
    pub reads: Vec<Ex>,
    pub rows: RateRows,
    pub graduated: bool,
    /// `None`: refuse.
    pub missing: Option<Val>,
    pub spec: Arc<ErrSpec>,
    /// The reference day is `period` and not `today`.
    pub by_period: bool,
}

#[derive(Debug, Clone)]
pub enum RateRows {
    List(Vec<RateRow>),
    Records(Arc<RateRecords>),
}

#[derive(Debug, Clone)]
pub struct RateRow {
    pub keys: Vec<RateKey>,
    pub value: Val,
    pub valid_from: Option<i64>,
}

#[derive(Debug, Clone)]
pub enum RateKey {
    Exact(Val),
    /// From, included, to the second, not included; `null` has no end.
    Band(Val, Val),
}

/// A Rate table whose rows are records; the numbers are fields of `ty`.
#[derive(Debug)]
pub struct RateRecords {
    pub ty: TyId,
    pub keys: Vec<RecordKey>,
    pub value: usize,
    pub valid_from: Option<usize>,
}

#[derive(Debug, Clone, Copy)]
pub enum RecordKey {
    Exact(usize),
    Band(usize, usize),
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Fold {
    Count,
    CountDistinct,
    Sum,
    Min,
    Max,
    First,
    Last,
}

#[derive(Debug)]
pub struct Tally {
    pub over: TyId,
    pub filter: Option<Filter>,
    pub fold: Fold,
    pub field: Option<usize>,
    pub order: Vec<SortKey>,
    pub t: T,
}

/// One key of a `sort` or `order`: an expression over `row`.
#[derive(Clone, Debug)]
pub struct SortKey {
    pub ex: Ex,
    pub t: T,
    pub desc: bool,
}

impl Ex {
    /// Calls `f` for this expression and for those inside it, but not for the inside of a Calculation, Rate table or Tally.
    pub fn walk(&self, f: &mut dyn FnMut(&Ex)) {
        f(self);
        let of = |c: &CalendarUse, f: &mut dyn FnMut(&Ex)| {
            if let Some(x) = &c.of {
                x.walk(f);
            }
        };
        match self {
            Ex::Get(Src::Of(x, _), _) | Ex::Not(x) | Ex::IsNull(x, _) | Ex::In(x, _) | Ex::Div(x, _) | Ex::Size(x) | Ex::DayOf(x) | Ex::MonthOf(x)
            | Ex::YearOf(x) | Ex::WeekdayOf(x) | Ex::StartOf(_, x) | Ex::MakeDur(_, x) | Ex::Balance(_, x) | Ex::Account(_, x, _) => x.walk(f),
            Ex::And(a, b) | Ex::Or(a, b) | Ex::Cmp(_, _, a, b) | Ex::Add(a, b) | Ex::Sub(a, b) | Ex::Mul(a, b) | Ex::Shift(a, b, _) | Ex::HasAny(a, b)
            | Ex::HasAll(a, b) | Ex::Elapsed { from: a, to: b, .. } | Ex::Prior { list: a, value: b, .. } => {
                a.walk(f);
                b.walk(f);
            }
            Ex::If(a, b, c) => {
                a.walk(f);
                b.walk(f);
                c.walk(f);
            }
            Ex::Coalesce(all) | Ex::Extreme(all, _) => all.iter().for_each(|x| x.walk(f)),
            Ex::NextOpen(c, a) => {
                of(c, f);
                a.walk(f);
            }
            Ex::OpenDays(c, a, b) => {
                of(c, f);
                a.walk(f);
                b.walk(f);
            }
            Ex::Lit(_) | Ex::Now | Ex::Today | Ex::Period | Ex::CodeMatches | Ex::ActorId | Ex::ActorRole | Ex::IsAdmin | Ex::Get(..) | Ex::Calc(_)
            | Ex::Rate(_) | Ex::Tally(_) => {}
        }
    }
}
