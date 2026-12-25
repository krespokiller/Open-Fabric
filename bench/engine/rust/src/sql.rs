//! Turns the part of a filter that PostgreSQL can decide into SQL.
//!
//! The rule that everything here keeps: the SQL condition is true for every record for which the filter is
//! true. If it is `exact`, it is true for no others. Either way the engine then looks at the whole filter
//! itself, except where an exact condition lets PostgreSQL count or add alone.

use crate::expr::ir::{Ex, Src};
use crate::expr::parse::Op;
use crate::model::{Field, Type};
use crate::num;
use crate::value::{T, Val};

/// A checked filter over `row`, with what PostgreSQL can do of it.
#[derive(Clone, Debug)]
pub struct Filter {
    pub ex: Ex,
    pub cond: Option<Cond>,
}

#[derive(Clone, Debug)]
pub struct Cond {
    pub bits: Vec<Bit>,
    pub exact: bool,
}

#[derive(Clone, Debug)]
pub enum Bit {
    Sql(String),
    /// A value worked out by the engine and sent as a parameter of this PostgreSQL type.
    Param(Box<Ex>, &'static str),
}

pub fn quote(name: &str) -> String {
    format!("\"{}\"", name.replace('"', "\"\""))
}

pub fn literal(text: &str) -> String {
    if text.contains('\\') { format!(" E'{}'", text.replace('\\', "\\\\").replace('\'', "''")) } else { format!("'{}'", text.replace('\'', "''")) }
}

/// The column of a field. Six names belong to PostgreSQL in every table; a name of the sheet cannot have a `$`.
pub fn column(name: &str) -> String {
    let taken = ["tableoid", "xmin", "cmin", "xmax", "cmax", "ctid"].contains(&name);
    quote(&if taken { format!("{name}$") } else { name.to_string() })
}

pub fn pg_type(t: &T) -> &'static str {
    match t {
        T::Int | T::Ref(_) => "bigint",
        T::Dec => "numeric",
        T::Bool => "boolean",
        T::Day | T::Month => "date",
        T::Time => "timestamptz",
        T::Choices(_) => "text[]",
        T::List(_) => "jsonb",
        T::Text | T::Choice(_) | T::Dur | T::Null | T::Words(_) => "text",
    }
}

/// How a column is read by `db::Row::value`.
pub fn read_column(f: &Field) -> String {
    let c = column(&f.name);
    if matches!(f.ty(), T::Dec | T::List(_)) { format!("{c}::text") } else { c }
}

/// What an index compares: a short text itself, a long one by its digest, because the entries of an index
/// have a limit.
pub fn key_of(f: &Field) -> String {
    let c = column(&f.name);
    if is_long(f) { format!("engine.digest({c})") } else { c }
}
pub fn is_long(f: &Field) -> bool {
    *f.ty() == T::Text && f.length.1 > 600
}

/// Where the values that do not come from the record are taken from.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Place {
    /// Parameters of a query.
    Query,
    /// A policy of row security: only the caller and the clock, from the settings of the transaction.
    Policy,
    /// The predicate of an index: only literals.
    Index,
}

/// The condition for records of `ty`. `None`: PostgreSQL cannot help.
pub fn condition(types: &[Type], ty: &Type, ex: &Ex, place: Place) -> Option<Cond> {
    let c = Compiler { types, ty, place }.go(ex)?;
    (place != Place::Index || c.exact).then_some(c)
}

pub fn filter(types: &[Type], ty: &Type, ex: Ex) -> Filter {
    let cond = condition(types, ty, &ex, Place::Query);
    Filter { ex, cond }
}

struct Compiler<'a> {
    types: &'a [Type],
    ty: &'a Type,
    place: Place,
}

enum Side {
    Column(String, T),
    Free(Bit),
}

fn sql(s: impl Into<String>) -> Vec<Bit> {
    vec![Bit::Sql(s.into())]
}
fn join(parts: Vec<Vec<Bit>>) -> Vec<Bit> {
    parts.into_iter().flatten().collect()
}

