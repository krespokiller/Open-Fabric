// Package plan turns a sheet into a plan: every name is resolved to what it
// means, every expression has its types, and everything that §6.2 asks to check
// is checked. The engine runs a plan and never looks at the sheet again.
//
// A plan is only data. It is made once, at the start, and never changes.
package plan

import (
	"engine/internal/expr"
	"engine/internal/jsonx"
	"engine/internal/value"
)

// Roles of the engine itself.
const (
	Admin  = "admin"
	Public = "public"
)

// None is the state of a record that does not exist yet.
const None = "none"

// Plan is the whole business.
type Plan struct {
	V11       bool // the sheet is of version 1.1 of the norm
	Zone      value.Zone
	Language  string
	Records   []*Record // stored types in code point order, then the read-only types
	Actor     *Actor    // nil if the sheet has none
	Routes    []*Route
	Errors    Errors
	ErrorBody any

	Lifecycles  []*Lifecycle
	Timed       []*Timed // in the order of §9.6: by T.f, then their order
	Balances    []*Balance
	Receivables []*Receivable
	Stocks      []*Stock
	Waitings    []*Waiting
	Tallies     []*Tally
	Codes       []*Code
}

// Errors changes the answers of refusals, by reason.
type Errors map[string]*Refuse

// Refuse is what an entry or an `errors` object says about a refusal. A zero
// field says nothing.
type Refuse struct {
	Status  int
	Code    string
	Message *string
	Word    string // the key `error`
}

// Type is the type of a field or of an expression.
type Type struct {
	Kind    value.Kind
	To      *Record  // Ref: the type of record. List: the type of its items
	Options []string // Choice, Choices

	literal bool // a text literal, which can stand for a word of a choice
	role    bool // actor.role, which can only be compared
	clock   int8 // Duration: 1 in minutes or hours, -1 in days or longer, 0 not known
}

// Source says who gives a field its value.
type Source uint8

// The sources of §9.1. All but Caller are the engine.
const (
	Caller Source = iota
	ByLifecycle
	ByDerived
	ByLive
	ByNumber
	ByCode
	ByCopy
	ByParent
	ByPosition
	ByStock // only a creation can give it
	BySystem
)

// Record is a type of records: declared in the sheet, or A.charge, W.entry, the
// items of a list, or the input of an action.
type Record struct {
	Name   string
	Fields []*Field // in code point order; Field.Index is the place in it
	byName map[string]*Field
	ID     *Field
	// Created is not a member of Fields either.
	Created *Field

	Stored   bool   // has a table of its own
	ReadOnly bool   // A.charge and W.entry: no action writes it
	ItemOf   *Field // the list whose items are records of this type

	Lifecycles []*Lifecycle
	Derived    []*Derived // stored ones
	Codes      []*Code
	Uniques    []*Unique
	Rates      []*Rate // whose rows are records of this type
	Intervals  []*Interval
	Assigns    []*Assign
	Claims     []*Claim
	Balances   []*Balance // of this type
	Entries    []*BalanceEntry
	Charges    []*Charge
	Payments   []*Payments // whose payments are records of this type
	FollowOns  []*FollowOn // that a record of this type can start

	Visibility *Visibility
	Shape      *Shape // the default one
}

// Field finds a field, `id` and `created` included.
func (r *Record) Field(name string) *Field { return r.byName[name] }

// Field is a field of a Record or of an input.
type Field struct {
	Name     string
	Of       *Record
	Index    int // in Record.Fields; -1 is id, -2 is created
	Type     Type
	Required bool
	Default  value.Value

	Min, Max       value.Value
	MinLen, MaxLen int
	Clean          []string

	Source Source
	Number *Number
	List   *List
	Live   *Node // the value of a live field
	// Native names a live field that the engine works out itself (§9.16).
	Native string
	needs  bool // the live value needs a tally, calc or rate
	state  int8 // of the check of the live value: 0 not begun, 1 going on, 2 done

	// Only of inputs:
	Wire   string
	InPath bool
	By     *Field // the caller sends the value of this field, not the id
	Late   *List  // the list checks that wait for step 5; nil if there are none
}

// Number is the key `number`.
type Number struct {
	Per   []*Field
	Start int64
}

