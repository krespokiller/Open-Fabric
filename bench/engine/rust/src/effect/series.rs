//! Series (§9.19): records or charges for each period and each subject.

use super::Change;
use super::ledger::NewCharge;
use super::row::index;
use crate::db::{P, Res, Stop, refuse};
use crate::model::{Creates, Series};
use crate::num::{self, Round as Rounding};
use crate::refusal::Refusal;
use crate::run::calendar::Whose;
use crate::run::{Env, Run};
use crate::time::{self, Duration};
use crate::value::{Rec, Val};
use num_bigint::BigInt;
use num_traits::Signed;

/// Periods × subjects of one entry (§9.19).
const MOST: usize = 1000;

/// One record to create, or the refusal that stands in its place.
pub struct Round {
    series: usize,
    what: Result<One, Refusal>,
}
struct One {
    /// 0: the series has no subjects.
    subject: i64,
    period: i64,
    calendar: Option<(usize, Whose)>,
    thing: Thing,
}
enum Thing {
    Record(Rec),
    Charge(Box<NewCharge>),
}

/// The days on which the periods begin. `skip`: those before this day are counted but left out.
fn periods(s: &Series, first: i64, count: Option<i64>, until: Option<i64>, skip: Option<i64>) -> Res<Vec<i64>> {
    let monday = first - time::weekday(first);
    let begin = |i: i64| -> Option<i64> {
        if s.weekdays.is_empty() {
            return time::add_to_day(first, Duration { n: i.checked_mul(s.n)?, unit: s.unit });
        }
        let len = i64::try_from(s.weekdays.len()).ok()?;
        let day = *s.weekdays.get(usize::try_from(i % len).ok()?)?;
        Some(monday + (i / len).checked_mul(7 * s.n)? + day)
    };
    let mut all = Vec::new();
    let mut counted = 0;
    for i in 0.. {
        if count.is_some_and(|c| counted >= c) {
            break;
        }
        let Some(day) = begin(i) else { return refuse("overflow") };
        if until.is_some_and(|u| day > u) {
            break;
        }
        if day < first {
            continue; // the days of the first week before `first` are no periods
        }
        if !time::day_ok(day) {
            return refuse("overflow");
        }
        counted += 1;
        if skip.is_none_or(|today| day >= today) {
            all.push(day);
        }
        if all.len() > MOST {
            return refuse("too_many");
        }
    }
    Ok(all)
}

