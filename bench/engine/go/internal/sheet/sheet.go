// Package sheet reads the order sheet (§6.1): the file, its JSON, its shape.
// The result is a tree of plain structs with the names of the sheet; what they
// mean together is checked by package plan.
package sheet

import (
	"encoding/json"
	"os"
	"strconv"

	"engine/internal/jsonx"
	"engine/internal/value"
)

// A Fault is one reason to refuse a sheet (§6.2).
type Fault struct {
	Load string `json:"load"`
	At   string `json:"at"`
	Why  string `json:"why,omitempty"`
}

// Whole is a whole number of the sheet. JSON Schema takes 5.0 and 5e0 for whole too.
type Whole int64

// UnmarshalJSON reads any writing of a whole number.
func (w *Whole) UnmarshalJSON(b []byte) error {
	r, ok := number(jsonx.Number(b))
	if !ok || !r.IsInt() || !r.Num().IsInt64() {
		return strconv.ErrRange
	}
	*w = Whole(r.Num().Int64())
	return nil
}

// Raw is a JSON value that is read later, when its type is known. A missing one is nil.
type Raw = json.RawMessage

// Sheet is the whole document.
type Sheet struct {
	Norm        any // 1 or "1.1"
	Name        string
	Timezone    string
	Language    string
	Errors      map[string]Refusal
	ErrorBody   Raw `json:"error_body"`
	Actor       *Actor
	Records     map[string]Record
	Actions     map[string]Action
	Views       map[string]View
	Calendars   map[string]Calendar
	Rates       map[string]Rate
	Visibility  []Visibility
	RepeatKeys  []RepeatKey `json:"repeat_keys"`
	Lifecycles  []Lifecycle
	Guards      []Guard
	Windows     []Window
	Uniques     []Unique
	Tallies     []Tally
	Intervals   []Interval
	Assigns     []Assign
	Stocks      []Stock
	Balances    []Balance
	Receivables []Receivable
	Calcs       []Calc
	Series      []Series
	Derived     []Derived
	FollowOns   []FollowOn `json:"follow_ons"`
	Codes       []Code
	Waitings    []Waiting
}

// New says whether the sheet is of version 1.1 of the norm. What version 1.0 does
// not know and the schema cannot see is refused by its help.
func (s *Sheet) New() bool { return s.Norm == "1.1" }

// Refusal holds the keys with which an entry changes its answer when it refuses (§7).
type Refusal struct {
	Status  Whole
	Code    string
	Message *string
	Error   string
}

// Applies holds the keys `roles` and `when`.
type Applies struct {
	Roles []string
	When  string
}

// Field declares a field of a Record, of an input or of a list item.
type Field struct {
	Type     string
	To       string
	Required *bool
	Default  Raw
	Min, Max Raw
	Length   *struct{ Min, Max *Whole }
	Clean    []string
	Options  []string
	Number   *struct {
		Per   []string
		Start *Whole
	}
	Items     map[string]Field
	ItemsType string `json:"items_type"`
	Parent    string
	MinItems  *Whole `json:"min_items"`
	MaxItems  *Whole `json:"max_items"`
	UniqueBy  string `json:"unique_by"`
	Total     *struct {
		Field            string
		Equals, Min, Max Raw
	}
	AtLeast *struct {
		Where string
		N     Whole
		When  string
	} `json:"at_least"`
	Copy     map[string]string
	Position string
	Wire     string
	By       string

	// Only of a list of plain values, which has no items:
	Of      *Field
	Repeats string
	AsItems *struct{ List, Field string } `json:"as_items"`
}

// Maker is what makes items of a list (§9.1).
type Maker struct {
	List, Times string
	ForEach     *struct {
		Type, Where string
		Order       []string
	} `json:"for_each"`
	Max    Whole
	Fields map[string]string
	When   string
}

// Record is a type of records.
type Record struct{ Fields map[string]Field }

// Actor is §9.2.
type Actor struct {
	Type        string
	Role        string
	RoleField   string `json:"role_field"`
	AdminKey    string `json:"admin_key"`
	Header      *string
	Prefix      *string
	BlockedWhen string `json:"blocked_when"`
}

// Visibility is §9.3.
type Visibility struct {
	Type string
	Rows []struct {
		Roles []string
		Where string
	}
	Hide []struct {
		Fields []string
		Applies
	}
}

// Action is §9.4.
type Action struct {
	Route  string
	Roles  []string
	Target struct {
		Type, Mode string
		Find       map[string]string
	}
	Reach   string
	Input   map[string]Field
	Unknown string
	Set     map[string]string
	Clock   *struct {
		Input   string
		InOrder bool `json:"in_order"`
	}
	MakeItems []Maker `json:"make_items"`
	Status    Whole
	Answer    Raw
	Errors    map[string]Refusal
}