// List holds the rules of a field of type list.
//
// A list of plain values, which only an input can be, is a list whose items have
// the two fields `position` and `value`: so its references are checked and
// followed like those of any other list.
type List struct {
	Value    *Field // set if the caller sends plain values: the field for one of them
	NoRepeat bool   // of plain values: two equal ones are refused
	Position *Field // the engine writes the place of each item here

	Items    *Record
	Parent   *Field // set if the items are records with their own id
	Min, Max int
	UniqueBy *Field
	Total    *Total
	AtLeast  *AtLeast
	Copies   []Copy
}

// Total is a rule on the sum of a field over the items. Equals is Min and Max at once.
type Total struct {
	Field    *Field
	Min, Max value.Value
}

// AtLeast is the list check with a condition.
type AtLeast struct {
	Where, When *Node
	N           int
}

// Copy fills a field of an item from the record that the item refers to.
type Copy struct {
	To   *Field
	Path []*Field
}

// Actor is §9.2.
type Actor struct {
	Type        *Record
	Role        string
	RoleField   *Field
	AdminKey    string // the name of the variable
	Header      string
	Prefix      string
	BlockedWhen *Node
}

// Applies says when an entry applies. A nil part always does.
type Applies struct {
	Roles []string
	When  *Node
}

// Visibility is §9.3.
type Visibility struct {
	Rows []RowRule
	Hide []HideRule
}

// RowRule opens rows to roles.
type RowRule struct {
	Roles []string
	Where *Node
}

// HideRule hides fields from roles.
type HideRule struct {
	Fields []*Field
	Applies
}

// Route is a method and a path with what answers there.
type Route struct {
	Method   string
	Segments []Segment // none for the path "/"
	Action   *Action
	View     *View
}

// Segment is a literal or a parameter.
type Segment struct{ Literal, Param string }

// Op is what an action does with its target.
type Op string

// The modes of an action.
const (
	Create  Op = "create"
	Change  Op = "change"
	Replace Op = "replace"
	Upsert  Op = "upsert"
)

// Action is §9.4 with all the entries that name it.
type Action struct {
	Name     string
	Roles    []string
	Target   *Record
	Mode     Op
	Find     []Setter // the fields that find the target, in code point order
	ReachAny bool
	Input    *Record
	Refuse   bool // unknown fields are refused
	Copies   []Plain
	Set      []Setter
	Make     []*Maker
	Clock    *Field
	InOrder  bool
	Status   int
	Answer   *Shape
	Errors   Errors
	NewActor bool // the action can create a record of the actor type

	Repeat   *RepeatKey
	Lives    []ActionLife // one for each Lifecycle of the target type
	Windows  []*Window
	Code     *Code // that this action checks
	MakeCode []*Code
	Adds     []*StockAdd
	Series   []*Series
	Guards   []*Guard
	Limits   []*Limit
	Waiting  *Waiting
}

// Setter gives a field the value of an expression.
type Setter struct {
	Field *Field
	Value *Node
}

// Plain is a plain copy of an input to a field of the target. AtLeast is the
// list check of To, which can read the input of this action. Into is set if From
// is a list of plain values: the field of the items of To that gets the value.
type Plain struct {
	From, To *Field
	AtLeast  *AtLeast
	Into     *Field
}

// Maker makes items of a list (§9.1): Times of them, one for each record of the
// type Each, or one if both are nil.
type Maker struct {
	List    *Field
	When    *Node
	Times   *Node
	Each    *Record
	Where   *Node
	Order   []SortKey
	Max     int
	Fields  []Setter
	AtLeast *AtLeast // the list check of List, for the place of this maker
}

// ActionLife joins an action with a Lifecycle of its target.
type ActionLife struct {
	Life  *Lifecycle
	Moves []*Move // that name the action, in the order of the sheet
}

// RepeatKey is §9.5.
type RepeatKey struct {
	Index    int
	Header   string
	Required bool
	All      bool // the scope is the entry, not the action
	First    bool // a different call gets the first answer
	Keep     *value.Duration
}

// Lifecycle is §9.6.
type Lifecycle struct {
	Name    string // T.f
	Of      *Record
	Field   *Field
	Initial string
	Moves   []*Move
	Timed   []*Timed
	Final   map[string]bool
	Refuse  *Refuse
}

