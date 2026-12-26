# E31: Let the first version ask

**Reported. Showing the client a first version brings out more than asking again (68% of what was still missing, against 38% with twenty questions more), and one page about the service brings out even more, 97%. But the page is not what does it.** The same client, reading only what it had said before, brings back 96%. So what this shows is that a client who remembers its whole business has to be asked twice. The simulated client has it all in its head and a person does not. For a person who forgets, what the page says matters: it touches 33 of the 74 missing rules (45%) and is silent on the other 41.

An agent builds what it is told, with Haiku ([E29](../E29-idea-to-application/README.md)) and with Sonnet ([E28](../E28-larger-model/README.md)). What it is not told is lost: twenty well chosen questions bring back 61% of it ([E23](../E23-what-to-ask/README.md)). A rule that arrives after the first version costs 3 to 4 cents and breaks almost nothing ([E25](../E25-late-rules/README.md)). So the first version could be the best question.

| Field | Value |
| --- | --- |
| Status | `reported` on 2026-12-26. Proposed by the assistant on 2026-12-25 |
| Kind | exploratory |
| Theses | None yet |
| Research questions | RQ3 Elicitation |
| Scope | Claude Code with Haiku, Next.js, the four businesses of E23, with a simulated client |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

**Start:** services of E23 built with the answers to 20 chosen questions. What they still miss of the omitted rules is what there is to win.

| Arm | What the client gets after the first version |
| --- | --- |
| `more` | Twenty questions more, written and chosen as in E23 by somebody who knows the first answers |
| `told` | One page in plain words that says what the service does, written from its code. The client says what is not right |
| `used` | The service with simple screens, in a browser. The client does the tasks of an ordinary day and says what is not right or what is missing |

What the client says goes to a new session that changes the service, as in E25.

**Details, written on 2026-12-25 before any session of the four businesses** (`bench/gauge-lab/ask/first.mjs`, `browser.mjs`):

| Item | Value |
| --- | --- |
| Services | The 16 of `workshop-chosen` of E23: canteen, library, car workshop and campsite, 4 of each. They miss 74 of 188 omitted rules, and those 74 are the measure |
| `more` | Three authors read the brief and the first answers, another one chooses 20 of their questions, and the client answers. One list for each two services, because each two had the same first answers: 8 lists |
| `told` | One agent reads the code and writes the page, 800 words at most. It sees neither the brief nor the answers. The client reads the page and writes what has to change |
| `used` | One agent adds the screens, without changing the API. The client uses them with a browser that shows the page as text, and writes what has to change |
| Client | Haiku, a new session each time, with the whole text of its business. At most 0.50 dollars |
| What the change starts from | **The same service in the three arms, without screens.** So the arms differ only in what the client says |
| A session that leaves no file | It says nothing, and the change is made with nothing. It is not repeated |
| Screens, checked apart | The service with screens passes the same exam: tests that passed and fail with the screens |
| Sessions | 16 screens, 40 of the client, 24 authors, 8 choices, 16 pages and 48 changes |
| Commands | None of these sessions can run commands, except the client in the browser, that has only that one. The authors of E23 could |
| Trial | One service of the lockers of E06, through everything. If it shows that the browser or the screens do not work, they are corrected before the first session of `used` |

| Question | Rule, fixed now |
| --- | --- |
| **Does using it bring out what was missing?** | Yes if `used` brings back at least 40% of the rules still missing. No under 20% |
| **Is it better than asking more?** | Yes if it brings back at least 15 points more than `more` |
| **Are the screens needed for it?** | Yes if it brings back at least 10 points more than `told`. If not, the page is enough to ask, and the screens have to earn their place in another way |
| Does it do harm? | Reported: rules that worked and are lost, and complaints that go against the real business |

**What the assistant expects:** `more` 20%, `told` 40%, `used` 40%. A client who reads a list sees every rule once, and one who uses the service sees only the ones that they run into.

## 3. Controls

| Control | How |
| --- | --- |
| The client is not given the answer | It knows its business, and is not told that rules are missing, how many, nor which. In `used` it can only complain of what it has seen on the screen |
| The one who marks does not know the arm | The words of the three arms, mixed and with no name |
| The same effort | The same model, and the same limit of money for the client in the three arms |
| The exam decides | What counts in the end is the exam of the service after the change, and not only what the client said |

## 4. Results

**The trial (2026-12-25), one service of the lockers. It counts for nothing.** Everything worked, and nothing was changed after it. The screens broke none of the 46 tests that passed, and cost 0.57 dollars, more than the service itself. The client gave 273 orders to the browser in 4 minutes. Of the 7 rules missing, `more` brought back 3, `told` 7 and `used` 3.

### The four businesses (2026-12-26)

16 services, 74 rules still missing. The first three arms are the design; the last two are the control added afterwards (see Deviations). Data by service: [`data/score.csv`](data/score.csv).

