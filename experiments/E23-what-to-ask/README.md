# E23: What to ask

**Not run yet.** It looks for a way of asking the client that finds the rules a builder would not guess. In [E06](../E06-piece-questions/README.md) every rule that was asked got built, 58 of 58, and Haiku's questions reached only 24 of 92 of the ones it never guesses, 26%. The rest were lost, 68 of 68.

| Field | Value |
| --- | --- |
| Status | `designed`. The assistant proposed all of it on 2026-12-24, before writing any list |
| Kind | exploratory, in two stages: choose a way of asking, then try it on businesses that nobody has used |
| Dates | not run |
| Theses | T17, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku, Next.js |
| Tag and hash | None |
| Data | None yet |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

### Stage 1: choose, on the three briefs of E06

The clinic, the lockers and the building have already given their result, so here they are development material. **Nothing from this stage counts as evidence that asking works.**

| Item | Value |
| --- | --- |
| Arm `ask` | The one of E06: read the brief and write 20 questions. The same lists, made on 2026-12-23. It is the control |
| Arm `grid` | The author fills a table before asking: each call of the brief against ten fixed headings (who, how much, when, twice, two at once, state, what else changes, exceptions, figures, what is shown). For each one it writes what a builder would do without asking, and then chooses |
| Arm `code` | The author reads a service that was already built from the brief alone, and tells the client what the code decided on its own: "a customer can cancel one minute before and gets all the money back. Is that right?". The services are the four of the arm `workshop` of E06 |
| Authors | Six Haiku per arm and brief, in two groups of three. Up to 20 questions each, taken in turns |
| Client | Two agents per brief that mark the lists alone, mixed and without the name of the arm, with the rule of E06: `full` when an honest client who is asked exactly this has to state the rule. For "the service does X, is that right?", `full` when the rule says something else about that same case, so that the client has to correct it, or when it confirms it |
| Primary measure | **Rules never guessed** that are recovered in the first 20 questions of each group, out of 46: 23 rules by 2 groups. A rule is never guessed when none of the four services of `workshop` in E06 meets it. Both clients must agree |
| Other measures | The same with 40 questions and with all of them (at most 60), which says whether the limit is the choice or the author. The rules that are guessed. Dollars |

**The headings were written by the assistant from general knowledge of this kind of service.** The assistant has read neither the omitted rules nor the answers, only counts.

**What would choose a way.** `grid` or `code` goes on to stage 2 if it recovers at least 7 more of the 46 than `ask` (15 points) with 20 questions. If both do, the one with more; with the same number, the cheaper. If none does, but one has them within its 60 questions, the next step is how to choose among them. If not even with 60, asking has a low ceiling with this model, and it is said.

**What the assistant expects.** `ask` 12 of 46, as in E06; `grid` 16; `code` 20, because it is easier to see a decision that is already taken than one that is missing.

### Stage 2: try it, on new businesses

Not designed in detail. New briefs from authors who know nothing of this, a new draw of 12 rules each, services built with the answers of `ask`, with those of the chosen way and with none, and the criterion written before.

## 3. Controls and the exploratory run

| Control | How |
| --- | --- |
| The client marks the same whatever the arm | The lists of `ask` were already marked in E06. The new marks of their first 20 questions have to agree with those: if they differ in more than 5 of 72 cells, the marks are not used until it is known why |
| The two clients agree | Counted, and both numbers are given where they differ |
| The authors see only what they should | The sandbox hides the repository, and `code` gets the code of the service with no result and no test |

## 4. Results

Not run yet.

## 5. Deviations

- One author of `code` (lockers, 4) wrote its list inside the folder of the service, and the runner did not find it. The list was taken as it was from the record of its session, before any list was marked.
- The six authors of `code` read four services, so services 1 and 2 are read twice.

## 6. Limits

- The three briefs have been used, and the idea of `code` comes from their result.
- `code` needs a service built first, about 0.12 dollars and 7 minutes. Its price has to include it.
- "Never guessed" rests on four services per brief.
- A client that is an agent reads 20 lines with patience. A person may say yes to everything, above all to "is that right?". That is a danger of `code` that no agent will show.

## 7. What changes

Nothing yet.