impl Run<'_> {
    /// Works everything out before the first write (step 10).
    pub fn plan_series(&self, action: usize, env: &Env) -> Res<Vec<Round>> {
        let mut all = Vec::new();
        for (i, s) in self.m.series.iter().enumerate().filter(|(_, s)| s.action == action) {
            if !self.has_role(s.applies.roles.as_ref()) {
                continue;
            }
            let subjects = match &s.for_each {
                None => vec![None],
                Some((ty, filter)) => self.all(*ty, filter.as_ref(), env)?.into_iter().map(Some).collect(),
            };
            let before = all.len();
            for row in subjects {
                let env = Env { row, ..env.clone() };
                if !self.holds(s.applies.when.as_ref(), &env)? {
                    continue;
                }
                match self.rounds(s, &env)? {
                    Ok(rounds) => all.extend(rounds.into_iter().map(|r| Round { series: i, what: Ok(r) })),
                    Err(r) => all.push(Round { series: i, what: Err(r) }),
                }
                if all.len() - before > MOST {
                    return refuse("too_many");
                }
            }
        }
        Ok(all)
    }

    /// The records for one subject. The inner refusal waits until its turn in step 12.
    fn rounds(&self, s: &Series, env: &Env) -> Res<Result<Vec<One>, Refusal>> {
        let no_value = || Ok(Err(Refusal::plain("no_value")));
        let first = self.eval(&s.first, env)?;
        let (count, until) = match &s.end {
            Ok(count) => (self.eval(count, env)?, Val::Null),
            Err(until) => (Val::Null, self.eval(until, env)?),
        };
        let Some(first) = first.as_day() else { return no_value() };
        if count.is_null() && until.is_null() {
            return no_value();
        }
        let count = count.as_num().map(|n| num::to_i64(n).unwrap_or(if n.is_negative() { 0 } else { i64::MAX }));
        let periods = periods(s, first, count, until.as_day(), s.skip_past.then_some(self.today))?;
        let amounts = match &s.amount {
            None => vec![Val::Null; periods.len()],
            Some((ex, split)) => {
                let whole = self.eval(ex, env)?;
                if periods.is_empty() {
                    return Ok(Ok(Vec::new()));
                }
                let Some(n) = whole.as_num() else { return no_value() };
                if n.is_negative() && (*split || matches!(s.creates, Creates::Charge { .. })) {
                    return Ok(Err(Refusal::plain("bad_amount")));
                }
                if *split {
                    let parts = num::int(i64::try_from(periods.len()).unwrap_or(1));
                    let each = num::round(&(n / &parts), Rounding::Down, &BigInt::from(1));
                    let mut all = vec![Val::Num(each.clone()); periods.len()];
                    let rest = if s.leftover_first { 0 } else { periods.len() - 1 };
                    all[rest] = Val::Num(&each + (n - &each * parts));
                    all
                } else {
                    vec![whole; periods.len()]
                }
            }
        };
        let subject = env.row.as_ref().map_or(0, |r| r.id());
        let mut all = Vec::with_capacity(periods.len());
        for (period, amount) in periods.into_iter().zip(amounts) {
            let env = Env { period: Some(period), ..env.clone() };
            let calendar = match &s.calendar {
                Some(c) => Some((c.calendar, self.calendar_of(c, &env)?)),
                None => None,
            };
            let thing = match &s.creates {
                Creates::Record { ty, fields, into } => {
                    let mut new = self.blank(*ty)?;
                    for (f, ex) in fields {
                        new.vals[*f] = self.stored(self.m.field(*ty, *f), self.eval(ex, &env)?)?;
                    }
                    if let Some(f) = into {
                        new.vals[*f] = self.stored(self.m.field(*ty, *f), amount)?;
                    }
                    Thing::Record(new)
                }
                Creates::Charge { receivable, debtor, due, kind } => {
                    let due = due.as_ref().map_or(Ok(Val::Day(period)), |d| self.eval(d, &env))?;
                    let debtor = self.eval(debtor, &env)?;
                    Thing::Charge(Box::new(NewCharge { receivable: *receivable, debtor, amount, due, kind: kind.clone(), period: Val::Day(period), lines: Vec::new() }))
                }
            };
            all.push(One { subject, period, calendar, thing });
        }
        Ok(Ok(all))
    }

    /// Creates what was planned, in step 12, after the target `c` was written.
    pub fn write_series(&self, rounds: Vec<Round>, c: &Change) -> Res<()> {
        for r in rounds {
            let s = &self.m.series[r.series];
            let one = r.what.map_err(Stop::Refuse)?;
            if !s.skip {
                self.one_round(r.series, s, one, c)?;
                continue;
            }
            self.s.by_interval.set(false);
            let done = self.attempt(|| {
                let (ty, id) = self.one_round(r.series, s, one, c)?;
                self.conflicts_now(s, ty, id, c)
            })?;
            if let Err(refusal) = done {
                let conflict = ["period_exists", "closed_day", "duplicate", "over_limit"].contains(&refusal.reason) || self.s.by_interval.get();
                if !conflict {
                    return Err(Stop::Refuse(refusal));
                }
            }
        }
        Ok(())
    }

    fn one_round(&self, i: usize, s: &Series, one: One, c: &Change) -> Res<(usize, i64)> {
        let key = [index(i), P::Int(c.new.id()), P::Int(one.subject), P::Day(one.period)];
        if self.db.first("SELECT 1 FROM engine.series_made WHERE entry = $1::bigint AND target = $2::bigint AND subject = $3::bigint AND period = $4::date", &key)?.is_some() {
            return Err(Stop::Refuse(Refusal::of("period_exists", &s.spec)));
        }
        if let Some((calendar, whose)) = one.calendar {
            if !self.is_open(calendar, whose, &Val::Day(one.period))? {
                return refuse("closed_day");
            }
        }
        let made = match one.thing {
            Thing::Record(new) => {
                let done = self.store(Change::creation(self, new))?;
                (done.ty, done.new.id())
            }
            Thing::Charge(charge) => (self.m.receivables[charge.receivable].charge_ty, self.write_charge(&charge)?),
        };
        self.db.exec("INSERT INTO engine.series_made VALUES ($1::bigint, $2::bigint, $3::bigint, $4::date)", &key)?;
        Ok(made)
    }

    /// With `skip`, a record that would break a Unique key or a limit of this action is a conflict too.
    fn conflicts_now(&self, s: &Series, ty: usize, id: i64, c: &Change) -> Res<()> {
        let Some(r) = self.record(ty, id)? else { return Ok(()) };
        for u in self.m.uniques.iter().filter(|u| u.ty == ty) {
            if self.is_doubled(u, &r)? {
                return refuse("duplicate");
            }
        }
        self.check_limits(self.m.actions[s.action].limits.iter().filter(|l| l.tally.over == ty), &c.env())
    }
}
