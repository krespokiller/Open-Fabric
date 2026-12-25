//! From the bytes of the order sheet to the checked model, or to its faults (§6.2).

pub mod actions;
pub mod effects;
pub mod names;
pub mod pieces;
pub mod types;
pub mod views;

use crate::expr::check::{Checker, Scope};
use crate::expr::ir::{Calc, Ex, Rate, RateRecords, Tally};
use crate::json::Json;
use crate::model::{Applies, Calendar, Model, Source, Type};
use crate::refusal::{ErrSpec, Errors, default_body, status_of};
use crate::schema;
use crate::time::Zone;
use crate::value::{T, TyId};
use std::cell::RefCell;
use std::collections::{BTreeSet, HashMap, HashSet};
use std::sync::Arc;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Fault {
    pub code: &'static str,
    pub at: String,
    pub why: String,
}

impl Fault {
    pub fn line(&self) -> String {
        let s = |s: &str| Json::Str(s.to_string());
        Json::Obj(vec![("load".into(), s(self.code)), ("at".into(), s(&self.at)), ("why".into(), s(&self.why))]).to_string()
    }
}

/// Something that an expression reads and that can need something else in turn.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Hash)]
pub enum Node {
    Live(TyId, usize),
    Calc(usize),
    Rate(usize),
    Tally(usize),
    Calendar(usize),
    Balance(usize),
    Account(usize),
}

type Memo<X> = RefCell<HashMap<(usize, Scope), (Option<Arc<X>>, BTreeSet<Node>)>>;

/// The sheet while it is checked. First all types are built, then expressions are checked against them.
/// A function that returns `None` has told the fault already.
pub struct Loader {
    pub sheet: Arc<Json>,
    pub types: Vec<Type>,
    /// The declaration of each field of each type as JSON, and its place in the sheet.
    decls: Vec<Vec<(Json, String)>>,
    type_index: HashMap<String, TyId>,
    /// All roles, with `admin` and `public`.
    pub roles: Vec<String>,
    pub actor_ty: Option<TyId>,
    pub calendars: Vec<Option<Calendar>>,
    /// Types of `of` for each Balance and Receivable.
    balance_of: Vec<Option<TyId>>,
    receivable_of: Vec<Option<TyId>>,
    actions: Vec<Option<actions::Head>>,
    rate_records: Vec<Option<Arc<RateRecords>>>,
    faults: RefCell<Vec<Fault>>,
    used: RefCell<BTreeSet<Node>>,
    /// The Calculations that are being checked, the innermost last.
    calc_stack: RefCell<Vec<usize>>,
    calc_memo: Memo<Calc>,
    rate_memo: Memo<Rate>,
    tally_memo: Memo<Tally>,
    /// What each live field needs, and where its entry is.
    live_needs: Needs,
    /// What the filter, field and order of each Tally need.
    tally_needs: RefCell<Vec<(BTreeSet<Node>, String)>>,
}

type Needs = HashMap<(TyId, usize), (BTreeSet<Node>, String)>;

/// Groups 1 and 2 without the environment, which `main` checks between them.
pub fn read(bytes: &[u8]) -> Result<Json, Vec<Fault>> {
    let sheet = Json::parse(bytes).map_err(|why| vec![Fault { code: "sheet_json", at: String::new(), why }])?;
    let mut faults: Vec<Fault> = schema::check(&sheet).into_iter().map(|(at, why)| Fault { code: "sheet_shape", at, why }).collect();
    faults.extend(pieces::illegal_dates(&sheet));
    if faults.is_empty() { Ok(sheet) } else { Err(faults) }
}