// Move is an entry of `moves`.
type Move struct {
	Index    int
	Life     *Lifecycle
	Action   *Action
	From     []string
	To       string
	MaxTimes int
	AsIs     *Node
	Applies
}

// Timed is an entry of `timed`. The offers of a Waiting list end by one too.
type Timed struct {
	Index int
	Life  *Lifecycle // nil for an offer
	Offer *Waiting
	From  []string
	At    *Node
	To    string
	// Own is true if At reads only stored fields of the record itself, so that
	// the moment can be kept in a column.
	Own bool
}

// Trigger is an event of §8.2.
type Trigger struct {
	Action   *Action
	Life     *Lifecycle
	Timed    bool
	From, To []string // nil is any
}

// Guard is §9.7.
type Guard struct {
	Require *Node
	Applies
	Reason string
	Refuse *Refuse
}

// Window is §9.8.
type Window struct {
	Value, From, To *Node
	FromOut, ToOut  bool // the limit itself is out
	Calendar        *CalendarUse
	WholeUntil      *Node
	Step            int64 // milliseconds, 0 is none
	Applies
	Refuse *Refuse
}

// Calendar is §9.9. Week has the stretches of each weekday, Monday first.
type Calendar struct {
	Name string
	Week [7][]Hours
	Per  *Record

	Exceptions           *Record
	Day, Open, Close, Of *Field
}

// Hours is a stretch of a day in minutes of the clock face. To is over 1440 if it ends on the next day.
type Hours struct{ From, To int }

// CalendarUse names a calendar in an entry or a function.
type CalendarUse struct {
	Calendar *Calendar
	Of       *Node
}

// Unique is §9.10.
type Unique struct {
	Index  int
	Of     *Record
	Fields []*Field
	While  *Node
	Refuse *Refuse
}

// Tally is §9.11.
type Tally struct {
	Name  string
	Over  *Record
	Fn    string
	Field *Field
	Order []SortKey
	Type  Type
}

// Aggregate is what a Tally and a total work out over some rows.
type Aggregate struct {
	Fn    string
	Field *Field
	Order []SortKey
	Type  Type
}

// Aggregate gives the function of the Tally.
func (t *Tally) Aggregate() Aggregate { return Aggregate{t.Fn, t.Field, t.Order, t.Type} }

// TallyUse is a Tally in one place, with the filter checked for that place.
type TallyUse struct {
	*Tally
	Where *Node
}

// Limit is the `limit` of a Tally for one action.
type Limit struct {
	Tally    *TallyUse
	Max, Min *Node
	Applies
	Refuse *Refuse
}

// Interval is §9.12.
type Interval struct {
	Index            int
	Of               *Record
	Resource         *Field
	From, To         *Field
	Amount, Capacity *Node
	Before, After    *value.Duration
	State            *Field
	CountsIn         []string // nil: always
	Refuse           *Refuse
}

// Assign is §9.13.
type Assign struct {
	Index    int
	Of       *Record
	Into     *Field
	Pool     *Record
	Order    []SortKey
	State    *Field
	States   []string
	From, To *Field
	Leave    bool // null if none is free
	Actions  []AssignOn
	Refuse   *Refuse
}

// AssignOn is an Assign in one of its actions.
type AssignOn struct {
	Action *Action
	Where  *Node
	Applies
}

// Stock is §9.14.
type Stock struct {
	Index  int
	Level  *Field
	Refuse *Refuse
}

// Claim is an entry of `claims`.
type Claim struct {
	Stock    *Stock
	State    *Field
	States   []string
	Items    []*Field // the path from the record
	Item     *Field   // in the items of a list; nil if Items is a ref
	Quantity *Node    // nil is 1
	When     *Node
}

// StockAdd is an entry of `add`.
type StockAdd struct {
	Stock          *Stock
	Item, Quantity *Node
	CanReduce      bool
	Applies
}

// Balance is §9.15.
type Balance struct {
	Name    string
	Of      *Record
	Opening *Node
	Expires *Node
}

// BalanceEntry is an entry of a Balance.
type BalanceEntry struct {
	Balance        *Balance
	On             Trigger
	Holder, Amount *Node
	Floor          *int64 // nil is no limit
	Applies
	Refuse *Refuse
}

