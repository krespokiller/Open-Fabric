package value

import (
	"fmt"
	"strconv"
	"strings"
	"time"
	_ "time/tzdata" // the zones travel inside the binary
)

// Day counts days from 1970-01-01.
type Day int64

// Time counts milliseconds from 1970-01-01T00:00:00Z.
type Time int64

// Month counts months from January of the year 0.
type Month int64

// A Unit of a Duration.
type Unit string

// Units in the letters of §3.1.
const (
	Minute Unit = "min"
	Hour   Unit = "h"
	Days   Unit = "d"
	Week   Unit = "w"
	Months Unit = "mo"
	Year   Unit = "y"
)

// A Duration keeps the unit in which it was written.
type Duration struct {
	N    int64
	Unit Unit
}

// MaxCount is the largest number of units of a duration.
const MaxCount = 999999999

const (
	minuteMS = 60 * 1000
	hourMS   = 60 * minuteMS
	dayMS    = 24 * hourMS
)

// The range of days, instants and months.
var (
	MinDay, MaxDay     = DayOf(1900, 1, 1), DayOf(2999, 12, 31)
	MinTime, MaxTime   = Time(0), Time(int64(MaxDay+1)*dayMS - 1)
	MinMonth, MaxMonth = Month(1900 * 12), Month(2999*12 + 11)
)

// Legal says whether the day exists for the norm.
func (d Day) Legal() bool { return d >= MinDay && d <= MaxDay }

// Legal says whether the instant exists for the norm.
func (t Time) Legal() bool { return t >= MinTime && t <= MaxTime }

// Legal says whether the month exists for the norm.
func (m Month) Legal() bool { return m >= MinMonth && m <= MaxMonth }

// DayOf gives a day from its date. A month outside 1 to 12 or a day outside the
// month moves on, as in package time.
func DayOf(y, m, d int) Day {
	return Day(time.Date(y, time.Month(m), d, 0, 0, 0, 0, time.UTC).Unix() / 86400)
}

// Date gives the date of a day.
func (d Day) Date() (y, m, day int) {
	yy, mm, dd := time.Unix(int64(d)*86400, 0).UTC().Date()
	return yy, int(mm), dd
}

// Weekday is 0 for Monday and 6 for Sunday.
func (d Day) Weekday() int { return int(((int64(d)+3)%7 + 7) % 7) }

// Month is the month of the day.
func (d Day) Month() Month { y, m, _ := d.Date(); return Month(y*12 + m - 1) }

// First is the first day of the month.
func (m Month) First() Day { return DayOf(int(m/12), int(m%12)+1, 1) }

func (d Day) String() string { y, m, dd := d.Date(); return fmt.Sprintf("%04d-%02d-%02d", y, m, dd) }

func (m Month) String() string { return fmt.Sprintf("%04d-%02d", m/12, m%12+1) }

func (t Time) String() string {
	s := t.Go().Format("2006-01-02T15:04:05")
	if ms := t % 1000; ms != 0 {
		s += fmt.Sprintf(".%03d", ms)
	}
	return s + "Z"
}

func (d Duration) String() string { return strconv.FormatInt(d.N, 10) + string(d.Unit) }

// Go gives the instant as package time has it.
func (t Time) Go() time.Time { return time.UnixMilli(int64(t)).UTC() }

// Nominal is the length in minutes that comparisons use (§4.3).
func (d Duration) Nominal() int64 {
	switch d.Unit {
	case Minute:
		return d.N
	case Hour:
		return d.N * 60
	case Days:
		return d.N * 1440
	case Week:
		return d.N * 7 * 1440
	case Months:
		return d.N * 30 * 1440
	}
	return d.N * 360 * 1440
}

// Clock says whether the duration is in minutes or hours, which a Day cannot take.
func (d Duration) Clock() bool { return d.Unit == Minute || d.Unit == Hour }

// Neg turns the duration round.
func (d Duration) Neg() Duration { return Duration{-d.N, d.Unit} }

