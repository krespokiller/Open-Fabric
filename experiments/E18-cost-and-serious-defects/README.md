# E18: Cheaper, and with fewer serious defects?

**Proposed.** [E16](../E16-agent-pilot/README.md) and [E17](../E17-brief-pilot/README.md) gave two signals with few runs: a verified piece halves the cost of a service, and the services written from scratch have serious defects that the piece does not. This record outlines the experiment that could confirm or refute both. Everything here is a proposal of the assistant. Nothing has run and the owner has confirmed nothing.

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
| Assembling leaves fewer serious defects | Services with at least one serious defect (money, stock, privacy, or the service down) | `line` has fewer, exact two-sided test at 5% |

Correct runs are reported too. They are not a claim: E17 gives no reason to expect a difference.

### What E16 and E17 cannot say, and this one must

1. **Several briefs.** Both used a checkout. Three briefs at least, written by somebody who has not read the piece: one where the piece fits almost whole, one where about half of it must change, one that the piece does not cover. In the last one the line should lose, and by how much is a result.
2. **A catalog with noise.** Ten pieces or more, so that choosing is part of the work.
3. **A judge that nobody tuned for.** The piece 1.0.2 was corrected with the two suites of E17. A new suite, from a new author, for each brief. The tests that may be intermittent run 20 times.
4. **Who decides what is serious,** and that this person does not know the arm. In E17 it was an agent with random labels.

### Size

With serious defects in 30% of the services of `workshop` and 2% of `line`, 30 runs per arm give 81% power (exact Fisher test). With 20% against 2%, 50 per arm give 78%. Cost needs far fewer runs. Proposed: 3 briefs, 2 arms, 15 runs per cell, **90 runs, about US$3 and six hours of machine**.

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
