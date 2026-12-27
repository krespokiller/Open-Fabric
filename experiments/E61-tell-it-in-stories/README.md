# E61: tell the client in stories how their software lives a week

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