func fixed(s string, from, n int) int {
	v := 0
	for _, c := range []byte(s[from : from+n]) {
		if c < '0' || c > '9' {
			return -1 << 20
		}
		v = v*10 + int(c-'0')
	}
	return v
}

// ParseDay reads YYYY-MM-DD.
func ParseDay(s string) (Day, bool) {
	if len(s) != 10 || s[4] != '-' || s[7] != '-' {
		return 0, false
	}
	d := DayOf(fixed(s, 0, 4), fixed(s, 5, 2), fixed(s, 8, 2))
	return d, d.Legal() && d.String() == s
}

// ParseMonth reads YYYY-MM.
func ParseMonth(s string) (Month, bool) {
	if len(s) != 7 {
		return 0, false
	}
	d, ok := ParseDay(s + "-01")
	return d.Month(), ok
}

// ParseDuration reads a whole number and a unit.
func ParseDuration(s string) (Duration, bool) {
	i := 0
	for i < len(s) && s[i] >= '0' && s[i] <= '9' {
		i++
	}
	if i == 0 || i > 9 || i > 1 && s[0] == '0' {
		return Duration{}, false
	}
	n, _ := strconv.ParseInt(s[:i], 10, 64)
	switch u := Unit(s[i:]); u {
	case Minute, Hour, Days, Week, Months, Year:
		return Duration{n, u}, true
	}
	return Duration{}, false
}

// ParseTime reads an instant with its offset (§4.1).
func ParseTime(s string) (Time, bool) {
	if len(s) < 20 || s[10] != 'T' || s[13] != ':' || s[16] != ':' {
		return 0, false
	}
	day, ok := ParseDay(s[:10])
	h, m, sec := fixed(s, 11, 2), fixed(s, 14, 2), fixed(s, 17, 2)
	if !ok || h < 0 || h > 23 || m < 0 || m > 59 || sec < 0 || sec > 59 {
		return 0, false
	}
	ms, rest := 0, s[19:]
	if rest[0] == '.' {
		n := 1
		for n < len(rest) && rest[n] >= '0' && rest[n] <= '9' {
			n++
		}
		if n == 1 || n > 10 {
			return 0, false
		}
		ms = fixed((rest[1:n] + "00")[:3], 0, 3)
		rest = rest[n:]
	}
	offset := 0
	if rest != "Z" {
		if len(rest) != 6 || rest[0] != '+' && rest[0] != '-' || rest[3] != ':' {
			return 0, false
		}
		oh, om := fixed(rest, 1, 2), fixed(rest, 4, 2)
		if oh < 0 || oh > 23 || om < 0 || om > 59 {
			return 0, false
		}
		if offset = oh*60 + om; rest[0] == '-' {
			offset = -offset
		}
	}
	t := Time(int64(day)*dayMS + int64((h*60+m-offset)*60+sec)*1000 + int64(ms))
	return t, t.Legal()
}

// AddMonths moves the date, keeping the number of the day or taking the last
// day of the month if there is no such day.
func (d Day) AddMonths(n int64) Day {
	_, _, day := d.Date()
	m := d.Month() + Month(n)
	if m < 0 || m > 9999*12 {
		return MaxDay + 1
	}
	first := m.First()
	if last := int((m + 1).First() - first); day > last {
		day = last
	}
	return first + Day(day-1)
}

// Add moves a day by a duration in days or longer. The result can be out of
// range: ask Legal.
func (d Day) Add(u Duration) Day {
	switch u.Unit {
	case Days:
		return d + Day(u.N)
	case Week:
		return d + Day(7*u.N)
	case Months:
		return d.AddMonths(u.N)
	}
	return d.AddMonths(12 * u.N)
}

// A Zone turns instants into local days and back (§4.2).
type Zone struct{ loc *time.Location }

