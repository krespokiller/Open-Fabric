//! Days, instants and durations (§4). A day is a number of days since 1970-01-01, a month a number of
//! months since 1970-01, an instant a number of milliseconds since 1970-01-01T00:00:00Z.
//! The functions here have no limits of range; `Day`, `Time` and `Month` values are checked where they
//! become values of an expression.

use jiff::{Timestamp, civil, tz::TimeZone};

pub const DAY_MS: i64 = 86_400_000;

pub fn civil(day: i64) -> (i64, i64, i64) {
    // Days to year, month, day in the proleptic Gregorian calendar, by eras of 400 years that begin in March.
    let z = day + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (yoe + era * 400 + i64::from(m <= 2), m, doy - (153 * mp + 2) / 5 + 1)
}

pub fn from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = y - i64::from(m <= 2);
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468
}

pub fn month_of(day: i64) -> i64 {
    let (y, m, _) = civil(day);
    (y - 1970) * 12 + m - 1
}
/// First day of a month.
pub fn month_start(month: i64) -> i64 {
    from_civil(1970 + month.div_euclid(12), month.rem_euclid(12) + 1, 1)
}
/// 0 is Monday.
pub fn weekday(day: i64) -> i64 {
    (day + 3).rem_euclid(7)
}
/// Keeps the number of the day, or takes the last day of the month.
pub fn add_months(day: i64, n: i64) -> i64 {
    let (_, _, d) = civil(day);
    let start = month_start(month_of(day) + n);
    let last = month_start(month_of(day) + n + 1) - 1;
    (start + d - 1).min(last)
}

pub fn day_ok(d: i64) -> bool {
    (from_civil(1900, 1, 1)..=from_civil(2999, 12, 31)).contains(&d)
}
pub fn month_ok(m: i64) -> bool {
    (-840..=12_359).contains(&m)
}
pub fn time_ok(t: i64) -> bool {
    (0..from_civil(3000, 1, 1) * DAY_MS).contains(&t)
}

fn digits(s: &str, n: usize) -> Option<i64> {
    if s.len() == n && s.bytes().all(|b| b.is_ascii_digit()) { s.parse().ok() } else { None }
}

pub fn parse_day(s: &str) -> Option<i64> {
    let mut p = s.split('-');
    let (y, m, d) = (digits(p.next()?, 4)?, digits(p.next()?, 2)?, digits(p.next()?, 2)?);
    let day = from_civil(y, m, d);
    (p.next().is_none() && (1..=12).contains(&m) && civil(day) == (y, m, d) && day_ok(day)).then_some(day)
}
pub fn parse_month(s: &str) -> Option<i64> {
    let (y, m) = s.split_once('-')?;
    let (y, m) = (digits(y, 4)?, digits(m, 2)?);
    let month = (y - 1970) * 12 + m - 1;
    ((1..=12).contains(&m) && month_ok(month)).then_some(month)
}
/// `hh:mm` as minutes; 24:00 is accepted, the caller decides if it is legal.
pub fn parse_clock(s: &str) -> Option<i64> {
    let (h, m) = s.split_once(':')?;
    let (h, m) = (digits(h, 2)?, digits(m, 2)?);
    (h < 24 && m < 60 || (h, m) == (24, 0)).then_some(h * 60 + m)
}
/// §4.1. Digits after the third of the fraction are cut off.
pub fn parse_time(s: &str) -> Option<i64> {
    let (day, rest) = s.split_once('T')?;
    let mut p = day.split('-');
    let (y, m, d) = (digits(p.next()?, 4)?, digits(p.next()?, 2)?, digits(p.next()?, 2)?);
    let day = from_civil(y, m, d);
    if p.next().is_some() || !(1..=12).contains(&m) || civil(day) != (y, m, d) {
        return None;
    }
    let at = rest.find(['Z', '+', '-'])?;
    let (clock, zone) = rest.split_at(at);
    let offset = if zone == "Z" {
        0
    } else {
        let minutes = parse_clock(&zone[1..]).filter(|m| *m < 1440)?;
        if zone.starts_with('-') { -minutes } else { minutes }
    };
    let (hms, frac) = clock.split_once('.').map_or((clock, None), |(a, b)| (a, Some(b)));
    let ms = match frac {
        None => 0,
        Some(f) if (1..=9).contains(&f.len()) && f.bytes().all(|b| b.is_ascii_digit()) => format!("{f:0<3}")[..3].parse().ok()?,
        Some(_) => return None,
    };
    let (hm, sec) = (hms.get(..5)?, hms.get(5..)?);
    let sec = digits(sec.strip_prefix(':')?, 2).filter(|s| *s < 60)?;
    let minutes = parse_clock(hm).filter(|m| *m < 1440)?;
    let t = day * DAY_MS + (minutes - offset) * 60_000 + sec * 1000 + ms;
    time_ok(t).then_some(t)
}

