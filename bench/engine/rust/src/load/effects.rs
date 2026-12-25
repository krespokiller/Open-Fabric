//! What an accepted call writes besides its target: Intervals, Assignments, Stocks, Balances, Receivables,
//! Series, stored Derived fields and Follow-ons.

use super::actions::{Creator, names};
use super::{Loader, spec_of};
use crate::expr::check::Scope;
use crate::expr::ir::{Ex, SortKey, Src};
use crate::json::Json;
use crate::model::{
    Add, Assign, Balance, BalanceEntry, ChargeEntry, Claim, Creates, Derived, Do, FollowOn, ID, Interval, Mode, Payments, Receivable, Series, Stock, charge,
};
use crate::sql;
use crate::time::Unit;
use crate::value::{T, TyId};
use std::collections::{HashMap, HashSet};

impl Loader {
    pub(super) fn intervals(&self) -> Vec<Option<Interval>> {
        self.sheet.list_of("intervals").iter().enumerate().map(|(i, e)| {
            let at = format!("/intervals/{i}");
            let ty = self.type_named(e.text_of("type"), &format!("{at}/type"))?;
            let resource = self.stored_field(ty, e.text_of("resource"), &format!("{at}/resource"), |t| matches!(t, T::Ref(_)))?;
            let T::Ref(resource_ty) = *self.types[ty].fields[resource].ty() else { return None };
            let given_out = |a: &Json| a.text_of("type") == e.text_of("type") && a.text_of("into") == e.text_of("resource");
            if self.sheet.list_of("assigns").iter().any(given_out) {
                return self.no("bad_pair", &format!("{at}/resource"), "an Assignment writes this field after the Interval was looked at");
            }
            let (from, to, days) = self.stretch(ty, e, &at)?;
            let own = |ty| Scope { row: Some(ty), own_fields: true, ..Scope::default() };
            let number = |key: &str, ty| self.optional(e, key, &at, |src, at| self.checker(&own(ty), at).number(src).map(|n| n.0));
            let (amount, capacity) = (number("amount", ty), number("capacity", resource_ty));
            let (before, after) = (Self::margin(e, "before", days), Self::margin(e, "after", days));
            if days && (before.unit.is_exact() || after.unit.is_exact()) {
                return self.no("bad_type", &at, "between days there are no minutes and no hours");
            }
            let counts_in = match e.strings_of("counts_in") {
                Some(states) => Some(self.counted_states(e, "counts_in", states, ty, &at)?),
                None => None,
            };
            Some(Interval { ty, resource, resource_ty, from, to, amount: amount?, capacity: capacity?, before, after, counts_in, spec: spec_of(e) })
        }).collect()
    }

    /// `from` and `to`: two fields of one type, both `day` or both `time`. The last value: they are days.
    fn stretch(&self, ty: TyId, e: &Json, at: &str) -> Option<(usize, usize, bool)> {
        let field = |key: &str| self.stored_field(ty, e.text_of(key), &format!("{at}/{key}"), |t| matches!(t, T::Day | T::Time));
        let (from, to) = (field("from"), field("to"));
        let (from, to) = (from?, to?);
        let (a, b) = (self.types[ty].fields[from].ty(), self.types[ty].fields[to].ty());
        if a != b {
            return self.no("bad_type", at, "from and to are both days or both times");
        }
        Some((from, to, *a == T::Day))
    }

