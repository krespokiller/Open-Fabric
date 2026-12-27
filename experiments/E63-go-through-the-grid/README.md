# E63: go through the grid

**Not taken: two of its five lines are met and three are not. The mean goes from 77.7% to 83.7%, but nearly all of it is one server, salon-1, from 67% to 93%. The other three stay where they were. When a rule is put plainly before the client they do not let it pass. Most of what stays wrong still does not reach them.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, one server of each of four businesses, a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In [E61](../E61-tell-it-in-stories/README.md) the client corrected everything that was put plainly before them: of 33 lost rules, none was shown plainly and let pass. 25 were not in the stories, or what was wrong could not be seen. A story goes where a reasonable person goes, and what is missing is nearly always something that should not be possible and that nothing stops.

Industry has a sheet for this. Nobody waits for the failures of a part to come to mind: every part is a row, the ways of failing are always the same columns, and every square is filled in (FMEA, and HAZOP with its fixed words: more, less, before, after, other than). So: if a session goes through every action of the application by the same columns, trying each one, and the client marks what comes out, do the rules that are left come out?

## 2. Design

The four servers of E61, from the same start (as E59 left them), so its two arms serve to compare: a second look in the usual form, and stories. One new arm:

1. **The grid** ([request](../../bench/line/requests/grid.md)). The rows come from the code; the columns are eight and fixed. The session tries each square and takes to the client only what nobody settled, in bare lines of 20 words at most. Between 60 and 120 lines.
2. **The client marks** the lines that are wrong, 15 words for each.
3. **The correction.** With the door, if [E62](../E62-the-door/README.md) takes it, and in the usual form if not. This is decided by the rule of E62 and not by hand.
4. The exams.

**Changed on 2026-12-27, before any correction and any exam.** The four grids were made in one session that also wrote the page for the client. The grids came out with 20 to 36 rows, and the pages with 3 to 18 lines where 60 to 120 were asked for: whoever had made the grid decided that hardly anything was worth asking. It is now two jobs and two sessions: one makes [the grid](../../bench/line/requests/grid.md), and another, who did not make it, takes [the lines](../../bench/line/requests/grid-show.md) from it, with the order to leave in what it doubts. All four are made again. Besides, the client who marks many lines wrote some that were too long, and the whole answer was thrown away: now only those are asked for again. The rule does not change. The first four cost 0.36 dollars and count in its cost.

## 3. Controls

| Risk | What is done |
| --- | --- |
| The columns were thought out from the failures of these servers | From their kind. They are also the ones that the trade has always used. It has to be repeated on businesses that nobody has looked at |
| It wins by the door and not by the grid | E61 had no door, and one of its servers fell for that. Besides the mean, the servers are compared one by one, and the reader of E61 looks again for the same lost rules, one by one: they are the same whatever corrects |
| The client gets tired | A model does not. The lines shown and the words answered are counted |

## 4. Rule, fixed now

**The grid takes the place of the second look, and goes to the whole line on new businesses,** if:

1. the mean gains at least 6 points over the start (77.7%);
2. at least 3 of the 4 servers rise by 3 points or more;
3. it loses at most 3 of the tests that passed in each server;
4. of the 25 rules that in E61 were not shown or could not be seen, the reader finds at least 13 shown plainly now;
5. the client writes 700 words at most, and it costs 1.5 dollars at most.

**What the assistant expects:** 84%, 15 of the 25 and 400 words. The assistant has been wrong in the last four forecasts, all four by expecting too much.

## 5. Limits known before

- Reading 100 lines takes a person some ten minutes. A model does not get bored at line 60.
- One server of each business, and used before.

## 6. Results (2026-12-27)

With the grid made in two sessions, and corrected with `correct.md`, because the door had not been taken when it ran. Rules and hazards together: [`data/marks.csv`](data/marks.csv).

| Server | Start | With the grid | Lost | Won | Lines shown | Words of the client |
| --- | --- | --- | --- | --- | --- | --- |
| salon-1 | 67.4% | 92.6% | 1 | 25 | 112 | 768 |
| payouts-1 | 85.4% | 84.1% | 1 | 0 | 65 | 302 |
| lending-1 | 85.7% | 84.5% | 1 | 0 | 84 | 248 |
| marketplace-1 | 72.3% | 73.5% | 1 | 2 | 74 | 256 |
| **Mean** | **77.7%** | **83.7%** | | | | |

| Asked for | Result | Met |
| --- | --- | --- |
| 6 points over the start | 6.01, without rounding | yes, by a hundredth |
| 3 of 4 servers rise by 3 points or more | 1 | **no** |
| At most 3 lost in each | 1 in each | yes |
| 13 of the 25 rules shown plainly | 12 at most: of the 33 that were looked for, 12 are now fixed and none was shown plainly and left wrong | **no** |
| 700 words at most, and 1.5 dollars | 768 in salon-1. 1.60 dollars, the first four grids included | **no** |

The assistant expected 84%, 15 rules and 400 words.

**Where the 33 rules stop now.** Two readers (sessions of another model) looked for the same ones as in E61:

| Where | E61 | E63 |
| --- | --- | --- |
| Never tried, so not in the grid | 15, together with the next | 8 |
| In the grid, and left out of the lines | | 2 |
| In a line where the point cannot be seen | 10 | 11 |
| Shown plainly, and the client let it pass | 0 | 0 |
| Said by the client, and not built | 2 | 0 |
| Fixed | 6 | 12 |

- **The client is not what fails.** In 335 lines they let pass three that go against what they know, one of them doubtful.
- **A line keeps the case that goes well.** The grid tries several variants of a thing, and the line says the expected one. The variant that is wrong is gone, and what is read looks right.
- **The grid goes by what is done, and not by what is seen.** What a list shows, hides or in what order it comes is hardly tried.
- **Some squares seem to say something else than what the application does.** It is the impression of a reader from the code, and it was not run.
- **marketplace-1 has little left to win here.** 13 of its 22 failing tests ask for the contrary of what this same client had answered before. The mark is left as it is.

**What it leaves for the line.** It is not taken as it was tried. The two repairs are in its two requests, for the next trial, which has to be on businesses that no one has looked at: these four are too well known by now.

**Incidents.** The first four grids, in one session each, are told above. The marks of salon-1 were thrown away twice by the check that looks for a model out of its part, because an owner who marks lines says "the client is". It no longer looks at what already has the form of a mark, and the client was asked again.