/// The third group: everything that needs types.
pub fn load(sheet: Json) -> Result<Model, Vec<Fault>> {
    let sheet = Arc::new(sheet);
    let mut l = Loader {
        sheet: sheet.clone(),
        types: Vec::new(),
        decls: Vec::new(),
        type_index: HashMap::new(),
        roles: Vec::new(),
        actor_ty: None,
        calendars: Vec::new(),
        balance_of: Vec::new(),
        receivable_of: Vec::new(),
        actions: Vec::new(),
        rate_records: Vec::new(),
        faults: RefCell::default(),
        used: RefCell::default(),
        calc_stack: RefCell::default(),
        calc_memo: RefCell::default(),
        rate_memo: RefCell::default(),
        tally_memo: RefCell::default(),
        live_needs: HashMap::new(),
        tally_needs: RefCell::default(),
    };
    l.build_types();
    l.build_calendars();
    l.build_actions();
    let view_params = l.build_view_params();
    l.build_groups();

    l.grammar_of_all();
    l.build_rate_records();
    let live = l.live_fields();
    let (rules, copies) = l.item_rules();
    let lifecycles = l.finish_lifecycles();
    let visibility = l.visibility();
    let actor = l.actor();
    let repeat_keys = l.repeat_keys();
    let uniques = l.uniques();
    let codes = l.codes();
    let waitings = l.waitings();
    let intervals = l.intervals();
    let assigns = l.assigns();
    let stocks = l.stocks();
    let balances = l.balances();
    let receivables = l.receivables();
    let derived = l.stored_fields();
    let series = l.series();
    let follow_ons = l.follow_ons();
    let actions = l.finish_actions();
    let views = l.views(&view_params);
    let errors = l.errors(sheet.get("errors"), "/errors");
    l.cycles();

    let mut faults = std::mem::take(&mut *l.faults.borrow_mut());
    // An entry with a fault gives no source, so a missing one is perhaps only its consequence.
    if faults.iter().any(|f| f.code != "missing_field") {
        faults.retain(|f| f.code != "missing_field");
    }
    let zone = Zone::named(sheet.text_of("timezone"));
    let damaged = || vec![Fault { code: "bad_name", at: String::new(), why: "the sheet could not be read whole".into() }];
    if !faults.is_empty() {
        return Err(faults);
    }
    for ((ty, f), ex) in live {
        l.types[ty].fields[f].source = Source::Live(ex);
    }
    for ((ty, f), r) in rules {
        l.types[ty].fields[f].list = Some(r);
    }
    for ((ty, f), ex) in copies {
        l.types[ty].fields[f].copy = Some(ex);
    }
    for (ty, (rows, hide)) in visibility {
        l.types[ty].rows = rows;
        l.types[ty].hide = hide;
    }
    fn whole<X>(all: Vec<Option<X>>) -> Option<Vec<X>> {
        all.into_iter().collect()
    }
    let build = || {
        Some(Model {
            zone: zone?,
            language: sheet.str_of("language").unwrap_or("en").to_string(),
            errors: errors?,
            error_body: sheet.get("error_body").cloned().unwrap_or_else(default_body),
            types: std::mem::take(&mut l.types),
            actor: actor?,
            actions: whole(actions)?,
            views: whole(views)?,
            calendars: whole(std::mem::take(&mut l.calendars))?,
            lifecycles: whole(lifecycles)?,
            repeat_keys,
            uniques: whole(uniques)?,
            intervals: whole(intervals)?,
            assigns: whole(assigns)?,
            stocks: whole(stocks)?,
            balances: whole(balances)?,
            receivables: whole(receivables)?,
            rate_records: l.rate_records.iter().flatten().cloned().collect(),
            series: whole(series)?,
            derived: whole(derived)?,
            follow_ons: whole(follow_ons)?,
            codes: whole(codes)?,
            waitings: whole(waitings)?,
        })
    };
    build().ok_or_else(damaged)
}

impl Loader {
    pub fn fault(&self, code: &'static str, at: &str, why: impl Into<String>) {
        let mut faults = self.faults.borrow_mut();
        // An entry that is checked in several places tells the same fault once.
        if !faults.iter().any(|f| f.code == code && f.at == at) {
            faults.push(Fault { code, at: at.to_string(), why: why.into() });
        }
    }
    /// Tells the fault and gives `None`.
    fn no<X>(&self, code: &'static str, at: &str, why: impl Into<String>) -> Option<X> {
        self.fault(code, at, why);
        None
    }