    pub(super) fn assigns(&self) -> Vec<Option<Assign>> {
        self.sheet.list_of("assigns").iter().enumerate().map(|(i, e)| {
            let at = format!("/assigns/{i}");
            let ty = self.type_named(e.text_of("type"), &format!("{at}/type"))?;
            let pool_json = e.get("pool")?;
            let pool = self.type_named(pool_json.text_of("type"), &format!("{at}/pool/type"))?;
            let into = self.stored_field(ty, e.text_of("into"), &format!("{at}/into"), |t| *t == T::Ref(pool))?;
            let leave_null = e.str_of("none_free") == Some("leave_null");
            if leave_null && self.types[ty].fields[into].required {
                return self.no("bad_pair", &format!("{at}/none_free"), "a required field cannot stay null");
            }
            let mut by_action = HashMap::new();
            let mut fine = true;
            for name in names(e, "actions") {
                let at_actions = format!("{at}/actions");
                let Some(a) = self.action_named(&name, &at_actions) else { continue };
                if self.head(a)?.ty != ty {
                    return self.no("bad_name", &at_actions, format!("{name} is not an action on {}", self.type_name(ty)));
                }
                let s = self.action_scope(a)?;
                let applies = self.applies(e, &s, &at);
                let s = Scope { row: Some(pool), calc: false, ..s };
                let filter = self.optional_fitting(pool_json, "where", &s, &T::Bool, &format!("{at}/pool"));
                match (applies, filter) {
                    (Some(applies), Some(filter)) => {
                        by_action.insert(a, (applies, filter.map(|ex| sql::filter(&self.types, &self.types[pool], ex))));
                    }
                    _ => fine = false,
                }
            }
            let order = match e.strings_of("order") {
                Some(keys) => self.sort_keys(&keys, pool, &format!("{at}/order"))?,
                None => vec![SortKey { ex: Ex::Get(Src::Row, ID), t: T::Ref(pool), desc: false }],
            };
            let keep_json = e.get("keep")?;
            let keep = self.counted_states(e, "keep/states", names(keep_json, "states"), ty, &at)?;
            let stretch = if keep_json.get("from").is_some() {
                let at = format!("{at}/keep");
                let (from, to, _) = self.stretch(ty, keep_json, &at)?;
                if !self.types[ty].fields[from].required {
                    return self.no("bad_type", &format!("{at}/from"), "the beginning is a required field");
                }
                Some((from, to))
            } else {
                None
            };
            fine.then_some(Assign { ty, into, pool, by_action, order, keep, stretch, leave_null, spec: spec_of(e) })
        }).collect()
    }

    pub(super) fn stocks(&self) -> Vec<Option<Stock>> {
        self.sheet.list_of("stocks").iter().enumerate().map(|(i, e)| {
            let at = format!("/stocks/{i}");
            let (ty, field) = self.field_of(e.text_of("level"), &format!("{at}/level"))?;
            let claims: Vec<Option<Claim>> = e.list_of("claims").iter().enumerate().map(|(j, c)| self.claim(c, ty, &format!("{at}/claims/{j}"))).collect();
            let adds: Vec<Option<Add>> = e.list_of("add").iter().enumerate().map(|(j, a)| {
                let at = format!("{at}/add/{j}");
                let action = self.action_named(a.text_of("action"), &format!("{at}/action"))?;
                let s = self.action_scope(action)?;
                let applies = self.applies(a, &s, &at);
                let (item, quantity) = (self.fitting(a, "item", &s, &T::Ref(ty), &at), self.fitting(a, "quantity", &s, &T::Int, &at));
                Some(Add { action, item: item?, quantity: quantity?, can_reduce: a.flag_of("can_reduce", false), applies: applies? })
            }).collect();
            Some(Stock { ty, field, claims: claims.into_iter().collect::<Option<_>>()?, adds: adds.into_iter().collect::<Option<_>>()?, spec: spec_of(e) })
        }).collect()
    }

    fn claim(&self, c: &Json, stocked: TyId, at: &str) -> Option<Claim> {
        let ty = self.type_named(c.text_of("type"), &format!("{at}/type"))?;
        let states = self.counted_states(c, "states", names(c, "states"), ty, at);
        let s = Scope { rec: Some(ty), ..Scope::default() };
        let at_items = format!("{at}/items");
        let (items, (item_ty, is_list)) = self.items_path(c.text_of("items"), &s, &at_items)?;
        let at_item = format!("{at}/item");
        let item = if is_list {
            let form = &self.types[item_ty];
            let refs: Vec<usize> = (0..form.fields.len()).filter(|f| form.fields[*f].t == Some(T::Ref(stocked)) && !form.has_table() | (*f != ID)).collect();
            Some(match (c.str_of("item"), refs.as_slice()) {
                (Some(name), _) => self.stored_field(item_ty, name, &at_item, |t| *t == T::Ref(stocked))?,
                (None, [one]) => *one,
                (None, []) => return self.no("bad_name", &at_items, format!("the items do not name a {}", self.type_name(stocked))),
                _ => return self.no("bad_pair", at, "several fields of the item could be the stocked record: item is missing"),
            })
        } else if item_ty != stocked {
            return self.no("bad_type", &at_items, format!("this is not a reference to {}", self.type_name(stocked)));
        } else {
            None
        };
        let s = Scope { item: Some(item_ty), ..s };
        let quantity = self.optional_fitting(c, "quantity", &s, &T::Int, at);
        let when = self.optional_fitting(c, "when", &s, &T::Bool, at);
        Some(Claim { ty, states: states?, items, item, quantity: quantity?, when: when? })
    }

