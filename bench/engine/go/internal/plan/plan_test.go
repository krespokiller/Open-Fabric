package plan

import (
	"os"
	"path/filepath"
	"testing"

	"engine/internal/sheet"
)

func TestExamplesLoad(t *testing.T) {
	files, _ := filepath.Glob("../../../norm11/examples/*.sheet.json")
	if len(files) == 0 {
		t.Skip("the examples of the norm are not here")
	}
	for _, f := range files {
		data, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		s, _, faults := sheet.Parse(data)
		if faults == nil {
			_, faults = Build(s, nil)
		}
		for _, x := range faults {
			t.Errorf("%s: %+v", filepath.Base(f), x)
		}
	}
}