// Receivable is §9.16.
type Receivable struct {
	Name     string
	Of       *Record
	Charge   *Record // the type A.charge
	Named    bool
	Order    []*Field
	Credit   bool // what is over is kept and not refused
	Payments *Payments
}

// Charge is an entry of `charges`.
type Charge struct {
	Receivable          *Receivable
	On                  Trigger
	Debtor, Amount, Due *Node
	Kind                value.Value
	Lines               []ChargeLine
	Applies
}

// ChargeLine is a part of a charge.
type ChargeLine struct {
	Label  string
	Amount *Node
}

// Payments says how the target of an action is a payment.
type Payments struct {
	Receivable                   *Receivable
	On                           *Action
	Debtor, Amount, Date, Charge *Node
	CountsWhile                  *Node
	Refuse                       *Refuse
}

// Series is §9.19.
type Series struct {
	Index               int
	Each                *Record
	Where               *Node
	Unit                string
	N                   int64
	Weekdays            []int
	First, Count, Until *Node
	Calendar            *CalendarUse

	Creates     *Record // nil for a charge
	Fields      []Setter
	Receivable  *Receivable
	Debtor, Due *Node
	Kind        value.Value

	Amount    *Node // a use of a Calculation
	Split     bool
	Into      *Field
	LeftFirst bool // the first period takes what is left over
	SkipPast  bool
	Skip      bool // a period in conflict is left out
	Limits    []*Limit
	Applies
	Refuse *Refuse
}

// Derived is a stored field of §9.20.
type Derived struct {
	Field *Field
	On    []DerivedOn
}

// DerivedOn is the value for one of its triggers.
type DerivedOn struct {
	Trigger
	Value *Node
	Applies
}

// FollowOn is §9.21.
type FollowOn struct {
	After Trigger
	Each  *Record
	Where *Node
	Move  []StateChange
	Set   []Setter
	Make  []*Maker // `add_items`
	Do    []Effect // the others, in their order
	Applies
}

// StateChange moves a record to a state.
type StateChange struct {
	Life *Lifecycle
	To   string
}

// Effect is a `create`, an `entry` or a `charge` of a Follow-on.
type Effect struct {
	Create *Record
	Fields []Setter
	Make   []*Maker
	Entry  *BalanceEntry
	Charge *Charge
}

// Code is §9.22.
type Code struct {
	Index      int
	Field      *Field
	Length     int
	Letters    bool
	ValidWhile *Node
	Input      *Field
	MaxWrong   int
	InARow     bool
	Lock       value.Duration
	CallClock  bool // the lock looks at `now` of the call, not at the clock of the server
	Refuse     *Refuse
}

// View is §9.23.
type View struct {
	Name   string
	Roles  []string
	Params *Record
	Refuse bool
	Parts  []*Part
	Single bool // the only part is the whole body
	Page   []string
	Errors Errors
}

// Part is a part of a View.
type Part struct {
	Name  string
	Over  *Record
	Find  []Setter // of a `one`
	Where []Piece
	Total *Aggregate

	LatestBy    []*Field
	LatestOrder []SortKey
	Sort        []SortKey
	Fields      *Shape
	PageSize    int
	PageParam   string
}

// Piece is a part of a filter that counts only if its parameters were sent.
type Piece struct {
	Where  *Node
	Params []*Field
}

// SortKey is an element of `sort` or `order`.
type SortKey struct {
	Path []*Field
	Desc bool
}

// Shape says how a value of an answer looks. It is one of these:
//   - Path: the value at the end of a path, or an array if Items is set;
//   - Members: an object;
//   - Key: the key of a new actor;
//   - When, Of, or both, with Inner: an object that can be null as a whole;
//   - Records, with Inner: an array of other records.
type Shape struct {
	Path    []*Field
	Items   *Shape
	Members []Member
	Key     bool

	When    *Node    // null unless this is true
	Of      []*Field // a path to the record that Inner shows
	Records *Related
	Inner   *Shape
}

// Member is a key of a Shape.
type Member struct {
	Name  string
	Shape *Shape
}

// Related says which records a `$records` shows (§9.23): those of the type Over
// whose reference By points to the record at that place.
type Related struct {
	Over  *Record
	By    *Field
	Where *Node
	Sort  []SortKey
	Max   int // 0 is no limit
}