    pub(super) fn balances(&self) -> Vec<Option<Balance>> {
        self.sheet.list_of("balances").iter().enumerate().map(|(i, e)| {
            let at = format!("/balances/{i}");
            let (_, of) = self.balance_index(e.text_of("name"))?;
            let of = of?;
            let s = Scope { row: Some(of), clock: true, ..Scope::default() };
            let opening = self.optional_fitting(e, "opening", &s, &T::Int, &at);
            let expires = self.optional_fitting(e, "expires", &s, &T::Time, &at);
            let entries: Vec<Option<BalanceEntry>> = e.list_of("entries").iter().enumerate().map(|(j, x)| {
                let at = format!("{at}/entries/{j}");
                let (on, ty) = self.trigger(x.get("on")?, &format!("{at}/on"))?;
                let s = self.trigger_scope(&on, ty)?;
                let applies = self.applies(x, &s, &at);
                let (holder, amount) = (self.fitting(x, "holder", &s, &T::Ref(of), &at), self.fitting(x, "amount", &s, &T::Int, &at));
                Some(BalanceEntry { on, applies: applies?, holder: holder?, amount: amount?, floor: floor_of(x), spec: spec_of(x) })
            }).collect();
            Some(Balance { of, opening: opening?, expires: expires?, entries: entries.into_iter().collect::<Option<_>>()? })
        }).collect()
    }

    /// A `kind` in the sheet is one of `kinds`; without `kinds` there is none.
    fn kind(&self, receivable: usize, e: &Json, at: &str) -> Option<Option<String>> {
        let kinds = names(&self.sheet.list_of("receivables")[receivable], "kinds");
        match e.str_of("kind") {
            None => Some(None),
            Some(k) if kinds.iter().any(|x| x == k) => Some(Some(k.to_string())),
            Some(k) => self.no("bad_name", &format!("{at}/kind"), format!("there is no kind {k}")),
        }
    }

    pub(super) fn receivables(&self) -> Vec<Option<Receivable>> {
        self.sheet.list_of("receivables").iter().enumerate().map(|(i, e)| {
            let at = format!("/receivables/{i}");
            let name = e.text_of("name").to_string();
            let (_, of) = self.receivable_index(&name)?;
            let of = of?;
            let charge_ty = self.type_named(&format!("{name}.charge"), &at)?;
            let named = e.str_of("apply") == Some("named");
            let credit = e.str_of("excess") == Some("credit");
            if named && (credit || e.get("order").is_some()) {
                return self.no("bad_pair", &at, "named has no order and refuses what is over");
            }
            let charges: Vec<Option<ChargeEntry>> = e.list_of("charges").iter().enumerate().map(|(j, c)| {
                let at = format!("{at}/charges/{j}");
                let (on, ty) = self.trigger(c.get("on")?, &format!("{at}/on"))?;
                let s = self.trigger_scope(&on, ty)?;
                let applies = self.applies(c, &s, &at);
                let (debtor, amount, due) =
                    (self.fitting(c, "debtor", &s, &T::Ref(of), &at), self.fitting(c, "amount", &s, &T::Int, &at), self.fitting(c, "due", &s, &T::Day, &at));
                let lines: Vec<Option<(String, Ex)>> = c.list_of("lines").iter().enumerate()
                    .map(|(n, l)| Some((l.text_of("label").to_string(), self.fitting(l, "amount", &s, &T::Int, &format!("{at}/lines/{n}"))?))).collect();
                let kind = self.kind(i, c, &at);
                Some(ChargeEntry { on, applies: applies?, debtor: debtor?, amount: amount?, due: due?, kind: kind?, lines: lines.into_iter().collect::<Option<_>>()? })
            }).collect();
            let payments = e.get("payments").map(|p| self.payments(p, of, charge_ty, named, &format!("{at}/payments")));
            let order = e.strings_of("order").unwrap_or_else(|| ["due", "kind", "created"].map(String::from).to_vec());
            let order = order.iter().map(|o| match o.as_str() {
                "due" => charge::DUE,
                "month" => charge::MONTH,
                "kind" => charge::KIND,
                "amount" => charge::AMOUNT,
                _ => ID, // `created` goes by id
            }).collect();
            let payments = match payments {
                Some(p) => Some(p?),
                None => None,
            };
            Some(Receivable { of, charge_ty, charges: charges.into_iter().collect::<Option<_>>()?, payments, named, order, credit })
        }).collect()
    }

