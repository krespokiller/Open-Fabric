# E31: Let the first version ask

**Designed, not run.** An agent builds what it is told, with Haiku ([E29](../E29-idea-to-application/README.md)) and with Sonnet ([E28](../E28-larger-model/README.md)). What it is not told is lost: twenty well chosen questions bring back 61% of it ([E23](../E23-what-to-ask/README.md)). But a first version costs some cents, and a rule that arrives after it costs 3 to 4 cents and breaks almost nothing ([E25](../E25-late-rules/README.md)). So the first version can be the best question: the client uses it and says "not like that". This experiment asks if that brings out what the questions did not.

| Field | Value |
| --- | --- |
| Status | `designed`. Proposed by the assistant on 2026-12-25 |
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

None yet.

## 5. Deviations

None yet.

## 6. Limits

- **The client is a model with the whole business in its head.** A person forgets, gets bored and contradicts themselves, and also notices what no list says. The numbers will be more a ceiling than a forecast. The test that counts is a person with a business of their own.
- The four businesses have been used before.
- The screens are only what is needed to use the service. It does not measure if they are pleasant.

## 7. What changes

Nothing yet.