| | `more` | `used` | `told` | `again` | `reread` |
| --- | --- | --- | --- | --- | --- |
| **Missing rules brought back, of 74** | **28 (38%)** | **50 (68%)** | **72 (97%)** | **18 (24%)** | **71 (96%)** |
| Canteen, of 8 | 4 | 8 | 8 | 4 | 8 |
| Library, of 18 | 6 | 9 | 17 | 0 | 16 |
| Car workshop, of 16 | 6 | 11 | 15 | 7 | 15 |
| Campsite, of 32 | 12 | 22 | 32 | 7 | 32 |
| Services whole in the end, of 16 | 0 | 2 | 14 | 3 | 11 |
| Tests that passed and are lost, of 943 | 2 | 2 | 9 | 2 | 9 |
| Cost of the change, each service | $0.039 | $0.038 | $0.053 | $0.033 | $0.035 |

By service, `used` is ahead of `more` in 14 and behind in 2 (p = 0.004, sign test), `told` is ahead of `used` in 11 and behind in none (p = 0.001), and `told` and `reread` are level in 15 of 16. The 9 tests lost by `told` and by `reread` are in the same service of the library.

| Question | Answer by the rule |
| --- | --- |
| Does using it bring out what was missing? | **Yes**: 68%, where 40% was asked |
| Is it better than asking more? | **Yes**: 30 points above `more`, where 15 were asked |
| Are the screens needed for it? | **No**: `used` is 30 points under `told` |
| Is the page what brings the rules back? (the control) | **No**: `told` is 73 points above `again` and 1 above `reread`; at least 15 above both was asked |
| Does it do harm? | Little: 2 tests of 943, or 9 in one service. 3 of the 630 things said went against the business |

**What the client said, marked by four readers who did not know the arm.** Counts in [`data/readers.csv`](data/readers.csv). Of the 74 missing rules, the client said well 74 with the page, 73 reading what it had said, 51 with the browser and 19 with nothing. The agent then built nearly all of what was said: what is lost is lost in the conversation.

**What the page says of the 74 missing rules:** something else in 18, that there is no such rule in 15, and nothing in 41. The client brought back those 41 all the same, because it knew them. A person who forgets would have nothing to react to in them.

**What it costs, for each service:** the page $0.05 and reading it $0.01; the tasks of an ordinary day in the browser $0.23, plus the screens $0.43; twenty questions more, $0.06 for each list. The screens lost none of the 943 tests.

## 5. Deviations

Written on 2026-12-25, before any change was built:

- Two of the 16 pages (canteen 1 and car workshop 2) were written inside the folder of the service, and the runner did not find them. They were taken as they were from the record of the session, as was done once in E23, before the client read them.
- **`more` asks fewer than twenty.** The authors, who had to write 20 at most, wrote 4 to 12 each, and the one that chooses took fewer than 20 in 6 of 8 lists: 20, 9, 15, 17, 17, 20, 14 and 15. The lists are used as they are. After twenty good answers, this model does not find many more questions.

**A control that was missing, added on 2026-12-26 after seeing the numbers of the three arms and before writing any conclusion.** `told` brings back 72 of the 74 missing rules, more than anything in this registry. But the client of this experiment has the whole text of its business in front of it. Perhaps it does not need the page: being asked again could be enough. Two arms more, with the same 16 services and the same words as `told`:

| Arm | What the client has in front |
| --- | --- |
| `again` | Nothing. "Think of what a team that only knows what you told them can have got wrong or left out" |
| `reread` | What they had said: the first text and the answers |

Rule, fixed before running them: **the page is what brings the rules back only if `told` is at least 15 points above both.** If not, what this experiment shows is that a client who remembers everything has to be asked twice, and it says nothing of the page. A reader who does not know the question also counts, for each missing rule, if the page says something that contradicts it, says that there is no such rule, or does not touch it. Only in the first two would a person who forgets have something to react to.

The assistant expects `again` 60% and `reread` 90%.

**How it ended.** The assistant expected 60% and 90%, and got 24% and 96%. In `again`, 10 of the 16 sessions left no file. By the rule of the design they said nothing and were not repeated, so `again` is a weak control. `reread` is the one that decides.

## 6. Limits

- **The client is a model with the whole business in its head.** A person forgets, gets bored and contradicts themselves, and also notices what no list says. The numbers will be more a ceiling than a forecast. The test that counts is a person with a business of their own.
- The four businesses have been used before.
- The screens are only what is needed to use the service. It does not measure if they are pleasant.

## 7. What changes

- **Before building, the client reads back what they said, and is asked what is missing.** It costs one cent. With this client it is worth more than twenty questions more. With a person it has to be tried.
- **The page stays in the line as a way to check, not as a proven way to ask.** It has to say aloud the limits that the service does **not** have, because in 41 of 74 rules it said nothing.
- **The screens are not needed to find what is missing.** They have to earn their place because people use them, which nothing here measures.
- **A simulated client with the whole business in its head cannot answer this question any further.** The next one needs a client who forgets, or better, a person with a business of their own.
