# E61: tell the client in stories how their software lives a week

**No. The stories leave the mean at 77.0%, from 77.7%, and a second look in the usual form takes it to 62.5%, because one server falls. But it says where to look: of 33 lost rules, the client let none pass that was shown to them plainly. 15 were never in the stories and in 10 the wrong point could not be seen.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, one server of each of four businesses, a simulated client |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

After the talk, a list shown to the client, a correction and the machine of the calls, the eight servers of [E59](../E59-calls-other-businesses/README.md) still fail tests. Where does each lost rule stop? Two readers (sessions of another model) went through the 122 that were failing, with everything in front of them ([`data/where-rules-stop.csv`](data/where-rules-stop.csv), without the content of any rule):

| Where it stopped | Tests |
| --- | --- |
| Not in what the client knows | 0 |
| Never shown to them | 28 |
| Shown, but not in the point that is wrong, or so that it could not be seen | 22 |
| Shown plainly, and let pass | 5 |
| The client asked for something that the exam does not accept | 28 |
| Said, and not built | 7 |
| Falls because of another | 32 |

Building is not where it is lost: 7. The client knew all of them. 55 are lost in how it is shown to them. By kind, what happens when something fails or is repeated (10), what is told or kept (10), the form of a datum (8), what a change carries with it (7), who may (6), limits (6), calculations (5). Both readers, apart, suggested telling cases where two behaviours meet, and showing the client what their correction changed besides.

So: does a client who is told stories correct more than one who is shown how it works a second time?

## 2. Design

One server of each business, the first (salon-1, payouts-1, lending-1, marketplace-1), as E59 left it. Two arms, a pair for each server:

| Arm | What the client sees |
| --- | --- |
| `again` | The parts of the usual station ([request](../../bench/line/requests/show.md)), which already tells it to leave out what they have seen |
| `stories` | Stories of a week, with people, hours and amounts ([request](../../bench/line/requests/stories.md)) |

The rest is the same: the client marks the numbered lines that are wrong, 15 words for each ([`show.mjs --marks`](../../bench/line/show.mjs)); a session puts it right ([request](../../bench/line/requests/correct.md)); the machine of the calls looks and, if something broke, another session gives it back. All the sessions sum up early. The exams judge at the end.

## 3. Controls

| Risk | What is done |
| --- | --- |
| Any second look brings something | It is what `again` measures |
| The stories were thought out from these same failures | They were, by their kind and not by their content. That is why this does not take the station by itself: it has to be repeated on businesses that nobody has looked at |
| More text shown, more corrected | The words shown and the words answered are counted |
| The correction breaks | Lost and won are counted apart |

## 4. Rule, fixed now

Rules and hazards together, each server with its share, without any help in the exam. **It goes on to the whole line on new businesses** if:

1. `stories` gains at least 6 points in the mean over where E59 left them;
2. it is at least 3 points above `again`, and better in 3 of the 4 pairs;
3. it loses at most 3 of the tests that passed in each server;
4. both arms together cost 3 dollars at most.

If `again` meets the first and the third and `stories` is not above it, a second look is taken in the usual form.

**What the assistant expects:** from 78% to 85% with stories and to 81% with the second look. The third line is the one in danger, because what the client asks for has already gone against the exam in 28 tests.

## 5. Limits known before

- Four pairs. Only a large difference is seen.
- The readers classified by reading, and some of their classes are close to each other.
- The client is simulated and reads all the stories. A person may not.

## 6. Results (2026-12-27)

Eight looks and corrections, 1.26 dollars and some 0.12 for the client. Rules and hazards together: [`data/marks.csv`](data/marks.csv).

| Server | Start | `again` | `stories` | Lost and won with `stories` | Words shown, `again` and `stories` | Words answered |
| --- | --- | --- | --- | --- | --- | --- |
| salon-1 | 67.4% | 5.3% | 70.5% | 0, 3 | 1,221 and 796 | 467 and 230 |
| payouts-1 | 85.4% | 85.4% | 85.4% | 0, 0 | 1,055 and 740 | 160 and 227 |
| lending-1 | 85.7% | 83.3% | 83.3% | 2, 0 | 1,342 and 711 | 153 and 77 |
| marketplace-1 | 72.3% | 75.9% | 68.7% | 5, 2 | 1,206 and 1,034 | 309 and 143 |
| **Mean** | **77.7%** | **62.5%** | **77.0%** | | | |

| Asked for | Result | Met |
| --- | --- | --- |
| 6 points over the start | -0.7 | no |
| 3 points above `again`, better in 3 of 4 | 14.5 above, better in 1, two tied | no |
| At most 3 lost in each | 5 in marketplace-1 | no |
| 3 dollars at most | 1.4 | yes |

The assistant expected 85% and 81%. Both wrong. The 14.5 points come from one server that fell with `again`.

**Where they stopped this time.** The two readers took the 33 tests of these four servers that had been lost in how things are shown, and looked for each of them in the stories:

| | Tests |
| --- | --- |
| The situation is never played in the stories | 15 |
| It is touched, and what is wrong cannot be seen in what it says | 10 |
| It is shown plainly and the client lets it pass | **0** |
| The client corrected it and it was not built well | 2 |
| Put right | 6 |

A story follows what a reasonable person does. So it never tries what should have been refused, and what nobody stops does not appear. The client is not tired nor careless: everything that is put plainly before them, they correct. What is missing is to go through all the situations, and that is not to be left to the inspiration of whoever writes.

**The two that broke.** In salon-1 with `again`, a datum that was optional became required in a step that nearly every test uses; the client had said it when answering a sentence of ours that said it could be left out. It is the third fall of this kind, and [E62](../E62-the-door/README.md) tries a piece for it. In marketplace-1 the one who corrected stretched one correction into a refusal that nobody had asked for, and lost 5 tests.

**The machine** ran on the first server of each pair as it was after E59, where some calls were already refused, and that is why it had fewer calls to compare.

**An incident.** The disk filled, two cases waited and the machine that runs all this was started again. The three that were missing ran afterwards in memory, with the same script.