// Waiting is §9.24.
type Waiting struct {
	Name      string
	Action    *Action
	Entry     *Record // the type W.entry
	Group     *Node
	Order     []SortKey
	MaxLength int // 0 is no limit
	Offer     *value.Duration
	Stop      bool
	Status    int
	Answer    *Shape
}

// Root says where a path begins, or names a value that is no path.
type Root uint8

// The roots of §5.2.
const (
	NoRoot Root = iota
	Input
	Rec
	New
	Row
	Outer
	Item
	Period
	Now
	Today
	ActorID
	ActorRole
	CodeMatches
	CalcRoot
	RateRoot
	TallyRoot
	Turn
	Each
)

// Node is a checked expression.
type Node struct {
	Op   expr.Op
	Type Type
	Args []*Node
	Val  value.Value // of a literal

	Root  Root // of a path
	Path  []*Field
	Calc  *CalcUse
	Rate  *RateUse
	Tally *TallyUse

	Fn       string // of a call
	Unit     string
	Up       bool
	Calendar *CalendarUse
	Balance  *Balance
	Account  *Receivable
	After    *Field // prior
	Number   string // account

	UsesRow bool // the value can differ from row to row of a filter
	needs   bool // needs a tally, calc or rate, also through a live field
	follows bool // a path in it follows a reference
}

// CalcUse is a Calculation in one place.
type CalcUse struct {
	Name  string
	Steps []*Step
}

// Step is a step of a Calculation; Do is the key that names it in the sheet.
type Step struct {
	Do    string
	When  *Node
	Value *Node // start, add, percent, at_least, at_most

	Items           *Node // lines: a path to a list or a ref
	Quantity        *Node
	Prices          []*Node
	From, To        *Node // time, each_day
	Length          *Node
	Unit            string
	Up              bool
	Rate            *Node
	EachDay         *RateUse
	Num, Den, Round int64
	Mode            string
}

// Rate is §9.18.
type Rate struct {
	Name      string
	Type      Type
	Bands     []bool // for each key
	Graduated bool
	Missing   *value.Value // nil: refuse
	Refuse    *Refuse

	Records   *Record // nil: the rows are in the sheet
	Keys      []RateKey
	Value     *Field
	ValidFrom *Field
}

// RateKey names the fields of a key in rows that are records.
type RateKey struct{ Exact, From, To *Field }

// RateUse is a Rate table in one place. Rows are the rows of the sheet with the
// types that the keys have there.
type RateUse struct {
	*Rate
	Reads []*Node
	Rows  []RateRow
	// PerDay is true inside a step each_day, where `period` is the reference day.
	PerDay bool
}

// RateRow is a row.
type RateRow struct {
	Keys      []RateCell
	Value     value.Value
	ValidFrom value.Value
}

// RateCell is the value of an exact key, or the ends of a band.
type RateCell struct{ Exact, From, To value.Value }

// Reasons gives the status of every reason to refuse a call (§7).
var Reasons = map[string]int{
	"test_clock_off": 400, "bad_clock": 400, "too_large": 413, "bad_request": 400, "no_route": 404, "no_method": 405,
	"no_key": 401, "bad_key": 401, "forbidden_role": 403,
	"bad_json": 400, "repeat_key_missing": 400, "bad_repeat_key": 400, "repeat_differs": 409,
	"bad_input": 400, "repeated_value": 400, "not_found": 404, "unknown_ref": 404,
	"out_of_order": 409, "bad_state": 409, "move_forbidden": 403, "too_many_times": 409,
	"outside_window": 409, "code_locked": 409, "wrong_code": 409,
	"rate_missing": 409, "overflow": 409, "too_many": 409,
	"invalid": 400, "forbidden": 403, "conflict": 409,
	"bad_record": 409, "rate_overlap": 409, "bad_stretch": 409, "no_room": 409, "no_unit": 409, "unit_taken": 409,
	"out_of_stock": 409, "below_floor": 409, "overpaid": 409, "bad_amount": 409, "no_value": 409,
	"period_exists": 409, "closed_day": 409, "final_state": 409, "duplicate": 409, "over_limit": 409,
	"already_waiting": 409, "busy": 503, "internal": 500,
}

var defaultErrorBody = func() any {
	o := jsonx.NewObject()
	o.Set("error", "$code")
	o.Set("message", "$message")
	return o
}()
