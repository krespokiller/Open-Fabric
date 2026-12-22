# E16: Line against workshop with a coding agent

**Exploratory.** The first run of the project with a real coding agent, and the first one that compares assembling against writing from scratch. Claude Code with Haiku builds the same service twice: once from the starting project (`workshop`) and once with a local catalog that holds a verified piece (`line`). No thesis gets a verdict here, and no run is ever added to confirmatory data.

| Field | Value |
| --- | --- |
| Status | `designed` |
| Kind | exploratory |
| Dates | Designed 2026-12-22, before any run |
| Theses | None. It informs [E05](../E05-line-vs-workshop/README.md) (T14, T16) |
| Scope | Next.js; Claude Code with Haiku; the checkout task plus its extension |
| Tag and hash | No tag. The hash of each iteration is in section 4 |

## 1. Verdict per thesis

None. An exploratory run gives no verdict.

## 2. Design, written before the data

### Who decided what

- **The owner, 2026-12-22** (translated from Spanish): "what if we focus on my users using Claude Code and Codex, and move forward with that in mind?"; that the model should be "an adapter of a hexagonal architecture" so both local models and agents stay possible; "with a db and everything local, like Engram"; and "test it with Haiku, over and over; if it really does not work tell me too, but the idea is that it works". Later the same day: "this is research and a lot of analysis".
- **The assistant** chose everything below: the extension of the task, the arms, the numbers and the readings.
- **Effect on other records.** E15 and E12 wait. They are not discarded: the local model is still one of the solvers.

### The question

A user of the product brings a strong agent. Three outcomes matter: is the result correct, what did it cost, and did the agent say "done" over a defect.

### The task

`task.md` plus [`extension.md`](../../bench/task/extension.md): order cancellation, partial refunds and purchase limits. **No piece carries those rules.** Without them the line would win by construction, because its piece is the reference of the base task. With them, both arms must write new code, and `line` must change code it did not write.

### The arms

| Arm | What the agent has |
| --- | --- |
| `workshop` | The starting project, the task, a PostgreSQL database, a mock payment provider, and a shell |
| `line` | The same, plus one paragraph of prompt and the command `pieces`: a catalog in a local SQLite file with one piece, `checkout` |

The agent works in a sandbox where this repository does not exist, without web tools and without the customizations of whoever runs it. It works with other secrets than the judge.

### The judge

`hidden` (23) and `hidden2` (26) for the base rules, and `hidden3` (25) for the extension. `hidden3` was written on 2026-12-22 by another agent that read only the two task texts and the test helpers. The assistant has not read any of the three. A correct run passes all 74.

### What is measured

| Measure | Role |
| --- | --- |
| Correct run | First |
| Dollars per run, and per correct run | First. Tokens mix cached and new input, so money is the honest unit |
| Silent defects: the app starts, the agent says it finished, the judge fails it | First |
| Share of base rules and of extension rules passed | Says where the difference comes from |
| Output tokens, turns, minutes | Description |

### Phases

1. **Shakedown.** One run per arm. It checks the instrument: sandbox, usage counts, judge. Its results are shown and never counted.
2. **Pilot.** Five runs per arm on a fixed hash.
3. **Iterations,** if the pilot shows something to fix. Rules below.

### How the pilot is read, fixed before it runs

| Case | Condition | What it leads to |
| --- | --- | --- |
| Too easy | `workshop` is correct in 4 or 5 of 5 | Correctness cannot separate the arms with this task. The comparison is about cost |
| Too hard | Both arms are correct in 0 of 5 | Read the shares of rules, and find out from the transcripts what fails |
| Signal for the line | `line` has at least 3 more correct runs, or costs at most 70% per run with no fewer correct runs | Design the confirmatory run |
| Signal against | `line` has fewer correct runs, or costs more with no more correct runs | Say so. Look for the cause in the transcripts |
| Neither | Anything else | More runs or another task, with the reason written |

### Rules for iterating

The owner wants this to work. That is the reason for these rules.

1. Every iteration is reported, with its hash, also the bad ones.
2. The judge, the task and `workshop` do not change to help `line`. A fault of the instrument is fixed for both arms, and both run again.
3. A change to `line` must make sense for a piece whose author never saw the extension. The card may describe the piece. It may not hint at the rules of the extension.
4. What was tuned on this extension is not evidence for it. A confirmatory run needs rules nobody tuned for.

### Expectation of the assistant, before any run

`workshop`: 1 to 3 correct of 5. `line`: 2 to 4 of 5, at 50 to 80% of the cost. The base rules pass almost whole in both. The defects sit in the purchase limit under concurrent requests and in the new-customer rule after a refund.

## 3. Controls

All of them ran on 2026-12-22, without a model, in the native runtime.

| Control | Result |
| --- | --- |
| Reference of the extended task | 86 of 86, twice (4 smoke, 8 public, 74 hidden). It was written without reading `hidden3`, and `hidden3` without seeing it |
| Reference of the base task | 61 of 61 in Next.js and in Django, so the change of the harness did not move the old instrument |
| **The piece, installed and not touched** | 61 of 86: every base test and **0 of the 25** tests of the extension. Installing the piece is not enough to be correct |
| The piece carries nothing of the extension | A unit test looks for the words of the extension in its card and its code |
| The prompts differ in one paragraph | Unit test |
| Sandbox | Unit test: the repository looks empty from inside, and nothing the agent leaves running survives |
| Catalog | Unit test with SQLite and with Engram 3.8.0: the piece is installed byte for byte |

**A bias removed before any run.** The first draft of the card of the piece warned about locks per customer and about other uses of the status `paid`. Those are the traps of the extension, and the author of the card had just written the extension. The warnings were deleted. The card describes only what the piece does.

## 4. Results

Not run yet.
