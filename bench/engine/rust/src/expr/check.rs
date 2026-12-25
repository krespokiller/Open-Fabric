//! Checks an expression in its place: which names it can use, of what types (§5.2, §5.3).

use super::ir::{AccountField, CalendarUse, Ex, Src};
use super::parse::{Ast, Op, ParseFault, parse, parse_calendar};
use crate::load::{Loader, Node};
use crate::model::Source;
use crate::time::{Duration, Unit};
use crate::value::{T, TyId, Val};
use std::sync::Arc;

/// The names that an expression can use in its place. Two equal scopes give equal results, so what is
/// checked once for a scope is not checked again.
#[derive(Clone, Debug, Default, PartialEq, Eq, Hash)]
pub struct Scope {
    pub rec: Option<TyId>,
    pub new: Option<TyId>,
    pub row: Option<TyId>,
    pub outer: Option<TyId>,
    pub item: Option<TyId>,
    pub input: Option<TyId>,
    pub period: bool,
    /// `now` and `today`.
    pub clock: bool,
    pub actor: bool,
    /// `calc` and `rate`.
    pub calc: bool,
    pub tally: bool,
    /// `balance` and `account`.
    pub money: bool,
    pub code_matches: bool,
    /// Only stored fields of the record itself: no reference is followed.
    pub own_fields: bool,
    /// Inside the `where` of a Tally: `calc`, `rate` and `tally` are a cycle.
    pub in_tally: bool,
    /// The fields of items that only the engine fills can be read too.
    pub all_item_fields: bool,
    /// Inside `each_day`: the reference day of a Rate table is `period`.
    pub each_day: bool,
}

impl Scope {
    /// `now`, `today` and `actor`, which are allowed nearly everywhere.
    pub fn common() -> Scope {
        Scope { clock: true, actor: true, ..Scope::default() }
    }
    /// `calc`, `rate`, `tally`, `balance`, `account`.
    pub fn with_n(self) -> Scope {
        Scope { calc: true, tally: true, money: true, ..self }
    }
}

pub struct Checker<'a> {
    pub l: &'a Loader,
    pub s: &'a Scope,
    pub at: String,
}

type Typed = Option<(Ex, T)>;

const WEEKDAYS: [&str; 7] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

fn strip(ast: &Ast) -> &Ast {
    if let Ast::Paren(a) = ast { strip(a) } else { ast }
}

fn is_number(t: &T) -> bool {
    matches!(t, T::Int | T::Dec | T::Null)
}

/// One type for the results of `if`, `coalesce`, `min` and `max`.
pub fn join(a: &T, b: &T) -> Option<T> {
    Some(match (a, b) {
        (T::Null, x) | (x, T::Null) => x.clone(),
        (T::Int, T::Dec) | (T::Dec, T::Int) => T::Dec,
        (T::Words(x), T::Words(y)) => T::Words(x.iter().chain(y).cloned().collect()),
        (T::Words(_), T::Text) | (T::Text, T::Words(_)) => T::Text,
        (T::Words(w), T::Choice(o)) | (T::Choice(o), T::Words(w)) if w.iter().all(|w| o.contains(w)) => T::Choice(o.clone()),
        (T::List(_), _) => return None,
        (x, y) if x == y => x.clone(),
        _ => return None,
    })
}

/// Can a value of type `from` be stored where `to` is expected? Lists are looked at by their plain copy.
pub fn fits(from: &T, to: &T) -> bool {
    match (from, to) {
        (T::List(_), _) => false,
        (T::Null, _) | (T::Int, T::Dec) | (T::Words(_), T::Text) => true,
        (T::Choice(a), T::Choice(b)) | (T::Choices(a), T::Choices(b)) => a.iter().all(|w| b.contains(w)),
        (T::Words(a), T::Choice(b)) => a.iter().all(|w| b.contains(w)),
        (a, b) => a == b,
    }
}

