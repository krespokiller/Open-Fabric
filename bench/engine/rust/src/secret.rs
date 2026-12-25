//! Random keys and codes, and their digests (§9.2, §9.22).

use crate::db::{Res, Stop};
use sha2::{Digest, Sha256};

pub fn digest(bytes: &[u8]) -> [u8; 32] {
    Sha256::digest(bytes).into()
}

/// Compares without telling by its time where the difference is. The digests hide the lengths too.
pub fn equal(a: &[u8], b: &[u8]) -> bool {
    digest(a).iter().zip(digest(b)).fold(0, |d, (a, b)| d | (a ^ b)) == 0
}

fn random<const N: usize>() -> Res<[u8; N]> {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).map_err(|e| Stop::Fault(format!("no random bytes: {e}")))?;
    Ok(bytes)
}

/// 32 random bytes as 43 characters of base64url.
pub fn key() -> Res<String> {
    Ok(base64url(&random::<32>()?))
}

fn base64url(bytes: &[u8]) -> String {
    const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    let mut out = String::new();
    for three in bytes.chunks(3) {
        let n = three.iter().fold(0, |n, b| n << 8 | usize::from(*b)) << (8 * (3 - three.len()));
        out.extend((0..=three.len()).map(|i| char::from(LETTERS[n >> (18 - 6 * i) & 63])));
    }
    out
}

/// Each character drawn alone. Bytes above the last whole multiple are thrown away, so none is more likely.
pub fn code(length: usize, letters: bool) -> Res<String> {
    let alphabet: &[u8] = if letters { b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ" } else { b"0123456789" };
    let fair = 256 - 256 % alphabet.len();
    let mut out = String::with_capacity(length);
    while out.len() < length {
        for b in random::<32>()? {
            if usize::from(b) < fair && out.len() < length {
                out.push(char::from(alphabet[usize::from(b) % alphabet.len()]));
            }
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn forms() {
        assert_eq!(base64url(&[0xfb, 0xff]), "-_8");
        assert_eq!(base64url(b"Man"), "TWFu");
        let k = key().unwrap();
        assert!(k.len() == 43 && k != key().unwrap());
        let c = code(64, true).unwrap();
        assert!(c.len() == 64 && c.bytes().all(|b| b.is_ascii_digit() || b.is_ascii_uppercase()));
        assert!(code(4, false).unwrap().bytes().all(|b| b.is_ascii_digit()));
        assert!(equal(b"abc", b"abc") && !equal(b"abc", b"abd") && !equal(b"abc", b"ab"));
    }
}
