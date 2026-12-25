//! The grammar of expressions (§5.1). Names are looked at later; here only their form, the functions and the
//! number of their arguments, and the limits of size.

use crate::num::{Num, parse_number};
use crate::time::Duration;
use num_traits::Zero;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Op {
    Eq,
    Ne,
    Lt,
    Le,
    Gt,
    Ge,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Ast {
    Num(Num),
    Dur(Duration),
    Text(String),
    Bool(bool),
    Null,
    Path(Vec<String>),
    /// Function, arguments and the name after the closing bracket.
    Call(String, Vec<Ast>, Option<String>),
    Not(Box<Ast>),
    And(Box<Ast>, Box<Ast>),
    Or(Box<Ast>, Box<Ast>),
    Cmp(Op, Box<Ast>, Box<Ast>),
    IsNull(Box<Ast>, bool),
    In(Box<Ast>, Vec<Ast>),
    Add(Box<Ast>, Box<Ast>),
    Sub(Box<Ast>, Box<Ast>),
    Mul(Box<Ast>, Box<Ast>),
    Div(Box<Ast>, Num),
    /// Brackets are kept because the filter of a View is cut only outside them (§9.23).
    Paren(Box<Ast>),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum ParseFault {
    Expression(String),
    Complex(String),
}

const MAX_OPERATORS: usize = 12;
const MAX_IFS: usize = 2;
const WORDS: &[&str] = &["and", "or", "not", "is", "in", "null", "true", "false"];

/// Functions with the least and the greatest number of arguments. `balance.B` and `account.A` are apart.
const FUNCTIONS: &[(&str, usize, usize)] = &[
    ("if", 3, 3),
    ("coalesce", 1, usize::MAX),
    ("min", 1, usize::MAX),
    ("max", 1, usize::MAX),
    ("has_any", 2, 2),
    ("has_all", 2, 2),
    ("size", 1, 1),
    ("day", 1, 1),
    ("month", 1, 1),
    ("year", 1, 1),
    ("weekday", 1, 1),
    ("start_of", 2, 2),
    ("minutes", 1, 1),
    ("hours", 1, 1),
    ("days", 1, 1),
    ("months", 1, 1),
    ("elapsed", 4, 4),
    ("next_open", 2, 2),
    ("open_days", 3, 3),
    ("prior", 2, 2),
];

#[derive(Clone, Debug, PartialEq)]
enum Tok {
    Num(Num),
    Dur(Duration),
    Text(String),
    Path(Vec<String>),
    Sym(&'static str),
}

fn wrong(what: impl Into<String>) -> ParseFault {
    ParseFault::Expression(what.into())
}

fn lex(src: &str) -> Result<Vec<Tok>, ParseFault> {
    let b = src.as_bytes();
    let run = |from: usize, ok: fn(&u8) -> bool| from + b[from..].iter().take_while(|c| ok(c)).count();
    let is_word = |c: &u8| c.is_ascii_alphanumeric() || *c == b'_';
    let mut toks = Vec::new();
    let mut i = 0;
    while i < b.len() {
        match b[i] {
            b' ' | b'\t' | b'\n' | b'\r' => i += 1,
            b'0'..=b'9' => {
                let mut end = run(i, u8::is_ascii_digit);
                let word_end = run(end, is_word);
                if let Some(d) = Duration::parse(&src[i..word_end]) {
                    toks.push(Tok::Dur(d));
                    i = word_end;
                    continue;
                }
                if word_end > end && crate::time::Unit::from_suffix(&src[end..word_end]).is_some() {
                    return Err(wrong(format!("bad duration {}", &src[i..word_end])));
                }
                if b.get(end) == Some(&b'.') && b.get(end + 1).is_some_and(u8::is_ascii_digit) {
                    end = run(end + 1, u8::is_ascii_digit);
                }
                toks.push(Tok::Num(parse_number(&src[i..end]).ok_or_else(|| wrong("bad number"))?));
                i = end;
            }
            b'\'' => {
                let mut text = String::new();
                loop {
                    i += 1;
                    let end = src[i..].find('\'').map(|n| i + n).ok_or_else(|| wrong("text without end"))?;
                    text.push_str(&src[i..end]);
                    i = end + 1;
                    if b.get(i) != Some(&b'\'') {
                        break;
                    }
                    text.push('\'');
                }
                toks.push(Tok::Text(text));
            }
            b'A'..=b'Z' | b'a'..=b'z' | b'_' => {
                let mut path = Vec::new();
                loop {
                    let end = run(i, is_word);
                    path.push(src[i..end].to_string());
                    i = end;
                    if b.get(i) == Some(&b'.') && b.get(i + 1).is_some_and(|c| c.is_ascii_alphabetic() || *c == b'_') {
                        i += 1;
                    } else {
                        break;
                    }
                }
                toks.push(Tok::Path(path));
            }
            _ => {
                let sym = ["!=", "<=", ">=", "=", "<", ">", "(", ")", "+", "-", "*", "/", ",", "."].into_iter().find(|s| src[i..].starts_with(s));
                let sym = sym.ok_or_else(|| wrong(format!("unexpected character at {i}")))?;
                toks.push(Tok::Sym(sym));
                i += sym.len();
            }
        }
    }
    Ok(toks)
}

pub fn parse(src: &str) -> Result<Ast, ParseFault> {
    let mut p = Parser { toks: lex(src)?, i: 0, operators: 0, ifs: 0, deepest: 0 };
    let ast = p.expr()?;
    if p.i < p.toks.len() {
        return Err(wrong("text after the end of the expression"));
    }
    if p.operators > MAX_OPERATORS {
        return Err(ParseFault::Complex(format!("{} operators, at most {MAX_OPERATORS}", p.operators)));
    }
    if p.deepest > MAX_IFS {
        return Err(ParseFault::Complex(format!("{} levels of if, at most {MAX_IFS}", p.deepest)));
    }
    Ok(ast)
}

struct Parser {
    toks: Vec<Tok>,
    i: usize,
    operators: usize,
    ifs: usize,
    deepest: usize,
}

type Res = Result<Ast, ParseFault>;

impl Parser {
    fn sym(&mut self, s: &str) -> bool {
        let hit = matches!(self.toks.get(self.i), Some(Tok::Sym(x)) if *x == s);
        self.i += usize::from(hit);
        hit
    }
    /// A word is a name without dots.
    fn word(&mut self, w: &str) -> bool {
        let hit = matches!(self.toks.get(self.i), Some(Tok::Path(p)) if p.len() == 1 && p[0] == w);
        self.i += usize::from(hit);
        hit
    }
    fn need(&mut self, s: &str) -> Result<(), ParseFault> {
        if self.sym(s) { Ok(()) } else { Err(wrong(format!("expected {s}"))) }
    }

    fn expr(&mut self) -> Res {
        let mut a = self.conjunction()?;
        while self.word("or") {
            self.operators += 1;
            a = Ast::Or(a.into(), self.conjunction()?.into());
        }
        Ok(a)
    }
    fn conjunction(&mut self) -> Res {
        let mut a = self.negation()?;
        while self.word("and") {
            self.operators += 1;
            a = Ast::And(a.into(), self.negation()?.into());
        }
        Ok(a)
    }
    fn negation(&mut self) -> Res {
        let mut n = 0;
        while self.word("not") {
            n += 1;
        }
        self.operators += n;
        let mut a = self.comparison()?;
        for _ in 0..n.min(MAX_OPERATORS + 1) {
            a = Ast::Not(a.into());
        }
        Ok(a)
    }
    fn comparison(&mut self) -> Res {
        let a = self.sum()?;
        for (s, op) in [("=", Op::Eq), ("!=", Op::Ne), ("<", Op::Lt), ("<=", Op::Le), (">", Op::Gt), (">=", Op::Ge)] {
            if self.sym(s) {
                self.operators += 1;
                return Ok(Ast::Cmp(op, a.into(), self.sum()?.into()));
            }
        }
        if self.word("is") {
            self.operators += 1;
            let is_not = self.word("not");
            if !self.word("null") {
                return Err(wrong("expected null"));
            }
            return Ok(Ast::IsNull(a.into(), !is_not));
        }
        if self.word("in") {
            self.operators += 1;
            self.need("(")?;
            let mut all = vec![self.literal()?];
            while self.sym(",") {
                all.push(self.literal()?);
            }
            self.need(")")?;
            return Ok(Ast::In(a.into(), all));
        }
        Ok(a)
    }
    fn sum(&mut self) -> Res {
        let mut a = self.product()?;
        loop {
            if self.sym("+") {
                a = Ast::Add(a.into(), self.product()?.into());
            } else if self.sym("-") {
                a = Ast::Sub(a.into(), self.product()?.into());
            } else {
                return Ok(a);
            }
            self.operators += 1;
        }
    }
    fn product(&mut self) -> Res {
        let mut a = self.atom()?;
        loop {
            if self.sym("*") {
                a = Ast::Mul(a.into(), self.atom()?.into());
            } else if self.sym("/") {
                match self.toks.get(self.i) {
                    Some(Tok::Num(n)) if !n.is_zero() => a = Ast::Div(a.into(), n.clone()),
                    _ => return Err(wrong("the divisor is not a number other than 0")),
                }
                self.i += 1;
            } else {
                return Ok(a);
            }
            self.operators += 1;
        }
    }
    fn literal(&mut self) -> Res {
        let ast = match self.toks.get(self.i) {
            Some(Tok::Num(n)) => Ast::Num(n.clone()),
            Some(Tok::Dur(d)) => Ast::Dur(*d),
            Some(Tok::Text(t)) => Ast::Text(t.clone()),
            Some(Tok::Path(p)) if p.len() == 1 && p[0] == "true" => Ast::Bool(true),
            Some(Tok::Path(p)) if p.len() == 1 && p[0] == "false" => Ast::Bool(false),
            Some(Tok::Path(p)) if p.len() == 1 && p[0] == "null" => Ast::Null,
            _ => return Err(wrong("expected a literal")),
        };
        self.i += 1;
        Ok(ast)
    }
    fn atom(&mut self) -> Res {
        if self.sym("(") {
            let a = self.expr()?;
            self.need(")")?;
            return Ok(Ast::Paren(a.into()));
        }
        let Some(Tok::Path(path)) = self.toks.get(self.i).cloned() else { return self.literal() };
        if WORDS.contains(&path[0].as_str()) {
            return if path.len() == 1 { self.literal() } else { Err(wrong(format!("{} is not a name", path[0]))) };
        }
        self.i += 1;
        if !self.sym("(") {
            return Ok(Ast::Path(path));
        }
        self.call(&path.join("."))
    }
    fn call(&mut self, name: &str) -> Res {
        let calendar_use = name == "next_open" || name == "open_days";
        self.ifs += usize::from(name == "if");
        self.deepest = self.deepest.max(self.ifs);
        let mut args = Vec::new();
        if !self.sym(")") {
            loop {
                args.push(if calendar_use && args.is_empty() { self.calendar()? } else { self.expr()? });
                if !self.sym(",") {
                    break;
                }
            }
            self.need(")")?;
        }
        self.ifs -= usize::from(name == "if");
        let suffix = if self.sym(".") {
            match self.toks.get(self.i) {
                Some(Tok::Path(p)) if p.len() == 1 => {
                    let p = p[0].clone();
                    self.i += 1;
                    Some(p)
                }
                _ => return Err(wrong("expected one name after the dot")),
            }
        } else {
            None
        };
        let one_of = |root: &str| name.strip_prefix(root).is_some_and(|n| !n.contains('.'));
        let (least, most) = match FUNCTIONS.iter().find(|f| f.0 == name) {
            Some(f) => (f.1, f.2),
            None if one_of("balance.") || one_of("account.") => (1, 1),
            None => return Err(wrong(format!("unknown function {name}"))),
        };
        if args.len() < least || args.len() > most {
            return Err(wrong(format!("wrong number of arguments of {name}")));
        }
        let needs_suffix = name == "prior" || one_of("account.");
        if needs_suffix != suffix.is_some() {
            return Err(wrong(format!("{name}(…) {} a name after it", if needs_suffix { "needs" } else { "does not take" })));
        }
        Ok(Ast::Call(name.to_string(), args, suffix))
    }
    /// `name` or `name(x)`, as `next_open`, `open_days` and the `calendar` of a Window take it.
    fn calendar(&mut self) -> Res {
        let Some(Tok::Path(p)) = self.toks.get(self.i).cloned() else { return Err(wrong("expected the name of a Calendar")) };
        if p.len() != 1 || WORDS.contains(&p[0].as_str()) {
            return Err(wrong("expected the name of a Calendar"));
        }
        self.i += 1;
        if !self.sym("(") {
            return Ok(Ast::Path(p));
        }
        let x = self.expr()?;
        self.need(")")?;
        Ok(Ast::Call(p[0].clone(), vec![x], None))
    }
}

/// The value of a `calendar` key: the name of a Calendar and its record.
pub fn parse_calendar(src: &str) -> Result<(String, Option<Ast>), ParseFault> {
    let mut p = Parser { toks: lex(src)?, i: 0, operators: 0, ifs: 0, deepest: 0 };
    let use_ = p.calendar()?;
    if p.i < p.toks.len() {
        return Err(wrong("text after the end of the expression"));
    }
    if p.operators > MAX_OPERATORS || p.deepest > MAX_IFS {
        return Err(ParseFault::Complex("the record of the Calendar".into()));
    }
    Ok(match use_ {
        Ast::Call(name, mut args, _) => (name, args.pop()),
        Ast::Path(mut p) => (p.remove(0), None),
        _ => return Err(wrong("expected the name of a Calendar")),
    })
}

/// The pieces of the filter of a View: cut at each `and` outside all brackets, unless an `or` is there (§9.23).
pub fn pieces(ast: Ast) -> Vec<Ast> {
    match ast {
        Ast::And(a, b) => {
            let mut all = pieces(*a);
            all.extend(pieces(*b));
            all
        }
        other => vec![other],
    }
}

impl Ast {
    /// Calls `f` for every path and call in the expression.
    pub fn walk(&self, f: &mut impl FnMut(&Ast)) {
        f(self);
        match self {
            Ast::Not(a) | Ast::IsNull(a, _) | Ast::In(a, _) | Ast::Div(a, _) | Ast::Paren(a) => a.walk(f),
            Ast::And(a, b) | Ast::Or(a, b) | Ast::Cmp(_, a, b) | Ast::Add(a, b) | Ast::Sub(a, b) | Ast::Mul(a, b) => {
                a.walk(f);
                b.walk(f);
            }
            Ast::Call(_, args, _) => args.iter().for_each(|a| a.walk(f)),
            _ => {}
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn expression(s: &str) -> bool {
        matches!(parse(s), Err(ParseFault::Expression(_)))
    }
    fn complex(s: &str) -> bool {
        matches!(parse(s), Err(ParseFault::Complex(_)))
    }

    #[test]
    fn follows_the_grammar() {
        for s in ["1 + 2*3", "rec.a.b = 'it''s'", "not not a.b", "a.x is not null", "x.y in (1, 'a', 2d, null, true)", "(((1)))", "if(a.b,1,2)", "balance.B(rec.id)",
            "account.A(rec.id).owed", "prior(rec.l, item.f).g", "next_open(c, now)", "next_open(c(rec.x), now)", "5 / 2.5", "a.not = 1", "1=1and 2=2", "a.b\n+\t1",
            "elapsed(a.b,a.c,'day','up')", "coalesce(a.b)"] {
            assert!(parse(s).is_ok(), "{s} {:?}", parse(s));
        }
        for s in ["", "1 +", "a < b < c", "1 = 2 = 3", "-5", "a.b / a.c", "1 / 0", "1/0.00", "foo(1)", "if(1,2)", "'abc", "a . b", "a. b", "5 d + 1", "x is 5", "x in ()",
            "x in (a.b)", "x in (1", "1.", ".5", "a..b", "IF(1,2,3)", "05d", "size(a.b).c", "account.A(a.b)", "balance.B.C(a.b)", "a;b", "a.b and", "null.x", "or", "é = 1",
            "\"a\"", "next_open('c', now)", "next_open(a.b, now)", "1000000000d", "now()", "a.b(1)", "{a}", "a & b", "1 1", "a.b = = 1", "min()"] {
            assert!(expression(s), "{s} {:?}", parse(s));
        }
    }

    #[test]
    fn levels_go_from_left_to_right() {
        assert_eq!(parse("1 - 2 - 3").unwrap(), parse("1 - 2 - 3").unwrap());
        assert!(matches!(parse("1 - 2 - 3").unwrap(), Ast::Sub(a, _) if matches!(*a, Ast::Sub(..))));
        assert!(matches!(parse("a.x or a.y and a.z").unwrap(), Ast::Or(..)));
        assert!(matches!(parse("not a.x = 1").unwrap(), Ast::Not(..)));
        assert_eq!(pieces(parse("a.x and (a.y and a.z) and not a.w").unwrap()).len(), 3);
        assert_eq!(pieces(parse("a.x and a.y or a.z").unwrap()).len(), 1);
    }

    #[test]
    fn limits_of_size() {
        let plus = |n: usize| "1".to_string() + &" + 1".repeat(n);
        assert!(parse(&plus(12)).is_ok() && complex(&plus(13)));
        assert!(parse("a.x is not null and not a.y in (1,2,3,4,5,6,7,8,9)").is_ok());
        assert!(parse("if(true, if(true,1,2), if(true,1,2))").is_ok());
        assert!(complex("if(true, 1 + min(if(true, (if(true,1,2)), 2)), 3)"));
        assert!(complex(&"not ".repeat(990).chars().chain("true".chars()).collect::<String>()));
        // The sheet is loaded in a thread with a large stack (see main.rs), so 4000 brackets are no danger.
        let deep = std::thread::Builder::new().stack_size(crate::LOAD_STACK).spawn(|| {
            assert!(expression(&("(".repeat(3999) + "1")));
            assert!(parse(&("(".repeat(1999) + "1" + &")".repeat(1999))).is_ok());
        });
        deep.unwrap().join().unwrap();
    }
}