impl Checker<'_> {
    fn fault<X>(&self, code: &'static str, why: impl Into<String>) -> Option<X> {
        self.l.fault(code, &self.at, why);
        None
    }
    fn bad_type<X>(&self, why: impl Into<String>) -> Option<X> {
        self.fault("bad_type", why)
    }

    pub fn parse(&self, src: &str) -> Option<Ast> {
        parse(src).map_or_else(|f| self.parse_fault(f), Some)
    }
    fn parse_fault<X>(&self, f: ParseFault) -> Option<X> {
        match f {
            ParseFault::Expression(why) => self.fault("bad_expression", why),
            ParseFault::Complex(why) => self.fault("too_complex", why),
        }
    }

    pub fn any(&self, src: &str) -> Typed {
        self.typed(&self.parse(src)?)
    }
    /// An expression that must give a value that fits `t`.
    pub fn fitting(&self, src: &str, t: &T) -> Option<Ex> {
        let (ex, from) = self.any(src)?;
        if fits(&from, t) { Some(ex) } else { self.bad_type(format!("{} does not fit {}", self.l.show(&from), self.l.show(t))) }
    }
    pub fn condition(&self, src: &str) -> Option<Ex> {
        self.fitting(src, &T::Bool)
    }
    pub fn number(&self, src: &str) -> Option<(Ex, T)> {
        let (ex, t) = self.any(src)?;
        if is_number(&t) { Some((ex, t)) } else { self.bad_type(format!("{} is not a number", self.l.show(&t))) }
    }

    /// The value of a `calendar` key.
    pub fn calendar(&self, src: &str) -> Option<CalendarUse> {
        let (name, of) = parse_calendar(src).map_or_else(|f| self.parse_fault(f), Some)?;
        self.calendar_use(&name, of.as_ref())
    }
    fn calendar_use(&self, name: &str, of: Option<&Ast>) -> Option<CalendarUse> {
        let Some(calendar) = self.l.calendar_index(name) else { return self.fault("bad_name", format!("there is no Calendar {name}")) };
        self.l.uses(Node::Calendar(calendar));
        let per = self.l.calendar_per(calendar)?;
        let of = match (per, of) {
            (None, None) => None,
            (Some(ty), Some(x)) => {
                let (x, t) = self.typed(x)?;
                if !fits(&t, &T::Ref(ty)) {
                    return self.bad_type(format!("{name} is one Calendar for each {}", self.l.type_name(ty)));
                }
                Some(Box::new(x))
            }
            (None, Some(_)) => return self.bad_type(format!("{name} is one Calendar for all")),
            (Some(_), None) => return self.bad_type(format!("{name} needs its record: {name}(x)")),
        };
        Some(CalendarUse { calendar, of })
    }

    pub fn typed(&self, ast: &Ast) -> Typed {
        Some(match ast {
            Ast::Paren(a) => return self.typed(a),
            Ast::Num(n) => (Ex::Lit(Val::Num(n.clone())), if n.is_integer() { T::Int } else { T::Dec }),
            Ast::Dur(d) => (Ex::Lit(Val::Dur(*d)), T::Dur),
            Ast::Text(s) => (Ex::Lit(Val::text(s)), T::Words(vec![s.clone()])),
            Ast::Bool(b) => (Ex::Lit(Val::Bool(*b)), T::Bool),
            Ast::Null => (Ex::Lit(Val::Null), T::Null),
            Ast::Path(p) if p.len() == 2 && p[0] == "actor" && p[1] == "role" => return self.bad_type("actor.role is only for =, != and in"),
            Ast::Path(p) => return self.path(p),
            Ast::Not(a) => (Ex::Not(self.truth(a)?.into()), T::Bool),
            Ast::And(a, b) | Ast::Or(a, b) => {
                let (x, y) = (self.truth(a), self.truth(b)); // both, so that both faults are told
                let (x, y) = (x?.into(), y?.into());
                (if matches!(ast, Ast::And(..)) { Ex::And(x, y) } else { Ex::Or(x, y) }, T::Bool)
            }
            Ast::Cmp(op, a, b) => (self.compare(*op, a, b)?, T::Bool),
            Ast::IsNull(a, is) => {
                let (x, t) = self.operand(a)?;
                if matches!(t, T::List(_)) {
                    return self.bad_type("a list is never null");
                }
                (Ex::IsNull(x.into(), *is), T::Bool)
            }
            Ast::In(a, all) => (self.is_in(a, all)?, T::Bool),
            Ast::Add(a, b) | Ast::Sub(a, b) => {
                let minus = matches!(ast, Ast::Sub(..));
                let (a, b) = (self.typed(a), self.typed(b));
                let ((x, ta), (y, tb)) = (a?, b?);
                if matches!(ta, T::Day | T::Time) && matches!(tb, T::Dur | T::Null) || ta == T::Null && tb == T::Dur {
                    if ta == T::Day && exact_unit(&y) {
                        return self.bad_type("minutes and hours cannot be added to a day");
                    }
                    return Some((Ex::Shift(x.into(), y.into(), minus), ta));
                }
                let t = self.arithmetic(&ta, &tb)?;
                (if minus { Ex::Sub(x.into(), y.into()) } else { Ex::Add(x.into(), y.into()) }, t)
            }
            Ast::Mul(a, b) => {
                let (a, b) = (self.typed(a), self.typed(b));
                let ((x, ta), (y, tb)) = (a?, b?);
                let t = self.arithmetic(&ta, &tb)?;
                (Ex::Mul(x.into(), y.into()), t)
            }
            Ast::Div(a, n) => {
                let (x, t) = self.typed(a)?;
                self.arithmetic(&t, &T::Dec)?;
                (Ex::Div(x.into(), n.clone()), T::Dec)
            }
            Ast::Call(name, args, suffix) => return self.call(name, args, suffix.as_deref()),
        })
    }

    fn arithmetic(&self, a: &T, b: &T) -> Option<T> {
        if is_number(a) && is_number(b) { join(a, b) } else { self.bad_type(format!("no arithmetic between {} and {}", self.l.show(a), self.l.show(b))) }
    }

    fn truth(&self, ast: &Ast) -> Option<Ex> {
        let (x, t) = self.typed(ast)?;
        if matches!(t, T::Bool | T::Null) { Some(x) } else { self.bad_type(format!("{} is not a condition", self.l.show(&t))) }
    }

    /// A side of `=`, `!=`, `in`, where `actor.role` is allowed too.
    fn operand(&self, ast: &Ast) -> Typed {
        match strip(ast) {
            Ast::Path(p) if p.len() == 2 && p[0] == "actor" && p[1] == "role" => {
                if !self.s.actor {
                    return self.fault("bad_name", "actor cannot be used here");
                }
                Some((Ex::ActorRole, T::Choice(Arc::new(self.l.roles.clone()))))
            }
            other => self.typed(other),
        }
    }

    fn is_actor_id(&self, ast: &Ast) -> bool {
        self.s.actor && matches!(strip(ast), Ast::Path(p) if p.len() == 2 && p[0] == "actor" && p[1] == "id")
    }

    fn compare(&self, op: Op, a: &Ast, b: &Ast) -> Option<Ex> {
        let equality = matches!(op, Op::Eq | Op::Ne);
        if equality {
            // `actor.id` beside a text literal is 'admin' for the back office (§5.2).
            for (x, y) in [(a, b), (b, a)] {
                if let (true, Ast::Text(word)) = (self.is_actor_id(x), strip(y)) {
                    let same = if word == "admin" { Ex::IsAdmin } else { Ex::Lit(Val::Bool(false)) };
                    return Some(if op == Op::Eq { same } else { Ex::Not(same.into()) });
                }
            }
        }
        let side = |x: &Ast| if equality { self.operand(x) } else { self.typed(x) };
        let (a, b) = (side(a), side(b));
        let ((x, ta), (y, tb)) = (a?, b?);
        let rank = if equality {
            if !equal_types(&ta, &tb) {
                return self.bad_type(format!("{} is never equal to {}", self.l.show(&ta), self.l.show(&tb)));
            }
            None
        } else {
            match (&ta, &tb) {
                (T::Choice(a), T::Choice(b)) if a == b => Some(a.clone()),
                (T::Choice(o), T::Words(w)) | (T::Words(w), T::Choice(o)) if w.iter().all(|w| o.contains(w)) => Some(o.clone()),
                (T::Null, T::Null | T::Choice(_)) | (T::Choice(_), T::Null) => None,
                _ if join(&ta, &tb).is_some_and(|t| matches!(t, T::Int | T::Dec | T::Day | T::Time | T::Month | T::Dur)) => None,
                _ => return self.bad_type(format!("{} and {} have no order", self.l.show(&ta), self.l.show(&tb))),
            }
        };
        Some(Ex::Cmp(op, rank, x.into(), y.into()))
    }

    fn is_in(&self, a: &Ast, all: &[Ast]) -> Option<Ex> {
        if self.is_actor_id(a) && all.iter().any(|x| matches!(x, Ast::Text(_))) {
            if !all.iter().all(|x| matches!(x, Ast::Text(_) | Ast::Null)) {
                return self.bad_type("actor.id in a list of different things");
            }
            return Some(if all.contains(&Ast::Text("admin".into())) { Ex::IsAdmin } else { Ex::Lit(Val::Bool(false)) });
        }
        let (x, t) = self.operand(a)?;
        let mut vals = Vec::new();
        for lit in all {
            let (Ex::Lit(v), tl) = self.typed(lit)? else { return self.bad_type("only literals") };
            if !equal_types(&t, &tl) {
                return self.bad_type(format!("{} is never equal to {}", self.l.show(&t), self.l.show(&tl)));
            }
            vals.push(v);
        }
        Some(Ex::In(x.into(), vals))
    }

    fn path(&self, p: &[String]) -> Typed {
        let unknown = |name: &str| self.fault("bad_name", format!("{name} cannot be used here"));
        let root = p[0].as_str();
        let s = self.s;
        let record = |ty: Option<TyId>, src: Src| match ty {
            Some(ty) if p.len() > 1 => self.follow(src, ty, &p[1..], 0),
            _ => unknown(&p.join(".")),
        };
        match (root, p.len()) {
            ("rec", _) => record(s.rec, Src::Rec),
            ("new", _) => record(s.new, Src::New),
            ("row", _) => record(s.row, Src::Row),
            ("outer", _) => record(s.outer, Src::Outer),
            ("item", _) => record(s.item, Src::Item),
            ("input", _) => record(s.input, Src::Input),
            ("now", 1) if s.clock => Some((Ex::Now, T::Time)),
            ("today", 1) if s.clock => Some((Ex::Today, T::Day)),
            ("period", 1) if s.period => Some((Ex::Period, T::Day)),
            ("code_matches", 1) if s.code_matches => Some((Ex::CodeMatches, T::Bool)),
            ("actor", n) if s.actor && n > 1 && p[1] == "id" => match self.l.actor_ty {
                Some(ty) if n == 2 => Some((Ex::ActorId, T::Ref(ty))),
                Some(ty) => self.follow(Src::Of(Ex::ActorId.into(), ty), ty, &p[2..], 1),
                None if n == 2 => Some((Ex::Lit(Val::Null), T::Null)),
                None => unknown(&p.join(".")),
            },
            ("calc" | "rate" | "tally", n) if n > 1 => {
                let allowed = if root == "tally" { s.tally } else { s.calc };
                if s.in_tally {
                    return self.fault("cycle", format!("the filter of a Tally cannot use {root}"));
                }
                if !allowed {
                    return unknown(&p.join("."));
                }
                let (ex, t) = match root {
                    "calc" => (Ex::Calc(self.l.calc(&p[1], s, &self.at)?), T::Int),
                    "rate" => {
                        let rate = self.l.rate(&p[1], s, &self.at)?;
                        let t = rate.gives.clone();
                        (Ex::Rate(rate), t)
                    }
                    _ => {
                        let tally = self.l.tally(&p[1], s, &self.at)?;
                        let t = tally.t.clone();
                        (Ex::Tally(tally), t)
                    }
                };
                match (&t, n) {
                    (_, 2) => Some((ex, t)),
                    (T::Ref(ty), _) => self.follow(Src::Of(ex.into(), *ty), *ty, &p[2..], 1),
                    _ => unknown(&p.join(".")),
                }
            }
            _ => unknown(&p.join(".")),
        }
    }

    /// Fields one after the other from a record of type `ty`; `followed` references were followed before.
    fn follow(&self, src: Src, ty: TyId, names: &[String], followed: usize) -> Typed {
        if followed > 3 {
            return self.fault("too_complex", "a path follows at most 3 references");
        }
        let name = &names[0];
        let t = &self.l.types[ty];
        let field = t.field(name).filter(|f| t.fields[*f].sent || self.s.all_item_fields);
        let Some(f) = field else {
            return self.fault("bad_name", format!("{} has no field {name}", t.name));
        };
        let field = &t.fields[f];
        if field.code.is_some() {
            return self.fault("bad_name", format!("{name} is a Secret code, no expression can read it"));
        }
        if field.is_live() {
            if self.s.own_fields {
                return self.fault("bad_pair", format!("{name} is a live field, only stored ones can be used here"));
            }
            self.l.uses(Node::Live(ty, f));
        }
        if self.s.own_fields && matches!(field.source, Source::Children(_)) {
            return self.fault("bad_name", "only stored fields of the record itself can be used here");
        }
        let ft = field.t.clone()?; // a type that could not be read was told already
        let ex = Ex::Get(src, f);
        if names.len() == 1 {
            return Some((ex, ft));
        }
        match ft {
            T::Ref(_) if self.s.own_fields => self.fault("bad_name", "no reference can be followed here"),
            T::Ref(to) => self.follow(Src::Of(ex.into(), to), to, &names[1..], followed + 1),
            _ => self.fault("bad_name", format!("{name} is not a reference, it has no {}", names[1])),
        }
    }

    fn call(&self, name: &str, args: &[Ast], suffix: Option<&str>) -> Typed {
        let bad = |t: &T| self.bad_type(format!("{name} does not take {}", self.l.show(t)));
        let b = |x: Ex| Box::new(x);
        if let Some(kind) = name.strip_prefix("balance.").map(|n| (n, true)).or_else(|| name.strip_prefix("account.").map(|n| (n, false))) {
            return self.money(kind.0, kind.1, &args[0], suffix);
        }
        Some(match name {
            "if" => {
                let (c, x, y) = (self.truth(&args[0]), self.typed(&args[1]), self.typed(&args[2]));
                let (c, (x, tx), (y, ty)) = (c?, x?, y?);
                let Some(t) = join(&tx, &ty) else { return self.different(&tx, &ty) };
                (Ex::If(b(c), b(x), b(y)), t)
            }
            "coalesce" | "min" | "max" => {
                let all: Vec<Typed> = args.iter().map(|a| self.typed(a)).collect();
                let mut t = T::Null;
                let mut exs = Vec::new();
                for x in all {
                    let (x, tx) = x?;
                    match join(&t, &tx) {
                        Some(j) => t = j,
                        None => return self.different(&t, &tx),
                    }
                    exs.push(x);
                }
                if name == "coalesce" {
                    return Some((Ex::Coalesce(exs), t));
                }
                if !matches!(t, T::Int | T::Dec | T::Day | T::Time | T::Month | T::Null) {
                    return bad(&t);
                }
                (Ex::Extreme(exs, name == "max"), t)
            }
            "has_any" | "has_all" => {
                let (x, y) = (self.typed(&args[0]), self.typed(&args[1]));
                let ((x, tx), (y, ty)) = (x?, y?);
                match (&tx, &ty) {
                    (T::Choices(p), T::Choices(q)) if p == q => {}
                    (T::Choices(_) | T::Null, T::Null) | (T::Null, T::Choices(_)) => {}
                    _ => return self.different(&tx, &ty),
                }
                (if name == "has_any" { Ex::HasAny(b(x), b(y)) } else { Ex::HasAll(b(x), b(y)) }, T::Bool)
            }
            "size" => match self.typed(&args[0])? {
                (x, T::Choices(_) | T::Null) => (Ex::Size(b(x)), T::Int),
                (_, t) => return bad(&t),
            },
            "day" | "month" | "year" | "weekday" => {
                let (x, t) = self.typed(&args[0])?;
                if !matches!(t, T::Day | T::Time | T::Null) {
                    return bad(&t);
                }
                match name {
                    "day" => (Ex::DayOf(b(x)), T::Day),
                    "month" => (Ex::MonthOf(b(x)), T::Month),
                    "year" => (Ex::YearOf(b(x)), T::Int),
                    _ => (Ex::WeekdayOf(b(x)), T::Choice(Arc::new(WEEKDAYS.map(String::from).to_vec()))),
                }
            }
            "start_of" => {
                let unit = self.word(&args[0], &["week", "month", "year"]);
                let x = self.typed(&args[1]);
                let (unit, (x, t)) = (Unit::from_word(unit?)?, x?);
                if !matches!(t, T::Day | T::Time | T::Null) && !(t == T::Int && unit == Unit::Year) {
                    return bad(&t);
                }
                (Ex::StartOf(unit, b(x)), T::Day)
            }
            "minutes" | "hours" | "days" | "months" => {
                let (x, t) = self.typed(&args[0])?;
                if !matches!(t, T::Int | T::Null) {
                    return bad(&t);
                }
                let unit = Unit::from_word(&name[..name.len() - 1])?;
                (Ex::MakeDur(unit, b(x)), T::Dur)
            }
            "elapsed" => {
                let (x, y) = (self.typed(&args[0]), self.typed(&args[1]));
                let unit = self.word(&args[2], &["minute", "hour", "day", "week", "month", "year"]);
                let up = self.word(&args[3], &["up", "down"]);
                let ((x, tx), (y, ty), unit, up) = (x?, y?, Unit::from_word(unit?)?, up? == "up");
                let ex = Ex::Elapsed { from: b(x), to: b(y), unit, up };
                self.elapsed(&tx, &ty, unit)?;
                (ex, T::Int)
            }
            "next_open" | "open_days" => {
                let calendar = match &args[0] {
                    Ast::Path(p) => self.calendar_use(&p[0], None),
                    Ast::Call(name, of, _) => self.calendar_use(name, of.first()),
                    _ => None,
                };
                let days: Vec<Typed> = args[1..].iter().map(|a| self.typed(a)).collect();
                let calendar = calendar?;
                let mut t = T::Null;
                let mut exs = Vec::new();
                for d in days {
                    let (x, tx) = d?;
                    match join(&t, &tx) {
                        Some(j) if matches!(j, T::Day | T::Time | T::Null) => t = j,
                        Some(j) => return bad(&j),
                        None => return self.different(&t, &tx),
                    }
                    exs.push(x);
                }
                match (exs.pop()?, exs.pop()) {
                    (to, Some(from)) => (Ex::OpenDays(calendar, b(from), b(to)), T::Int),
                    (x, None) => (Ex::NextOpen(calendar, b(x)), t),
                }
            }
            "prior" => return self.prior(&args[0], &args[1], suffix?),
            _ => return self.fault("bad_expression", format!("unknown function {name}")),
        })
    }

    fn different<X>(&self, a: &T, b: &T) -> Option<X> {
        self.bad_type(format!("{} and {} are not of one type", self.l.show(a), self.l.show(b)))
    }

    /// The types of the ends of `elapsed` and of the step `time`.
    pub fn elapsed(&self, from: &T, to: &T, unit: Unit) -> Option<()> {
        match join(from, to) {
            Some(T::Time | T::Null) => Some(()),
            Some(T::Day) if !unit.is_exact() => Some(()),
            Some(T::Day) => self.bad_type("days have no minutes and no hours"),
            Some(t) => self.bad_type(format!("nothing elapses between {}", self.l.show(&t))),
            None => self.different(from, to),
        }
    }

    fn word<'w>(&self, ast: &'w Ast, allowed: &[&str]) -> Option<&'w str> {
        match strip(ast) {
            Ast::Text(w) if allowed.contains(&w.as_str()) => Some(w),
            _ => self.bad_type(format!("expected one of {}", allowed.join(", "))),
        }
    }

    fn money(&self, name: &str, balance: bool, x: &Ast, suffix: Option<&str>) -> Typed {
        let what = if balance { "Balance" } else { "Receivable" };
        if !self.s.money {
            return self.fault("bad_name", format!("the {what} {name} cannot be used here"));
        }
        let found = if balance { self.l.balance_index(name) } else { self.l.receivable_index(name) };
        let Some((index, of)) = found else { return self.fault("bad_name", format!("there is no {what} {name}")) };
        self.l.uses(if balance { Node::Balance(index) } else { Node::Account(index) });
        let field = match suffix {
            None => AccountField::Owed,
            Some("owed") => AccountField::Owed,
            Some("total_open") => AccountField::TotalOpen,
            Some("credit") => AccountField::Credit,
            Some("open_due_count") => AccountField::OpenDueCount,
            Some(other) => return self.fault("bad_name", format!("an account has no {other}")),
        };
        let (x, t) = self.typed(x)?;
        let of = of?;
        if !fits(&t, &T::Ref(of)) {
            return self.bad_type(format!("the holder is a {}, not {}", self.l.type_name(of), self.l.show(&t)));
        }
        Some((if balance { Ex::Balance(index, x.into()) } else { Ex::Account(index, x.into(), field) }, T::Int))
    }

    /// `prior(l, item.f).g` (§9.17).
    fn prior(&self, list: &Ast, key: &Ast, give: &str) -> Typed {
        if self.s.item.is_none() {
            return self.fault("bad_name", "prior is only for the step lines");
        }
        let (list, t) = self.typed(list)?;
        let T::List(items) = t else { return self.bad_type("the first argument of prior is a list") };
        if !matches!(list, Ex::Get(Src::Rec | Src::New | Src::Input | Src::Of(..), _)) {
            return self.fault("bad_name", "the list of prior begins at rec, new or input");
        }
        let Ast::Path(p) = strip(key) else { return self.bad_type("the second argument of prior is item.f") };
        if p.len() != 2 || p[0] != "item" {
            return self.bad_type("the second argument of prior is item.f");
        }
        let (value, tv) = self.typed(key)?;
        let form = &self.l.types[items];
        let same = form.field(&p[1]).filter(|k| form.fields[*k].t.as_ref() == Some(&tv) && matches!(tv, T::Ref(_)));
        let Some(same) = same else { return self.bad_type(format!("the items of the list have no reference {} of the same type", p[1])) };
        let Some(give) = form.field(give).filter(|g| form.fields[*g].code.is_none()) else {
            return self.fault("bad_name", format!("the items of the list have no field {give}"));
        };
        let t = form.fields[give].t.clone()?;
        Some((Ex::Prior { list: list.into(), key: same, value: value.into(), give }, t))
    }
}

fn equal_types(a: &T, b: &T) -> bool {
    match (a, b) {
        (T::Choices(_) | T::List(_), _) | (_, T::Choices(_) | T::List(_)) => false,
        (T::Choice(_), T::Choice(_)) => true,
        _ => join(a, b).is_some(),
    }
}

/// A duration that is in minutes or hours for sure, at least in one of its branches.
fn exact_unit(ex: &Ex) -> bool {
    match ex {
        Ex::Lit(Val::Dur(Duration { unit, .. })) | Ex::MakeDur(unit, _) => unit.is_exact(),
        Ex::If(_, a, b) => exact_unit(a) || exact_unit(b),
        Ex::Coalesce(all) => all.iter().any(exact_unit),
        _ => false,
    }
}