    pub fn uses(&self, n: Node) {
        self.used.borrow_mut().insert(n);
    }
    /// What `f` uses, apart from what was used before it.
    fn uses_of<X>(&self, f: impl FnOnce() -> X) -> (X, BTreeSet<Node>) {
        let before = self.used.take();
        let x = f();
        (x, self.used.replace(before))
    }

    pub fn type_name(&self, ty: TyId) -> &str {
        &self.types[ty].name
    }
    pub fn show(&self, t: &T) -> String {
        match t {
            T::Int => "a whole number".into(),
            T::Dec => "a decimal".into(),
            T::Bool => "a bool".into(),
            T::Text => "a text".into(),
            T::Choice(_) => "a choice".into(),
            T::Choices(_) => "a set of choices".into(),
            T::Day => "a day".into(),
            T::Time => "a time".into(),
            T::Month => "a month".into(),
            T::Dur => "a duration".into(),
            T::Ref(ty) => format!("a reference to {}", self.type_name(*ty)),
            T::List(_) => "a list".into(),
            T::Null => "null".into(),
            T::Words(w) => format!("the text '{}'", w.join("' or '")),
        }
    }

    fn list(&self, key: &str) -> Vec<Json> {
        self.sheet.list_of(key).to_vec()
    }
    fn map(&self, key: &str) -> Vec<(String, Json)> {
        self.sheet.map_of(key).to_vec()
    }
    fn index_in(&self, key: &str, name: &str) -> Option<usize> {
        self.sheet.list_of(key).iter().position(|e| e.text_of("name") == name)
    }
    pub fn calendar_index(&self, name: &str) -> Option<usize> {
        self.sheet.map_of("calendars").iter().position(|(n, _)| n == name)
    }
    /// The type of `per`. The outer `None`: the Calendar has a fault of its own.
    pub fn calendar_per(&self, i: usize) -> Option<Option<TyId>> {
        self.calendars[i].as_ref().map(|c| c.per)
    }
    pub fn balance_index(&self, name: &str) -> Option<(usize, Option<TyId>)> {
        self.index_in("balances", name).map(|i| (i, self.balance_of[i]))
    }
    pub fn receivable_index(&self, name: &str) -> Option<(usize, Option<TyId>)> {
        self.index_in("receivables", name).map(|i| (i, self.receivable_of[i]))
    }

    pub fn checker<'a>(&'a self, s: &'a Scope, at: &str) -> Checker<'a> {
        Checker { l: self, s, at: at.to_string() }
    }

    /// A type that `to`, `over`, `type` name, `A.charge` and `W.entry` among them.
    fn type_named(&self, name: &str, at: &str) -> Option<TyId> {
        match self.type_index.get(name) {
            Some(ty) => Some(*ty),
            None => self.no("bad_name", at, format!("there is no type {name}")),
        }
    }
    fn field_named(&self, ty: TyId, name: &str, at: &str) -> Option<usize> {
        match self.types[ty].field(name) {
            Some(f) => Some(f),
            None => self.no("bad_name", at, format!("{} has no field {name}", self.type_name(ty))),
        }
    }
    /// The type and the field of `T.f`.
    fn field_of(&self, both: &str, at: &str) -> Option<(TyId, usize)> {
        let (ty, f) = both.split_once('.')?;
        let ty = self.type_named(ty, at)?;
        Some((ty, self.field_named(ty, f, at)?))
    }
    fn action_named(&self, name: &str, at: &str) -> Option<usize> {
        match self.sheet.map_of("actions").iter().position(|(n, _)| n == name) {
            Some(i) => Some(i),
            None => self.no("bad_name", at, format!("there is no action {name}")),
        }
    }