// LoadZone finds a zone of the IANA database.
func LoadZone(name string) (Zone, bool) {
	if name == "" || name == "Local" || strings.HasPrefix(name, "/") {
		return Zone{}, false
	}
	loc, err := time.LoadLocation(name)
	return Zone{loc}, err == nil
}

func (z Zone) offset(sec int64) int64 {
	_, off := time.Unix(sec, 0).In(z.loc).Zone()
	return int64(off)
}

// Local gives the local day of an instant and the milliseconds of its clock face.
func (z Zone) Local(t Time) (Day, int64) {
	ms := int64(t) + z.offset(floorDiv(int64(t), 1000))*1000
	d := floorDiv(ms, dayMS)
	return Day(d), ms - d*dayMS
}

// Day gives the local day of an instant.
func (z Zone) Day(t Time) Day { d, _ := z.Local(t); return d }

func floorDiv(a, b int64) int64 {
	q := a / b
	if a%b < 0 {
		q--
	}
	return q
}

// At gives the instant of a local day and clock face: the first one if it
// happens twice, moved forward by the length of the jump if it does not happen.
func (z Zone) At(d Day, ms int64) Time {
	local := int64(d)*dayMS + ms
	sec := floorDiv(local, 1000)
	// Every offset in force within a day and a bit around is a candidate.
	from, to := sec-26*3600, sec+26*3600
	best, found := int64(0), false
	before := z.offset(from)
	for at := from; ; {
		off := z.offset(at)
		if u := sec - off; z.offset(u) == off && (!found || u < best) {
			best, found = u, true
		}
		_, end := time.Unix(at, 0).In(z.loc).ZoneBounds()
		if end.IsZero() || end.Unix() > to {
			break
		}
		at = end.Unix()
		// The clock jumps at `at`: local times between the old and the new face do not happen.
		if next := z.offset(at); !found && sec >= at+before && sec < at+next {
			best, found = sec-before, true
			break
		}
		before = z.offset(at)
	}
	return Time((best-sec)*1000 + local)
}

// Start is the first instant of a day.
func (z Zone) Start(d Day) Time { return z.At(d, 0) }

// Add moves an instant by a duration (§4.3). The result can be out of range.
func (z Zone) Add(t Time, u Duration) Time {
	switch {
	case u.N == 0:
		return t
	case u.Unit == Minute:
		return t + Time(u.N*minuteMS)
	case u.Unit == Hour:
		return t + Time(u.N*hourMS)
	}
	d, ms := z.Local(t)
	d = d.Add(u)
	if d < MinDay-400 {
		return MinTime - 1
	}
	if d > MaxDay+400 {
		return MaxTime + 1
	}
	return z.At(d, ms)
}

// Elapsed gives the whole units from a to b, two Times or two Days (§5.4).
func (z Zone) Elapsed(a, b Value, unit string, up bool) int64 {
	if Compare(b, a, nil) <= 0 {
		return 0
	}
	var n int64 // an estimate, set right below
	u := map[string]Unit{"minute": Minute, "hour": Hour, "day": Days, "week": Week, "month": Months, "year": Year}[unit]
	add := func(n int64) Value {
		if t, ok := a.(Time); ok {
			return z.Add(t, Duration{n, u})
		}
		return a.(Day).Add(Duration{n, u})
	}
	if u == Minute || u == Hour {
		n = int64(b.(Time)-a.(Time)) / map[Unit]int64{Minute: minuteMS, Hour: hourMS}[u]
	} else {
		da, isDay := a.(Day)
		db, _ := b.(Day)
		if !isDay {
			da, db = z.Day(a.(Time)), z.Day(b.(Time))
		}
		switch u {
		case Days:
			n = int64(db - da)
		case Week:
			n = int64(db-da) / 7
		case Months:
			n = int64(db.Month() - da.Month())
		default:
			n = int64(db.Month()-da.Month()) / 12
		}
		for n > 0 && Compare(add(n), b, nil) > 0 {
			n--
		}
	}
	if up && Compare(add(n), b, nil) != 0 {
		n++
	}
	return n
}