pub fn write_day(day: i64) -> String {
    let (y, m, d) = civil(day);
    format!("{y:04}-{m:02}-{d:02}")
}
pub fn write_month(month: i64) -> String {
    write_day(month_start(month))[..7].to_string()
}
pub fn write_time(t: i64) -> String {
    let (s, ms) = (t.rem_euclid(DAY_MS) / 1000, t.rem_euclid(1000));
    let frac = if ms == 0 { String::new() } else { format!(".{ms:03}") };
    format!("{}T{:02}:{:02}:{:02}{frac}Z", write_day(t.div_euclid(DAY_MS)), s / 3600, s / 60 % 60, s % 60)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Unit {
    Minute,
    Hour,
    Day,
    Week,
    Month,
    Year,
}

impl Unit {
    pub fn suffix(self) -> &'static str {
        match self {
            Unit::Minute => "min",
            Unit::Hour => "h",
            Unit::Day => "d",
            Unit::Week => "w",
            Unit::Month => "mo",
            Unit::Year => "y",
        }
    }
    pub fn from_suffix(s: &str) -> Option<Unit> {
        [Unit::Minute, Unit::Hour, Unit::Day, Unit::Week, Unit::Month, Unit::Year].into_iter().find(|u| u.suffix() == s)
    }
    pub fn from_word(s: &str) -> Option<Unit> {
        Some(match s {
            "minute" => Unit::Minute,
            "hour" => Unit::Hour,
            "day" => Unit::Day,
            "week" => Unit::Week,
            "month" => Unit::Month,
            "year" => Unit::Year,
            _ => return None,
        })
    }
    fn nominal_minutes(self) -> i64 {
        match self {
            Unit::Minute => 1,
            Unit::Hour => 60,
            Unit::Day => 1440,
            Unit::Week => 7 * 1440,
            Unit::Month => 30 * 1440,
            Unit::Year => 360 * 1440,
        }
    }
    /// `min` and `h` are exact time; the others move the date.
    pub fn is_exact(self) -> bool {
        matches!(self, Unit::Minute | Unit::Hour)
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub struct Duration {
    pub n: i64,
    pub unit: Unit,
}

impl Duration {
    pub fn parse(s: &str) -> Option<Duration> {
        let at = s.find(|c: char| !c.is_ascii_digit())?;
        let (n, unit) = s.split_at(at);
        let legal = !n.is_empty() && n.len() <= 9 && (n == "0" || !n.starts_with('0'));
        Some(Duration { n: n.parse().ok().filter(|_| legal)?, unit: Unit::from_suffix(unit)? })
    }
    pub fn nominal(self) -> i64 {
        self.n * self.unit.nominal_minutes()
    }
    pub fn neg(self) -> Duration {
        Duration { n: -self.n, ..self }
    }
}

impl std::fmt::Display for Duration {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}{}", self.n, self.unit.suffix())
    }
}

/// Moves a date. `None` for `min` and `h`, which a day does not have.
pub fn add_to_day(day: i64, d: Duration) -> Option<i64> {
    match d.unit {
        Unit::Day => Some(day + d.n),
        Unit::Week => Some(day + 7 * d.n),
        Unit::Month => Some(add_months(day, d.n)),
        Unit::Year => Some(add_months(day, 12 * d.n)),
        Unit::Minute | Unit::Hour => None,
    }
}

pub struct Zone(TimeZone);