    fn roles_of(&self, e: &Json, at: &str) -> Option<Option<Vec<String>>> {
        let roles = e.strings_of("roles");
        for r in roles.iter().flatten() {
            if !self.roles.contains(r) {
                return self.no("bad_name", &format!("{at}/roles"), format!("there is no role {r}"));
            }
        }
        Some(roles)
    }
    /// `roles` and `when` of an entry.
    fn applies(&self, e: &Json, s: &Scope, at: &str) -> Option<Applies> {
        let roles = self.roles_of(e, at);
        let when = self.optional(e, "when", at, |src, at| self.checker(s, at).condition(src));
        Some(Applies { roles: roles?, when: when? })
    }
    /// An expression that can be missing: `Some(None)` if it is, `None` if it has a fault.
    fn optional<X>(&self, e: &Json, key: &str, at: &str, f: impl FnOnce(&str, &str) -> Option<X>) -> Option<Option<X>> {
        match e.str_of(key) {
            None => Some(None),
            Some(src) => f(src, &format!("{at}/{key}")).map(Some),
        }
    }
    fn fitting(&self, e: &Json, key: &str, s: &Scope, t: &T, at: &str) -> Option<Ex> {
        self.checker(s, &format!("{at}/{key}")).fitting(e.text_of(key), t)
    }
    fn optional_fitting(&self, e: &Json, key: &str, s: &Scope, t: &T, at: &str) -> Option<Option<Ex>> {
        self.optional(e, key, at, |src, at| self.checker(s, at).fitting(src, t))
    }

    fn errors(&self, e: Option<&Json>, at: &str) -> Option<Errors> {
        let mut all = Errors::new();
        for (reason, spec) in e.map_or(&[][..], Json::members) {
            if status_of(reason).is_none() {
                return self.no("bad_name", &schema::child(at, reason), format!("there is no reason {reason}"));
            }
            all.insert(reason.clone(), spec_of(spec));
        }
        Some(all)
    }

    /// Cycles between live fields, and Tallies whose filter needs a Tally, Calculation or Rate table (§9.11, §9.20).
    fn cycles(&self) {
        for (field, (direct, at)) in &self.live_needs {
            if self.reach(direct).contains(&Node::Live(field.0, field.1)) {
                self.fault("cycle", at, format!("{}.{} needs itself", self.type_name(field.0), self.types[field.0].fields[field.1].name));
            }
        }
        for (direct, at) in &*self.tally_needs.borrow() {
            if self.reach(direct).iter().any(|n| matches!(n, Node::Calc(_) | Node::Rate(_) | Node::Tally(_))) {
                self.fault("cycle", at, "a Tally cannot need a Tally, a Calculation or a Rate table");
            }
        }
    }
    /// Everything that is needed, also through live fields and Calendars.
    fn reach(&self, direct: &BTreeSet<Node>) -> HashSet<Node> {
        let mut seen: HashSet<Node> = HashSet::new();
        let mut open: Vec<Node> = direct.iter().copied().collect();
        while let Some(n) = open.pop() {
            if !seen.insert(n) {
                continue;
            }
            match n {
                Node::Live(ty, f) => open.extend(self.live_needs.get(&(ty, f)).iter().flat_map(|x| x.0.iter())),
                Node::Calendar(c) => {
                    if let Some(x) = self.calendars[c].as_ref().and_then(|c| c.exceptions.as_ref()) {
                        let fields = [x.day, x.open, x.close].into_iter().chain(x.of);
                        open.extend(fields.filter(|f| self.types[x.ty].fields[*f].is_live()).map(|f| Node::Live(x.ty, f)));
                    }
                }
                _ => {}
            }
        }
        seen
    }
}

/// The keys `error`, `status`, `code`, `message` of an entry.
pub fn spec_of(e: &Json) -> ErrSpec {
    ErrSpec {
        word: e.str_of("error").map(String::from),
        status: e.get("status").and_then(Json::as_i64).and_then(|s| u16::try_from(s).ok()),
        code: e.str_of("code").map(String::from),
        message: e.str_of("message").map(String::from),
    }
}
