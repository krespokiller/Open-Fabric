package value

import (
	"math/big"
	"testing"

	"engine/internal/jsonx"
)

func zone(t *testing.T, name string) Zone {
	z, ok := LoadZone(name)
	if !ok {
		t.Fatal(name)
	}
	return z
}

func at(t *testing.T, s string) Time {
	v, ok := ParseTime(s)
	if !ok {
		t.Fatal(s)
	}
	return v
}

func TestRound(t *testing.T) {
	for _, c := range []struct {
		num, den int64
		mode     string
		step     int64
		want     int64
	}{
		{-5, 2, HalfUp, 1, -3}, {-5, 2, HalfEven, 1, -2}, {-5, 2, Up, 1, -3}, {-5, 2, Down, 1, -2},
		{5, 2, HalfEven, 1, 2}, {7, 2, HalfEven, 1, 4}, {25, 1, HalfUp, 10, 30}, {25, 1, HalfEven, 10, 20},
		{1, 1000, Up, 5, 5}, {-1, 1000, Up, 5, -5}, {15, 1, Down, 1, 15}, {0, 1, Up, 100, 0},
	} {
		if got := Round(big.NewRat(c.num, c.den), c.mode, c.step); got.Cmp(Whole(c.want)) != 0 {
			t.Errorf("%d/%d %s to %d: %s, not %d", c.num, c.den, c.mode, c.step, got, c.want)
		}
	}
}

func TestNumbersIn(t *testing.T) {
	for _, c := range []struct {
		k      Kind
		s      string
		strict bool
		want   string // empty: not legal
	}{
		{KInt, "5.0", false, "5"}, {KInt, "5.0", true, ""}, {KInt, "5.5", false, ""}, {KInt, "-0", false, "0"}, {KInt, "1e3", false, ""},
		{KInt, "9007199254740991", false, "9007199254740991"}, {KInt, "9007199254740992", false, ""}, {KInt, "007", true, ""}, {KInt, "", true, ""},
		{KDecimal, "0.5000000", false, "0.5"}, {KDecimal, "0.1234567", false, ""}, {KDecimal, "999999999999.999999", false, "999999999999.999999"},
		{KDecimal, "1000000000000", false, ""}, {KDecimal, "-0.0", false, "0"}, {KDecimal, "1.", true, ""}, {KDecimal, "-3.10", true, "-3.1"},
	} {
		r, ok := ParseNumber(c.k, c.s, c.strict)
		if got := ""; ok {
			got = NumberText(r)
			if got != c.want {
				t.Errorf("%q: %s, not %q", c.s, got, c.want)
			}
		} else if c.want != "" {
			t.Errorf("%q is refused", c.s)
		}
	}
}

func TestTimes(t *testing.T) {
	for in, out := range map[string]string{
		"2027-03-28T09:00:00Z":                "2027-03-28T09:00:00Z",
		"2027-03-28T09:00:00.1239+02:00":      "2027-03-28T07:00:00.123Z",
		"1970-01-01T00:00:00-00:00":           "1970-01-01T00:00:00Z",
		"2999-12-31T23:59:59.999Z":            "2999-12-31T23:59:59.999Z",
		"2999-12-31T23:59:59.999-00:01":       "",
		"1970-01-01T00:00:00+00:01":           "",
		"2027-02-29T00:00:00Z":                "",
		"2027-03-28T24:00:00Z":                "",
		"2027-03-28T23:59:60Z":                "",
		"2027-03-28t09:00:00Z":                "",
		"2027-03-28T09:00:00":                 "",
		"2027-03-28T09:00:00.Z":               "",
		"2027-03-28T09:00:00.1234567890Z":     "",
		"2027-03-28T09:00:00+24:00":           "",
		"2027-03-28T09:00:00+0200":            "",
		"２027-03-28T09:00:00Z":                "",
		" 2027-03-28T09:00:00Z":               "",
		"2027-03-28T09:00:00.123456789+05:30": "2027-03-28T03:30:00.123Z",
	} {
		v, ok := ParseTime(in)
		if got := v.String(); ok != (out != "") || ok && got != out {
			t.Errorf("%q: %v %s, not %q", in, ok, got, out)
		}
	}
}

func TestLocalTime(t *testing.T) {
	madrid := zone(t, "Europe/Madrid")
	jump, _ := ParseDay("2027-03-28") // 02:00 becomes 03:00
	back, _ := ParseDay("2027-10-31") // 03:00 becomes 02:00
	const min = 60000
	for _, c := range []struct {
		d    Day
		ms   int64
		want string
	}{
		{jump, 150 * min, "2027-03-28T01:30:00Z"}, // 02:30 does not happen: 03:30
		{jump, 180 * min, "2027-03-28T01:00:00Z"},
		{jump, 119 * min, "2027-03-28T00:59:00Z"},
		{back, 150 * min, "2027-10-31T00:30:00Z"}, // 02:30 happens twice: the first
		{back, 180 * min, "2027-10-31T02:00:00Z"},
	} {
		if got := madrid.At(c.d, c.ms).String(); got != c.want {
			t.Errorf("%s + %d min: %s, not %s", c.d, c.ms/min, got, c.want)
		}
	}
	// In São Paulo the clock used to jump at midnight: the day begins at 01:00.
	paulo := zone(t, "America/Sao_Paulo")
	d, _ := ParseDay("2017-10-15")
	if got := paulo.Start(d).String(); got != "2017-10-15T03:00:00Z" {
		t.Error("the day begins at", got)
	}
	if day := paulo.Day(paulo.Start(d)); day != d {
		t.Error("the first instant belongs to", day)
	}
	// Samoa left out a whole day.
	apia := zone(t, "Pacific/Apia")
	d, _ = ParseDay("2011-12-30")
	if got := apia.Start(d).String(); got != "2011-12-30T10:00:00Z" {
		t.Error("the day that did not happen begins at", got)
	}
}