impl Zone {
    /// Only an exact name of the IANA database, from the copy inside this program.
    pub fn named(name: &str) -> Option<Zone> {
        let db = jiff::tz::TimeZoneDatabase::bundled();
        if !db.available().any(|n| n.as_str() == name) {
            return None;
        }
        db.get(name).ok().map(Zone)
    }
    /// The local day and the milliseconds of the local time of day.
    pub fn local(&self, t: i64) -> (i64, i64) {
        let offset = Timestamp::from_millisecond(t).map_or(0, |ts| self.0.to_offset(ts).seconds());
        let wall = t + i64::from(offset) * 1000;
        (wall.div_euclid(DAY_MS), wall.rem_euclid(DAY_MS))
    }
    pub fn day(&self, t: i64) -> i64 {
        self.local(t).0
    }
    /// §4.2: a time that does not happen moves forward by the length of the jump; of two, the first.
    pub fn instant(&self, day: i64, ms: i64) -> i64 {
        let day = day + ms.div_euclid(DAY_MS);
        let ms = ms.rem_euclid(DAY_MS);
        let (y, m, d) = civil(day);
        let wall = day * DAY_MS + ms;
        let secs = ms / 1000;
        #[allow(clippy::cast_possible_truncation)] // years up to 9999, months, days, hours, minutes and seconds
        let clock = i16::try_from(y)
            .ok()
            .and_then(|y| civil::DateTime::new(y, m as i8, d as i8, (secs / 3600) as i8, (secs / 60 % 60) as i8, (secs % 60) as i8, 0).ok());
        let Some(clock) = clock else { return wall };
        let offset = match self.0.to_ambiguous_timestamp(clock).offset() {
            jiff::tz::AmbiguousOffset::Unambiguous { offset } => offset,
            jiff::tz::AmbiguousOffset::Gap { before, .. } | jiff::tz::AmbiguousOffset::Fold { before, .. } => before,
        };
        wall - i64::from(offset.seconds()) * 1000
    }
    pub fn day_start(&self, day: i64) -> i64 {
        self.instant(day, 0)
    }
    /// §4.3.
    pub fn add(&self, t: i64, d: Duration) -> i64 {
        if d.n == 0 {
            return t;
        }
        let (day, ms) = self.local(t);
        match add_to_day(day, d) {
            Some(day) => self.instant(day, ms),
            None => t + d.nominal() * 60_000,
        }
    }

    /// `elapsed` of §5.4 between two instants.
    pub fn elapsed(&self, a: i64, b: i64, unit: Unit, up: bool) -> i64 {
        if unit.is_exact() {
            let step = Duration { n: 1, unit }.nominal() * 60_000;
            return count_steps(a, b, (b - a) / step, up, |n| a + n * step);
        }
        let guess = days_to_units(self.day(b) - self.day(a), unit);
        count_steps(a, b, guess, up, |n| self.add(a, Duration { n, unit }))
    }
}

/// `elapsed` of §5.4 between two days.
pub fn elapsed_days(a: i64, b: i64, unit: Unit, up: bool) -> i64 {
    count_steps(a, b, days_to_units(b - a, unit), up, |n| add_to_day(a, Duration { n, unit }).unwrap_or(i64::MAX))
}

fn days_to_units(days: i64, unit: Unit) -> i64 {
    match unit {
        Unit::Week => days / 7,
        Unit::Month => days * 12 / 366,
        Unit::Year => days / 366,
        _ => days,
    }
}