impl Compiler<'_> {
    fn go(&self, ex: &Ex) -> Option<Cond> {
        let exact = |bits| Some(Cond { bits, exact: true });
        match ex {
            Ex::And(a, b) => match (self.go(a), self.go(b)) {
                (Some(a), Some(b)) => Some(Cond { exact: a.exact && b.exact, bits: join(vec![sql("("), a.bits, sql(" AND "), b.bits, sql(")")]) }),
                (Some(one), None) | (None, Some(one)) => Some(Cond { exact: false, ..one }),
                (None, None) => None,
            },
            Ex::Or(a, b) => {
                let (a, b) = (self.go(a)?, self.go(b)?);
                Some(Cond { exact: a.exact && b.exact, bits: join(vec![sql("("), a.bits, sql(" OR "), b.bits, sql(")")]) })
            }
            // Of an inexact condition nothing is known about the records that it lets through.
            Ex::Not(a) => {
                let a = self.go(a).filter(|a| a.exact)?;
                exact(join(vec![sql("(("), a.bits, sql(") IS NOT TRUE)")]))
            }
            Ex::IsNull(a, is) => match self.side(a, None)? {
                Side::Column(c, _) => exact(sql(format!("({c} IS {}NULL)", if *is { "" } else { "NOT " }))),
                Side::Free(_) => None,
            },
            Ex::Cmp(op, rank, a, b) => self.compare(*op, rank.as_ref().map(|r| r.as_slice()), a, b).and_then(exact),
            Ex::In(a, all) => {
                let Side::Column(c, t) = self.side(a, None)? else { return None };
                if t == T::Dur {
                    return None;
                }
                let mut parts = vec![sql("(false")];
                for v in all.iter().filter(|v| !v.is_null()) {
                    parts.push(sql(format!(" OR {c} = ")));
                    parts.push(vec![self.free(&Ex::Lit(v.clone()), &t)?]);
                }
                parts.push(sql(")"));
                exact(join(parts))
            }
            _ => match self.side(ex, Some(&T::Bool))? {
                Side::Column(c, T::Bool) => exact(sql(c)),
                Side::Column(..) => None,
                Side::Free(b) => exact(vec![b]),
            },
        }
    }

    fn compare(&self, op: Op, rank: Option<&[String]>, a: &Ex, b: &Ex) -> Option<Vec<Bit>> {
        let (ta, tb) = (self.column_type(a), self.column_type(b));
        if ta == Some(T::Dur) || tb == Some(T::Dur) {
            return None; // durations compare by nominal length
        }
        let t = match (ta, tb) {
            (Some(T::Int), None) if !is_whole(self.types, b) => T::Dec,
            (None, Some(T::Int)) if !is_whole(self.types, a) => T::Dec,
            (Some(t), _) | (None, Some(t)) => t,
            (None, None) => return if self.is_free(a) && self.is_free(b) { Some(vec![self.free(&Ex::Cmp(op, None, a.clone().into(), b.clone().into()), &T::Bool)?]) } else { None },
        };
        let side = |x: &Ex| -> Option<Vec<Bit>> {
            let bits = match self.side(x, Some(&t))? {
                Side::Column(c, _) => sql(c),
                Side::Free(b) => vec![b],
            };
            let Some(words) = rank else { return Some(bits) };
            let words: Vec<String> = words.iter().map(|w| literal(w)).collect();
            Some(join(vec![sql(format!("array_position(ARRAY[{}]::text[], ", words.join(","))), bits, sql(")")]))
        };
        let (a, b) = (side(a)?, side(b)?);
        let op = match op {
            Op::Eq => " = ",
            Op::Ne => " IS DISTINCT FROM ",
            Op::Lt => " < ",
            Op::Le => " <= ",
            Op::Gt => " > ",
            Op::Ge => " >= ",
        };
        Some(join(vec![sql("("), a, sql(op), b, sql(")")]))
    }

    fn own_column(&self, ex: &Ex) -> Option<&Field> {
        let Ex::Get(Src::Row, f) = ex else { return None };
        Some(&self.ty.fields[*f]).filter(|f| f.is_column())
    }
    fn column_type(&self, ex: &Ex) -> Option<T> {
        self.own_column(ex).map(|f| f.ty().clone())
    }

    fn side(&self, ex: &Ex, t: Option<&T>) -> Option<Side> {
        if let Some(f) = self.own_column(ex) {
            return Some(Side::Column(column(&f.name), f.ty().clone()));
        }
        self.free(ex, t?).map(Side::Free)
    }

    /// Worked out before the query, without reading more than stored fields.
    fn is_free(&self, ex: &Ex) -> bool {
        let mut free = true;
        ex.walk(&mut |x| {
            free &= match x {
                Ex::Get(Src::Row, _) | Ex::Calc(_) | Ex::Rate(_) | Ex::Tally(_) | Ex::Balance(..) | Ex::Account(..) | Ex::NextOpen(..) | Ex::OpenDays(..)
                | Ex::Prior { .. } => false,
                Ex::Get(Src::Of(_, ty), f) => self.types[*ty].fields[*f].is_column(),
                // Of others `Get` can be a live field: then a refusal while it is worked out only means that this
                // condition is not used (see `eval::Run::bind`).
                _ => true,
            };
        });
        free
    }

    fn free(&self, ex: &Ex, t: &T) -> Option<Bit> {
        match self.place {
            Place::Query => self.is_free(ex).then(|| Bit::Param(Box::new(ex.clone()), pg_type(t))),
            Place::Index | Place::Policy => {
                let setting = |name: &str| format!("nullif(current_setting('engine.{name}', true), '')");
                Some(Bit::Sql(match ex {
                    Ex::Lit(Val::Null) => format!("NULL::{}", pg_type(t)),
                    Ex::Lit(Val::Bool(b)) => b.to_string(),
                    Ex::Lit(Val::Num(n)) if num::fits_decimal(n) => format!("({}::{})", num::format(n), pg_type(t)),
                    Ex::Lit(Val::Text(s)) => literal(s),
                    _ if self.place == Place::Index => return None,
                    Ex::Now => format!("{}::timestamptz", setting("now")),
                    Ex::Today => format!("{}::date", setting("today")),
                    Ex::ActorId => format!("{}::bigint", setting("actor")),
                    Ex::ActorRole => setting("role"),
                    Ex::IsAdmin => "(current_setting('engine.role', true) = 'admin')".into(),
                    _ => return None,
                }))
            }
        }
    }
}

/// Whole numbers for sure; anything else is sent as `numeric`.
fn is_whole(types: &[Type], ex: &Ex) -> bool {
    match ex {
        Ex::Lit(Val::Num(n)) => num::fits_int(n),
        Ex::Get(Src::Of(_, ty), f) => *types[*ty].fields[*f].ty() == T::Int,
        Ex::Now | Ex::Today | Ex::ActorId => true,
        _ => false,
    }
}

impl Cond {
    /// The text of a condition without parameters, for a policy or an index.
    pub fn text(&self) -> String {
        self.bits.iter().map(|b| if let Bit::Sql(s) = b { s.as_str() } else { "" }).collect()
    }
}