func TestAddAndElapsed(t *testing.T) {
	z := zone(t, "Europe/Madrid")
	add := func(s, d, want string) {
		t.Helper()
		u, ok := ParseDuration(d)
		if !ok {
			t.Fatal(d)
		}
		if got := z.Add(at(t, s), u).String(); got != want {
			t.Errorf("%s + %s = %s, not %s", s, d, got, want)
		}
	}
	add("2027-03-27T01:30:00Z", "1d", "2027-03-28T01:30:00Z") // 02:30 local moves to 03:30
	add("2027-03-27T12:00:00Z", "24h", "2027-03-28T12:00:00Z")
	add("2027-03-27T12:00:00Z", "1d", "2027-03-28T11:00:00Z")
	add("2027-01-31T10:00:00Z", "1mo", "2027-02-28T10:00:00Z")
	add("2028-02-29T10:00:00Z", "1y", "2029-02-28T10:00:00Z")
	// The second 02:30 of the day stays where it is with a length of 0.
	add("2027-10-31T01:30:00Z", "0d", "2027-10-31T01:30:00Z")

	for _, c := range []struct {
		a, b, unit string
		down, up   int64
	}{
		{"2027-01-31T10:00:00Z", "2027-02-28T10:00:00Z", "month", 1, 1},
		{"2027-01-31T10:00:00Z", "2027-03-30T10:00:00Z", "month", 1, 2},
		{"2027-03-27T12:00:00Z", "2027-03-28T11:00:00Z", "day", 1, 1},
		{"2027-03-27T12:00:00Z", "2027-03-28T11:00:00Z", "hour", 23, 23},
		{"2027-03-27T12:00:00Z", "2027-03-27T12:00:00.001Z", "minute", 0, 1},
		{"2027-03-27T12:00:00Z", "2027-03-27T11:00:00Z", "hour", 0, 0},
		{"2024-02-29T12:00:00Z", "2027-02-28T12:00:00Z", "year", 3, 3},
	} {
		if n := z.Elapsed(at(t, c.a), at(t, c.b), c.unit, false); n != c.down {
			t.Errorf("%s to %s: %d %s down, not %d", c.a, c.b, n, c.unit, c.down)
		}
		if n := z.Elapsed(at(t, c.a), at(t, c.b), c.unit, true); n != c.up {
			t.Errorf("%s to %s: %d %s up, not %d", c.a, c.b, n, c.unit, c.up)
		}
	}
}

func TestClean(t *testing.T) {
	for _, c := range []struct {
		in, out string
		steps   []string
	}{
		{"\u00a0 Ab c\u2003", "AB C", []string{"upper", "trim"}},
		{"straße İ", "STRAßE İ", []string{"upper"}},
		{"ÀÉ İ", "àé İ", []string{"lower"}},
		{" 12 a٣4\t", "124", []string{"digits_only"}},
		{" a b\u3000c ", "abc", []string{"no_spaces"}},
		{"\u200bx", "\u200bx", []string{"trim"}}, // not White_Space
	} {
		if got := Clean(c.in, c.steps); got != c.out {
			t.Errorf("%q %v: %q, not %q", c.in, c.steps, got, c.out)
		}
	}
}

func TestJSON(t *testing.T) {
	for _, c := range []struct {
		k      Kind
		in     string
		legal  bool
		output string
	}{
		{KChoices, `["b","a","b"]`, true, `["a","b"]`}, {KChoices, `["c"]`, false, ""}, {KChoice, `"a"`, true, `"a"`}, {KChoice, `"A"`, false, ""},
		{KRef, `0`, false, ""}, {KRef, `7.0`, true, `7`}, {KRef, `"7"`, false, ""}, {KBool, `1`, false, ""}, {KText, `1`, false, ""},
		{KDuration, `"090min"`, false, ""}, {KDuration, `"90min"`, true, `"90min"`}, {KDuration, `"1000000000d"`, false, ""}, {KDuration, `"0d"`, true, `"0d"`},
		{KMonth, `"2027-13"`, false, ""}, {KMonth, `"2999-12"`, true, `"2999-12"`}, {KDay, `"1899-12-31"`, false, ""},
	} {
		j, err := jsonx.Parse([]byte(c.in))
		if err != nil {
			t.Fatal(err)
		}
		v, ok := FromJSON(c.k, []string{"a", "b"}, j)
		if ok != c.legal {
			t.Errorf("%s: legal is %v", c.in, ok)
		} else if ok {
			if got := string(jsonx.Append(nil, ToJSON(v))); got != c.output {
				t.Errorf("%s: %s", c.in, got)
			}
		}
	}
}
