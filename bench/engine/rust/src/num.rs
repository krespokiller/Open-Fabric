//! Exact numbers (§3.4): fractions of whole numbers of any size, and the four ways of rounding.

use num_bigint::BigInt;
use num_integer::Integer;
use num_rational::BigRational;
use num_traits::{One, Signed, ToPrimitive, Zero};

pub type Num = BigRational;

/// The largest `int`, `money` and `ref`.
pub const MAX_INT: i64 = 9_007_199_254_740_991;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Round {
    HalfUp,
    HalfEven,
    Up,
    Down,
}

pub fn int(n: i64) -> Num {
    Num::from_integer(BigInt::from(n))
}

/// Digits with an optional sign and fraction. An exponent is not a number of the norm.
pub fn parse_number(s: &str) -> Option<Num> {
    let (neg, body) = s.strip_prefix('-').map_or((false, s), |r| (true, r));
    let (whole, frac) = body.split_once('.').unwrap_or((body, ""));
    if whole.is_empty() || !whole.bytes().chain(frac.bytes()).all(|b| b.is_ascii_digit()) {
        return None;
    }
    let frac = frac.trim_end_matches('0');
    let n: BigInt = format!("{whole}{frac}").parse().ok()?;
    let r = Num::new(n, BigInt::from(10).pow(u32::try_from(frac.len()).ok()?));
    Some(if neg { -r } else { r })
}

/// The same for numbers from outside: one with more digits than a stored value can have is no legal value, and
/// a million digits would cost seconds.
pub fn parse_short(s: &str) -> Option<Num> {
    let (whole, frac) = s.split_once('.').unwrap_or((s, ""));
    if whole.len() > 20 || frac.trim_end_matches('0').len() > 6 { None } else { parse_number(s) }
}

/// To the nearest multiple of `to` in the given way.
pub fn round(x: &Num, how: Round, to: &BigInt) -> Num {
    let q = x / Num::from_integer(to.clone());
    let (down, rest) = q.numer().abs().div_rem(q.denom());
    let twice = (&rest * BigInt::from(2)).cmp(q.denom());
    let away = !rest.is_zero()
        && match how {
            Round::Up => true,
            Round::Down => false,
            Round::HalfUp => twice.is_ge(),
            Round::HalfEven => twice.is_gt() || (twice.is_eq() && down.is_odd()),
        };
    let n = (if away { down + BigInt::one() } else { down }) * to;
    Num::from_integer(if q.is_negative() { -n } else { n })
}

/// A value as a `decimal` field keeps it: 6 digits after the point.
pub fn to_decimal(x: &Num) -> Num {
    let million = int(1_000_000);
    round(&(x * &million), Round::HalfUp, &BigInt::one()) / million
}

pub fn fits_int(x: &Num) -> bool {
    x.is_integer() && x.numer().abs() <= BigInt::from(MAX_INT)
}

/// At most 12 digits before the point and 6 after.
pub fn fits_decimal(x: &Num) -> bool {
    (x * int(1_000_000)).is_integer() && x.abs() < int(1_000_000_000_000)
}

pub fn to_i64(x: &Num) -> Option<i64> {
    if x.is_integer() { x.numer().to_i64() } else { None }
}

/// Without exponent and without zeros at the right end. Exact for every fraction of 6 decimals.
pub fn format(x: &Num) -> String {
    if x.is_integer() {
        return x.numer().to_string();
    }
    let scaled = to_decimal(x) * int(1_000_000);
    let (whole, frac) = scaled.numer().abs().div_rem(&BigInt::from(1_000_000));
    let sign = if scaled.is_negative() { "-" } else { "" };
    format!("{sign}{whole}.{:0>6}", frac.to_string()).trim_end_matches('0').to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn n(s: &str) -> Num {
        parse_number(s).unwrap()
    }

    #[test]
    fn rounds_as_the_norm_says() {
        let r = |x: &str, h| format(&round(&n(x), h, &BigInt::one()));
        assert_eq!([r("-2.5", Round::HalfUp), r("-2.5", Round::HalfEven), r("-2.5", Round::Up), r("-2.5", Round::Down)], ["-3", "-2", "-3", "-2"]);
        assert_eq!([r("3.5", Round::HalfEven), r("0.4", Round::HalfUp), r("0.1", Round::Up), r("7", Round::Up)], ["4", "0", "1", "7"]);
        let fifty = BigInt::from(50);
        assert_eq!(format(&round(&n("125"), Round::HalfEven, &fifty)), "100");
        assert_eq!(format(&round(&n("125"), Round::HalfUp, &fifty)), "150");
        assert_eq!(format(&round(&n("-0.4"), Round::HalfUp, &BigInt::one())), "0");
    }

    #[test]
    fn writes_decimals() {
        assert_eq!(format(&n("0.50")), "0.5");
        assert_eq!(format(&n("-0.0")), "0");
        assert_eq!(format(&n("-12.000001")), "-12.000001");
        assert_eq!(format(&to_decimal(&(int(2) / int(3)))), "0.666667");
        assert_eq!(format(&to_decimal(&n("-0.0000005"))), "-0.000001");
    }

    #[test]
    fn limits() {
        assert!(fits_int(&int(MAX_INT)) && !fits_int(&int(MAX_INT + 1)) && !fits_int(&n("0.5")));
        assert!(fits_decimal(&n("999999999999.999999")) && !fits_decimal(&n("1000000000000")) && !fits_decimal(&n("0.0000001")));
        assert!(parse_number("1e5").is_none() && parse_number("").is_none() && parse_number("-").is_none());
    }
}