    fn payments(&self, p: &Json, of: TyId, charge_ty: TyId, named: bool, at: &str) -> Option<Payments> {
        let action = self.action_named(p.text_of("on"), &format!("{at}/on"))?;
        let head = self.head(action)?;
        if head.mode != Mode::Create {
            return self.no("bad_pair", &format!("{at}/on"), "a payment is a record that is created");
        }
        if named != p.get("charge").is_some() || named == p.get("debtor").is_some() {
            return self.no("bad_pair", at, "named takes a charge, oldest_first a debtor");
        }
        let s = self.action_scope(action)?;
        let debtor = self.optional_fitting(p, "debtor", &s, &T::Ref(of), at);
        let charge = self.optional_fitting(p, "charge", &s, &T::Ref(charge_ty), at);
        let (amount, date) = (self.fitting(p, "amount", &s, &T::Int, at), self.fitting(p, "date", &s, &T::Day, at));
        let own = Scope { row: Some(head.ty), own_fields: true, ..Scope::default() };
        let counts_while = self.optional_fitting(p, "counts_while", &own, &T::Bool, at);
        Some(Payments { action, ty: head.ty, debtor: debtor?, amount: amount?, date: date?, charge: charge?, counts_while: counts_while?, spec: spec_of(p) })
    }

    pub(super) fn stored_fields(&self) -> Vec<Option<Derived>> {
        let stored = self.sheet.list_of("derived").iter().enumerate().filter(|(_, d)| d.str_of("worked_out").is_none());
        stored.map(|(i, d)| {
            let at = format!("/derived/{i}");
            let (ty, field) = self.field_of(d.text_of("field"), &format!("{at}/field"))?;
            let t = self.types[ty].fields[field].t.clone()?;
            let triggers = d.get("worked_out").map(|w| w.list_of("on")).unwrap_or_default();
            let on: Vec<Option<_>> = triggers.iter().enumerate().map(|(j, on)| {
                let at_on = format!("{at}/worked_out/on/{j}");
                let (on, about) = self.trigger(on, &at_on)?;
                if about != ty {
                    return self.no("bad_type", &at_on, format!("this is about {}, not {}", self.type_name(about), self.type_name(ty)));
                }
                let s = self.trigger_scope(&on, ty)?;
                let applies = self.applies(d, &s, &at);
                let value = self.fitting(d, "value", &s, &t, &at);
                Some((on, applies?, value?))
            }).collect();
            Some(Derived { ty, field, on: on.into_iter().collect::<Option<_>>()? })
        }).collect()
    }

    pub(super) fn series(&self) -> Vec<Option<Series>> {
        self.sheet.list_of("series").iter().enumerate().map(|(i, e)| self.one_series(e, &format!("/series/{i}"))).collect()
    }