/// The largest `n` with `at(n) <= b`, looked for near `guess`; one more if `up` and it does not end exactly at `b`.
fn count_steps(a: i64, b: i64, guess: i64, up: bool, at: impl Fn(i64) -> i64) -> i64 {
    if b <= a {
        return 0;
    }
    let mut n = guess.max(0);
    while n > 0 && at(n) > b {
        n -= 1;
    }
    while at(n + 1) <= b {
        n += 1;
    }
    if up && at(n) != b { n + 1 } else { n }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn t(s: &str) -> i64 {
        parse_time(s).unwrap()
    }
    fn d(s: &str) -> i64 {
        parse_day(s).unwrap()
    }
    fn dur(s: &str) -> Duration {
        Duration::parse(s).unwrap()
    }

    #[test]
    fn days_go_and_come_back() {
        for day in (from_civil(1890, 1, 1)..from_civil(3010, 1, 1)).step_by(17) {
            let (y, m, dd) = civil(day);
            assert_eq!(from_civil(y, m, dd), day);
        }
        assert_eq!(from_civil(1970, 1, 1), 0);
        assert_eq!(weekday(d("2027-03-28")), 6);
        assert_eq!(write_day(add_months(d("2027-01-31"), 1)), "2027-02-28");
        assert_eq!(write_day(add_months(d("2028-02-29"), -48)), "2024-02-29");
        assert_eq!(write_day(add_months(d("2028-02-29"), 12)), "2029-02-28");
    }

    #[test]
    fn reads_only_legal_forms() {
        assert_eq!(write_time(t("2027-03-28T09:00:00.1239+02:00")), "2027-03-28T07:00:00.123Z");
        assert_eq!(write_time(t("2027-03-28T09:00:00Z")), "2027-03-28T09:00:00Z");
        for s in ["2027-03-28T09:00:00", "2027-03-28t09:00:00Z", "2027-03-28T09:00:00z", "2027-03-28T24:00:00Z", "2027-03-28T09:00:60Z", "2027-02-29T09:00:00Z",
            "2027-03-28T09:00Z", "2027-03-28T09:00:00.Z", "2027-03-28T09:00:00.1234567890Z", "2027-03-28T09:00:00+24:00", "1969-12-31T23:59:59Z", "2027-03-28 09:00:00Z",
            "2027-03-28T09:00:00+0200", "3000-01-01T00:00:00Z", "2027-03-28T09:00:00ZZ", "é", "2027-03-28T0é:00Z"] {
            assert!(parse_time(s).is_none(), "{s}");
        }
        assert!(parse_time("1970-01-01T00:30:00+01:00").is_none());
        assert!(parse_time("2999-12-31T23:30:00-01:00").is_none());
        for s in ["2027-2-3", "2027-02-30", "1899-12-31", "3000-01-01", "+027-01-01", "2027-01-01x"] {
            assert!(parse_day(s).is_none(), "{s}");
        }
        assert!(parse_month("2027-13").is_none() && parse_month("1899-12").is_none() && parse_month("3000-01").is_none());
        assert_eq!(write_month(parse_month("1900-01").unwrap()), "1900-01");
        for s in ["", "5", "min", "05d", "1000000000d", "5 d", "5m", "-5d"] {
            assert!(Duration::parse(s).is_none(), "{s}");
        }
        assert_eq!(dur("90min").neg().to_string(), "-90min");
        assert_eq!(dur("1y").nominal(), dur("360d").nominal());
    }

    #[test]
    fn local_time_jumps() {
        let z = Zone::named("Europe/Amsterdam").unwrap();
        let at = |day: &str, h: i64, m: i64| write_time(z.instant(d(day), (h * 60 + m) * 60_000));
        assert_eq!(at("2027-03-28", 2, 30), "2027-03-28T01:30:00Z"); // 03:30 local
        assert_eq!(at("2027-10-31", 2, 30), "2027-10-31T00:30:00Z"); // the first of the two
        assert_eq!(write_time(z.add(t("2027-03-27T01:30:00Z"), dur("1d"))), "2027-03-28T01:30:00Z");
        assert_eq!(write_time(z.add(t("2027-10-31T01:30:00Z"), dur("0d"))), "2027-10-31T01:30:00Z");
        assert_eq!(write_time(z.add(t("2027-03-28T00:30:00Z"), dur("24h"))), "2027-03-29T00:30:00Z");
        assert_eq!(z.elapsed(t("2027-03-27T12:00:00Z"), t("2027-03-28T10:59:59Z"), Unit::Day, false), 0);
        assert_eq!(z.elapsed(t("2027-03-27T12:00:00Z"), t("2027-03-28T11:00:00Z"), Unit::Day, true), 1);
        // Midnight does not exist in Santiago on this day: the day begins at 01:00.
        let s = Zone::named("America/Santiago").unwrap();
        assert_eq!(write_time(s.day_start(d("2027-09-05"))), "2027-09-05T04:00:00Z");
        assert_eq!(s.day(t("2027-09-05T04:00:00Z")), d("2027-09-05"));
        assert!(Zone::named("Europe/amsterdam").is_none() && Zone::named("CET+1").is_none() && Zone::named("UTC").is_some());
        // The rule of the zone goes on for ever.
        assert_eq!(z.local(t("2900-07-01T12:00:00Z")).1, 14 * 3_600_000);
    }

    #[test]
    fn counts_elapsed_units() {
        let e = |a: &str, b: &str, u, up| elapsed_days(d(a), d(b), u, up);
        assert_eq!(e("2027-01-31", "2027-02-28", Unit::Month, false), 1);
        assert_eq!(e("2027-01-31", "2027-03-30", Unit::Month, false), 1);
        assert_eq!(e("2027-01-31", "2027-03-30", Unit::Month, true), 2);
        assert_eq!(e("2027-01-31", "2027-03-31", Unit::Month, true), 2);
        assert_eq!(e("2028-02-29", "2029-02-28", Unit::Year, false), 1);
        assert_eq!(e("2027-02-01", "2027-01-01", Unit::Day, true), 0);
        assert_eq!(e("1900-01-01", "2999-12-31", Unit::Year, false), 1099);
        let z = Zone::named("UTC").unwrap();
        assert_eq!(z.elapsed(0, 3_600_001, Unit::Hour, true), 2);
        assert_eq!(z.elapsed(0, 3_600_000, Unit::Hour, true), 1);
        assert_eq!(z.elapsed(0, 3_599_999, Unit::Hour, false), 0);
    }
}