// RepeatKey is §9.5.
type RepeatKey struct {
	Actions      []string
	Header       string
	Required     bool
	Scope        string
	OnDifference string `json:"on_difference"`
	Keep         string
}

// Lifecycle is §9.6.
type Lifecycle struct {
	Field   string
	States  []string
	Initial string
	Moves   []struct {
		Action string
		From   []string
		To     string
		Applies
		MaxTimes Whole  `json:"max_times"`
		AsIs     string `json:"as_is"`
	}
	Timed []struct {
		From   []string
		At, To string
	}
	Refusal
}

// Guard is §9.7.
type Guard struct {
	Actions []string
	Require string
	Applies
	Refusal
}

// Window is §9.8.
type Window struct {
	Actions         []string
	Value, From, To string
	FromIncluded    *bool `json:"from_included"`
	ToIncluded      *bool `json:"to_included"`
	Calendar        string
	WholeUntil      string `json:"whole_until"`
	Step            string
	Applies
	Refusal
}

// Calendar is §9.9.
type Calendar struct {
	Week       map[string][]string
	Exceptions *struct{ Type, Day, Open, Close, Of string }
	Per        string
}

// Unique is §9.10.
type Unique struct {
	Type   string
	Fields []string
	While  string
	Refusal
}

// Tally is §9.11.
type Tally struct {
	Name, Over, Where, Fn, Field string
	Order                        []string
	Limit                        *struct {
		Max, Min string
		Actions  []string
		Applies
		Refusal
	}
}

// Interval is §9.12.
type Interval struct {
	Type, Resource, From, To, Amount, Capacity, Before, After string
	CountsIn                                                  []string `json:"counts_in"`
	StateField                                                string   `json:"state_field"`
	Refusal
}

// Assign is §9.13.
type Assign struct {
	Type, Into string
	Pool       struct{ Type, Where string }
	Order      []string
	Keep       struct {
		States   []string
		From, To string
	}
	StateField string `json:"state_field"`
	Actions    []string
	NoneFree   string `json:"none_free"`
	Applies
	Refusal
}

// Stock is §9.14.
type Stock struct {
	Level  string
	Claims []struct {
		Type                        string
		States                      []string
		StateField                  string `json:"state_field"`
		Items, Item, Quantity, When string
	}
	Add []struct {
		Action, Item, Quantity string
		CanReduce              bool `json:"can_reduce"`
		Applies
	}
	Refusal
}

// Trigger is one of the forms of §8.2.
type Trigger struct {
	Action, Move, Timed string
	From, To            []string
}

// Balance is §9.15.
type Balance struct {
	Name, Of, Unit, Opening, Expires string
	Entries                          []struct {
		On             Trigger
		Holder, Amount string
		Floor          Raw
		Applies
		Refusal
	}
}

// Receivable is §9.16.
type Receivable struct {
	Name, Of string
	Kinds    []string
	Charges  []struct {
		On                        Trigger
		Debtor, Amount, Due, Kind string
		Lines                     []struct{ Label, Amount string }
		Applies
	}
	Payments *struct {
		On, Debtor, Amount, Date, Charge string
		CountsWhile                      string `json:"counts_while"`
		Refusal
	}
	Apply  string
	Order  []string
	Excess string
}

// Calc is §9.17.
type Calc struct {
	Name  string
	Steps []Step
}

// Step has exactly one of the kinds of steps set.
type Step struct {
	Start, Add string
	Lines      *struct {
		Items, Quantity string
		UnitPrice       []string `json:"unit_price"`
	}
	Time *struct {
		From, To, Length, Unit, Round, Rate string
	}
	EachDay *struct{ From, To, Rate string } `json:"each_day"`
	Percent string
	Times   string
	AtLeast string `json:"at_least"`
	AtMost  string `json:"at_most"`
	Round   string
	To      Whole
	When    string
}

// Rate is §9.18. Rows is an array of RateRow or an object RateRecords.
type Rate struct {
	Gives string
	Keys  []struct{ Read, Match string }
	Rows  Raw
	Mode  string
	// Missing is "refuse" or {"value": …}.
	Missing Raw
	Refusal
}

// RateRow is a row written in the sheet.
type RateRow struct {
	Keys      []Raw
	Value     Raw
	ValidFrom *string `json:"valid_from"`
}

// Band is a band key: two literals in a RateRow, two names of fields in a RateRecords.
type Band struct{ From, To Raw }