    fn one_series(&self, e: &Json, at: &str) -> Option<Series> {
        let action = self.action_named(e.text_of("on"), &format!("{at}/on"))?;
        let s = self.action_scope(action)?;
        let subjects = match e.get("for_each") {
            Some(f) => Some(self.type_named(f.text_of("type"), &format!("{at}/for_each/type"))?),
            None => None,
        };
        let s = Scope { row: subjects, ..s };
        let applies = self.applies(e, &s, at);
        let filter = match e.get("for_each") {
            Some(f) => self.optional_fitting(f, "where", &s, &T::Bool, &format!("{at}/for_each")),
            None => Some(None),
        };
        let every = e.get("every")?;
        let unit = Unit::from_word(every.text_of("unit"))?;
        if every.get("weekdays").is_some() && unit != Unit::Week {
            return self.no("bad_pair", &format!("{at}/every"), "weekdays go only with week");
        }
        let mut weekdays: Vec<i64> = names(every, "weekdays").iter().flat_map(|d| super::pieces::weekdays(d)).filter_map(|d| i64::try_from(d).ok()).collect();
        weekdays.sort_unstable();
        let first = self.fitting(e, "first", &s, &T::Day, at);
        let end = if e.get("count").is_some() { self.fitting(e, "count", &s, &T::Int, at).map(Ok) } else { self.fitting(e, "until", &s, &T::Day, at).map(Err) };
        let inner = Scope { period: true, ..s.clone() };
        let calendar = self.calendar_key(e, &inner, at);
        let skip = e.str_of("on_conflict") == Some("skip");

        let amount_at = format!("{at}/amount");
        let amount = match e.get("amount") {
            Some(a) => {
                let split = a.get("split").is_some();
                if split && skip {
                    return self.no("bad_pair", &amount_at, "the parts of a split would not add up if one is skipped");
                }
                let name = a.str_of("split").or(a.str_of("same"))?;
                let calc = self.calc(name, &s, &amount_at);
                Some((Ex::Calc(calc?), split))
            }
            None => None,
        };
        let into = e.get("amount").and_then(|a| a.str_of("into"));
        let creates = e.get("creates")?;
        let at_creates = format!("{at}/creates");
        let creates = if let Some(name) = creates.str_of("charge") {
            let Some((receivable, of)) = self.receivable_index(name) else {
                return self.no("bad_name", &format!("{at_creates}/charge"), format!("there is no Receivable {name}"));
            };
            if amount.is_none() || into.is_some() {
                return self.no("bad_pair", &amount_at, "a charge needs an amount, which goes nowhere else");
            }
            let debtor = self.fitting(creates, "debtor", &inner, &T::Ref(of?), &at_creates);
            let due = self.optional_fitting(creates, "due", &inner, &T::Day, &at_creates);
            let kind = self.kind(receivable, creates, &at_creates);
            Creates::Charge { receivable, debtor: debtor?, due: due?, kind: kind? }
        } else {
            let ty = self.created_type(creates.text_of("type"), &at_creates)?;
            let fields = self.values(creates.map_of("fields"), ty, &inner, true, &format!("{at_creates}/fields"));
            let into = match (into, &amount) {
                (Some(name), Some(_)) => {
                    let at = format!("{amount_at}/into");
                    let f = self.stored_field(ty, name, &at, |t| matches!(t, T::Int | T::Dec))?;
                    if self.types[ty].fields[f].owner == crate::model::Owner::Engine {
                        return self.no("not_writable", &at, format!("only the engine writes {name}"));
                    }
                    if creates.get("fields").is_some_and(|x| x.get(name).is_some()) {
                        return self.no("bad_pair", &at, format!("{name} is among the fields too"));
                    }
                    Some(f)
                }
                (None, Some(_)) => return self.no("bad_pair", &amount_at, "into is missing: the field that takes the amount"),
                _ => None,
            };
            let fields = fields?;
            let given: HashSet<usize> = fields.iter().map(|f| f.0).chain(into).collect();
            self.check_sources(ty, &given, Creator::Other, &at_creates);
            Creates::Record { ty, fields, into }
        };
        Some(Series {
            action,
            applies: applies?,
            for_each: match subjects {
                Some(ty) => Some((ty, filter?.map(|ex| sql::filter(&self.types, &self.types[ty], ex)))),
                None => None,
            },
            unit,
            n: every.get("n").and_then(Json::as_i64).unwrap_or(1),
            weekdays,
            first: first?,
            end: end?,
            calendar: calendar?,
            creates,
            amount,
            leftover_first: e.str_of("leftover_to") == Some("first"),
            skip_past: e.str_of("past") == Some("skip"),
            skip,
            spec: spec_of(e),
        })
    }

    /// A type whose records a Series or a Follow-on can create.
    fn created_type(&self, name: &str, at: &str) -> Option<TyId> {
        let at = format!("{at}/type");
        let ty = self.type_named(name, &at)?;
        if self.actor_ty == Some(ty) {
            return self.no("bad_pair", &at, "the key of the new actor would be lost");
        }
        if self.types[ty].parent.is_some() {
            return self.no("bad_pair", &at, format!("{name} is created only with its parent"));
        }
        Some(ty)
    }

    pub(super) fn follow_ons(&self) -> Vec<Option<FollowOn>> {
        self.sheet.list_of("follow_ons").iter().enumerate().map(|(i, e)| self.follow_on(e, &format!("/follow_ons/{i}"))).collect()
    }

