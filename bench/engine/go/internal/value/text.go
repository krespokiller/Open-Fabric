package value

import (
	"strings"
	"unicode"
)

// Clean applies the steps of `clean` in the order of §3.3, whatever their order in steps.
func Clean(s string, steps []string) string {
	has := map[string]bool{}
	for _, st := range steps {
		has[st] = true
	}
	space := func(r rune) bool { return unicode.Is(unicode.White_Space, r) }
	if has["trim"] {
		s = strings.TrimFunc(s, space)
	}
	if has["upper"] {
		s = strings.Map(upper, s)
	}
	if has["lower"] {
		s = strings.Map(lower, s)
	}
	if has["no_spaces"] {
		s = strings.Map(func(r rune) rune {
			if space(r) {
				return -1
			}
			return r
		}, s)
	}
	if has["digits_only"] {
		s = strings.Map(func(r rune) rune {
			if r < '0' || r > '9' {
				return -1
			}
			return r
		}, s)
	}
	return s
}

// upper and lower are the full Unicode mappings where these are one code point.
// The simple mappings of package unicode are the same, except for the few
// letters whose full mapping (SpecialCasing.txt) is longer: those are kept.
func upper(r rune) rune {
	switch {
	case r >= 0x1F80 && r <= 0x1FAF, r == 0x1FB3, r == 0x1FC3, r == 0x1FF3:
		return r
	}
	return unicode.ToUpper(r)
}

func lower(r rune) rune {
	if r == 0x130 {
		return r
	}
	return unicode.ToLower(r)
}