// RateRecords says which records are the rows.
type RateRecords struct {
	Type      string
	Keys      []Raw // a name, or a Band of names
	Value     string
	ValidFrom string `json:"valid_from"`
}

// Series is §9.19.
type Series struct {
	On      string
	ForEach *struct{ Type, Where string } `json:"for_each"`
	Every   struct {
		Unit     string
		N        Whole
		Weekdays []string
	}
	First, Count, Until, Calendar string
	Creates                       struct {
		Type              string
		Fields            map[string]string
		Charge            string
		Debtor, Due, Kind string
	}
	Amount     *struct{ Same, Split, Into string }
	LeftoverTo string `json:"leftover_to"`
	Past       string
	OnConflict string `json:"on_conflict"`
	Applies
	Refusal
}

// Derived is §9.20. WorkedOut is "live" or an object with `on`.
type Derived struct {
	Field, Value string
	WorkedOut    Raw `json:"worked_out"`
	Applies
}

// FollowOn is §9.21.
type FollowOn struct {
	After Trigger
	Each  *struct{ Type, Where string }
	Do    []struct {
		Move     *struct{ Field, To string }
		Set      map[string]string
		AddItems *Maker `json:"add_items"`
		Create   *struct {
			Type      string
			Fields    map[string]string
			MakeItems []Maker `json:"make_items"`
		}
		Entry *struct {
			Balance, Holder, Amount string
			Floor                   Raw
		}
		Charge *struct{ Receivable, Debtor, Amount, Due, Kind string }
	}
	Applies
}

// Code is §9.22.
type Code struct {
	Field      string
	MakeOn     []string `json:"make_on"`
	Length     Whole
	Alphabet   string
	ValidWhile string `json:"valid_while"`
	Check      struct{ Action, Input string }
	MaxWrong   Whole `json:"max_wrong"`
	InARow     *bool `json:"in_a_row"`
	Lock       string
	LockClock  string `json:"lock_clock"`
	Refusal
}

// Part is a part of a View: one of the three is set.
type Part struct {
	One *struct {
		Type   string
		Find   map[string]string
		Fields Raw
	}
	List *struct {
		Over, Where string
		LatestPer   *struct{ By, Order []string } `json:"latest_per"`
		Sort        []string
		Fields      Raw
		Page        *struct {
			Size  Whole
			Param string
		}
	}
	Total *struct{ Over, Where, Fn, Field string }
}

// View is §9.23.
type View struct {
	Route   string
	Roles   []string
	Params  map[string]Field
	Unknown string
	Part    *Part
	Parts   map[string]Part
	Errors  map[string]Refusal
}

// Waiting is §9.24. Give is "at_once" or {"offer": duration}.
type Waiting struct {
	Name, For, Group string
	Order            []string
	MaxLength        *Whole `json:"max_length"`
	Give             Raw
	IfRefused        string `json:"if_refused"`
	Status           Whole
	Answer           Raw
}

// Read loads a sheet from a file. The second result is the sheet as one
// canonical text, which is equal for two sheets that are equal as JSON values.
func Read(path string) (*Sheet, string, []Fault) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, "", []Fault{{Load: "sheet_file", Why: err.Error()}}
	}
	return Parse(data)
}

// Parse loads a sheet from its text.
func Parse(data []byte) (*Sheet, string, []Fault) {
	doc, err := jsonx.Parse(data)
	if err != nil {
		return nil, "", []Fault{{Load: "sheet_json", Why: err.Error()}}
	}
	if faults := checkShape(doc); faults != nil {
		return nil, "", faults
	}
	s := &Sheet{Language: "en"}
	if err := json.Unmarshal(data, s); err != nil { // a number that no field can hold
		return nil, "", []Fault{{Load: "sheet_shape", Why: err.Error()}}
	}
	if faults := s.dates(); faults != nil {
		return nil, "", faults
	}
	return s, jsonx.Canonical(doc), nil
}

// dates checks the `valid_from` of the rows of Rate tables: a date of the sheet
// itself, not a literal of a type.
func (s *Sheet) dates() []Fault {
	var faults []Fault
	for name, r := range s.Rates {
		var rows []RateRow
		if r.Rows[0] != '[' || json.Unmarshal(r.Rows, &rows) != nil {
			continue
		}
		for i, row := range rows {
			if row.ValidFrom == nil {
				continue
			}
			if _, ok := value.ParseDay(*row.ValidFrom); !ok {
				faults = append(faults, Fault{Load: "sheet_shape", At: "/rates/" + name + "/rows/" + strconv.Itoa(i) + "/valid_from", Why: "not a date"})
			}
		}
	}
	return faults
}