    fn follow_on(&self, e: &Json, at: &str) -> Option<FollowOn> {
        let (after, ty) = self.trigger(e.get("after")?, &format!("{at}/after"))?;
        let s = self.trigger_scope(&after, ty)?;
        let applies = self.applies(e, &s, at);
        let each = match e.get("each") {
            Some(x) => {
                let at = format!("{at}/each");
                let ty = self.type_named(x.text_of("type"), &format!("{at}/type"))?;
                let s = Scope { row: Some(ty), calc: false, ..s.clone() };
                let ex = self.fitting(x, "where", &s, &T::Bool, &at);
                Some((ty, ex))
            }
            None => None,
        };
        let row = each.as_ref().map(|x| x.0);
        let s = Scope { row, ..s };
        let (mut moves, mut sets, mut then) = (Vec::new(), Vec::new(), Vec::new());
        let mut fine = true;
        for (j, d) in e.list_of("do").iter().enumerate() {
            let at = format!("{at}/do/{j}");
            let done: Option<()> = (|| {
                if d.get("move").is_some() || d.get("set").is_some() {
                    let Some(row) = row else { return self.no("bad_pair", &at, "move and set need each") };
                    if let Some(m) = d.get("move") {
                        moves.push(self.follow_move(m, row, &format!("{at}/move"))?);
                    } else {
                        sets.extend(self.values(d.map_of("set"), row, &s, false, &format!("{at}/set"))?);
                    }
                } else {
                    then.push(self.follow_do(d, &s, &at)?);
                }
                Some(())
            })();
            fine &= done.is_some();
        }
        let each = match each {
            Some((ty, ex)) => Some((ty, sql::filter(&self.types, &self.types[ty], ex?))),
            None => None,
        };
        let applies = applies?;
        fine.then_some(FollowOn { after, applies, each, moves, sets, then })
    }

    fn follow_move(&self, m: &Json, row: TyId, at: &str) -> Option<(usize, String)> {
        let state = m.text_of("to").to_string();
        let lifecycles = &self.types[row].lifecycles;
        let lifecycle = match m.str_of("field") {
            Some(f) => self.lifecycle_named(&format!("{}.{f}", self.type_name(row)), &format!("{at}/field"))?,
            None => match lifecycles.as_slice() {
                [one] => *one,
                [] => return self.no("bad_name", at, format!("{} has no states", self.type_name(row))),
                _ => return self.no("bad_pair", at, format!("{} has several Lifecycles: field is missing", self.type_name(row))),
            },
        };
        self.states(lifecycle, Some(vec![state.clone()]), false, &format!("{at}/to"))?;
        Some((lifecycle, state))
    }

    fn follow_do(&self, d: &Json, s: &Scope, at: &str) -> Option<Do> {
        if let Some(c) = d.get("create") {
            let at = format!("{at}/create");
            let ty = self.created_type(c.text_of("type"), &at)?;
            let fields = self.values(c.map_of("fields"), ty, s, true, &format!("{at}/fields"))?;
            self.check_sources(ty, &fields.iter().map(|f| f.0).collect(), Creator::Other, &at);
            return Some(Do::Create { ty, fields });
        }
        if let Some(x) = d.get("entry") {
            let at = format!("{at}/entry");
            let Some((balance, of)) = self.balance_index(x.text_of("balance")) else {
                return self.no("bad_name", &format!("{at}/balance"), format!("there is no Balance {}", x.text_of("balance")));
            };
            let (holder, amount) = (self.fitting(x, "holder", s, &T::Ref(of?), &at), self.fitting(x, "amount", s, &T::Int, &at));
            return Some(Do::Entry { balance, holder: holder?, amount: amount?, floor: floor_of(x) });
        }
        let c = d.get("charge")?;
        let at = format!("{at}/charge");
        let Some((receivable, of)) = self.receivable_index(c.text_of("receivable")) else {
            return self.no("bad_name", &format!("{at}/receivable"), format!("there is no Receivable {}", c.text_of("receivable")));
        };
        let (debtor, amount, due) = (self.fitting(c, "debtor", s, &T::Ref(of?), &at), self.fitting(c, "amount", s, &T::Int, &at), self.fitting(c, "due", s, &T::Day, &at));
        let kind = self.kind(receivable, c, &at);
        Some(Do::Charge { receivable, debtor: debtor?, amount: amount?, due: due?, kind: kind? })
    }
}

/// `floor`: 0 if it is missing, no limit if it is `null`.
fn floor_of(e: &Json) -> Option<i64> {
    match e.get("floor") {
        None => Some(0),
        Some(f) => f.as_i64(),
    }
}
