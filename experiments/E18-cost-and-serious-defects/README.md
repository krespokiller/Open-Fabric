# E18: Cheaper, and with how many serious defects?

**Proposed.** [E16](../E16-agent-pilot/README.md) and [E17](../E17-brief-pilot/README.md) gave one clear signal and one open question. The signal: with a piece that fits, the service costs between 37 and 59% of one written from scratch. The question: from scratch, 4 of 10 services had a serious defect, each its own; with the piece, 9 of 15 had the same one until the piece was corrected (14 of 20 with E16). This record outlines the experiment that could settle both. Everything here is a proposal of the assistant. Nothing has run and the owner has confirmed nothing.

| Field | Value |
| --- | --- |
| Status | `proposed` |
| Kind | confirmatory |
| Theses | T16 (cost). The one about serious defects is new and has no number until the owner accepts it |
| Scope | To decide: at least 3 briefs, Claude Code with Haiku and, if it can be had, Codex |

## 1. Verdict per thesis

None. It has not run.

## 2. Design

### The two claims

| Claim | Comparison | Proposed criterion |
| --- | --- | --- |
| Assembling costs less | Dollars per run of `line` over `workshop` | The upper limit of the 95% interval of the ratio is under 0.80, **and** the ratio is under 1 in each brief |
| A reviewed piece leaves fewer serious defects | Services with at least one serious defect (money, stock, privacy, or the service down) | `line` has fewer, exact two-sided test at 5%. **If it has more, the verdict is against the line.** E17 shows that this can happen |

Correct runs are reported too. They are not a claim: E17 gives no reason to expect a difference.

### What E16 and E17 cannot say, and this one must

1. **Pieces reviewed before the first run,** with a written procedure of admission and its cost in dollars and hours: two hazard suites of different authors, repeated passes, a reader who looks for serious defects, and the failure of every external service. After that the piece does not change.
2. **Several briefs.** Both used a checkout. Three briefs at least, written by somebody who has not read the piece: one where the piece fits almost whole, one where about half of it must change, one that the piece does not cover. In the last one the line should lose, and by how much is a result.
3. **A catalog with noise.** Ten pieces or more, so that choosing is part of the work.
4. **A judge that nobody tuned for.** The piece was corrected with the two suites of E17. A new suite, from a new author, for each brief. The tests that may be intermittent run 20 times.
5. **Who decides what is serious,** and that this person does not know the arm. In E17 it was an agent with random labels.

### Size

The runs of one piece share its defects, so they are not independent: ten services with one bad piece are one mistake and not ten. That is why the pieces must be several. With independent services, serious defects in 30% of `workshop` and 2% of `line` need 30 runs per arm for 81% power (exact Fisher test); 20% against 2%, 50 per arm for 78%. Cost needs far fewer runs. Proposed as a start: 3 briefs, each one with its own piece, 2 arms, 15 runs per cell, **90 runs, about US$3 and six hours of machine**.

### The arm that is missing

`workshop-gauge` (T15): from scratch, but the agent can run an independent suite of hazards while it works. It is the strongest rival of the catalog. The judge must then be another suite. If it ends with as few serious defects as `line`, the catalog is worth its saving in cost and nothing more. It adds 45 runs.

## 3. Controls

To write.

## 4. Results

None.

## 5. What it means

Nothing yet.

## 6. Limits

To write.

## 7. What changes

Waits for the owner: the criteria, the briefs and the budget.
