# E77: asked once for each thing, and built

**Not taken by its rule. Over ten businesses the mean rises 5.2 points, from 83.7% to 88.8%, but in the four that had no part in choosing the questions it rises 0.9, and 3 were asked for.** Reported on 2026-12-29. [E78](../E78-five-that-did-not-choose/README.md) tries it in five more that did not choose.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens. Ten businesses that have been used before. The client is played by a model |
| Proposed by | The assistant, on 2026-12-29. The owner has not confirmed it |

## 1. Question

On paper, asking four things once for each list, thing and step brings into the order 64% of what was missing ([E76](../E76-the-same-four-for-each-thing/README.md)). Does the server win what the order wins?

## 2. What is compared

From the same talk and the same sheet, one server in each arm.

| Arm | What it is |
| --- | --- |
| `law` | The order of the sheet with the law of `bound.mjs`. Already built: one server in the six businesses of [E75](../E75-six-that-nobody-has-seen/README.md) and two in courier, daycare and florist of [E73](../E73-whom-a-refusal-binds/README.md), whose mean counts. Gym is built now |
| `asked` | The same, with the answers of [`every.mjs`](../../bench/line/every.mjs), second version, before the law |

The list of noes is in neither: it can come afterwards in both.

- **Ten pairs, to see less.** With ten the smallest difference that can be told from chance is 4.4 points ([E72](../E72-how-much-is-chance/README.md)).
- **Four are apart** (courier, daycare, florist, gym): nobody looked at their losses to choose the questions. **Six are of tuning**: the questions were chosen looking at what they lose. Each group is told by itself.
- **None is new.** So this says whether the station is worth taking. What the whole line gives with it in a business that nobody has seen is another trial.

## 3. Rule, fixed now

Rules and dangers together, each server with its share.

1. It is taken if the mean of the ten pairs rises 4.4 points or more, and the mean of the four apart rises 3 or more.
2. It is not taken if any server ends more than 8 points under its `law`: two builds of the same order fall by more than that about one time in fourteen, so with ten pairs it can happen without a reason: that one is built once more, and the mean of its two counts.
3. If the mean rises less than 4.4, it is undecided if it is above 2 and not taken if it is under.
4. 3 dollars at most. 0.22 are set aside for each server before it starts.

**What the assistant expects:** 4 points in the ten, 3 in the four apart, and so undecided. The paper says more, but the law already gave florist a good part of what the questions bring.

## 4. Controls

The exams are those of E69 and E75, with their sound servers and their planted faults. Each server is examined with the one that judged its pair. A session in which something is killed is done again, whatever its result. The assistant reads counts only.

## 5. Results

All on one Tuesday. [`data/score.mjs`](data/score.mjs) makes the table. Nothing was killed, and the audit of the builders is clean.

| Business | `law` | `asked` | Difference | Won | Lost |
| --- | --- | --- | --- | --- | --- |
| Courier | 86.3% (two builds) | 83.3% | -3.0 | 1 | 6 |
| Daycare | 92.1% (two builds) | 84.1% | -7.9 | 5 | 11 |
| Florist | 84.3% (two builds) | 98.8% | 14.5 | 11 | 0 |
| Gym | 78.8% | 78.8% | 0.0 | 6 | 6 |
| **Apart** | **85.4%** | **86.3%** | **0.9** | 23 | 23 |
| Pharmacy | 88.8% | 96.6% | 7.9 | 8 | 1 |
| Hostel | 86.0% | 95.3% | 9.3 | 9 | 1 |
| Repairs | 71.3% | 92.6% | 21.3 | 20 | 0 |
| Coworking | 74.7% | 90.1% | 15.4 | 17 | 3 |
| Catering | 87.9% | 81.3% | -6.6 | 7 | 13 |
| Schoolbus | 86.4% | 87.5% | 1.1 | 4 | 3 |
| **Tuning** | **82.5%** | **90.6%** | **8.1** | 65 | 21 |
| **All** | **83.7%** | **88.8%** | **5.2** | 88 | 44 |

Won: tests that no server of `law` passes and `asked` does. Lost: the other way round. 2.20 dollars.

## 6. Verdict

1. **Does not hold.** 5.2 points in the ten, where 4.4 were asked for, and 0.9 in the four apart, where 3 were asked for. The rule asked for both.
2. No server ends more than 8 points under its `law`. Daycare is at 7.9.

**It is not taken as it is.** The assistant expected 4 and 3.

**The trial sees less than was thought.** The differences spread by 10 points and not by the 5.5 that two builds of one order would give, so the error of the mean of ten is 3.2, and 5.2 is not far from what chance can do. A change that adds facts wins a lot in some businesses and nothing in others, and a table made for chance alone does not count that.

## 7. Why the four apart do not rise

A reader who had not written the station went through the four in the code ([`data/causes.csv`](data/causes.csv)). It ran the exams again on copies and put three faults right by hand to count them.

- **What is won comes from the answers**: 22 of the 23 tests go back to facts that were missing before, and 14 of them to what has to come before a step.
- **What is lost, mostly not.** 12 of the 23 are the builder's own faults that no text explains, 9 of them in one line of code of daycare that refuses the plain case, though every text says it right. 5 come from the law, which frees the house also from limits that the new answer puts on it by name. 4 from one false answer to "what does not appear in it?". 2 from an old rule of the workshop read to the letter.
- Without that one line, the four would rise 3.9. **That does not change the verdict**: the servers of `law` have their own bad lines, and nobody has taken them out.

What was changed in the station for the false answer is in E78, before anything of it was run.

## 8. Limits

- One build in each arm, but for three.
- The text of the law has one phrase more in `asked` than in the builds of E73.
- The questions were chosen looking at the six of tuning. Their 8.1 points say what the station can give when it asks the right thing, and not what it gives.
