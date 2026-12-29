# E77: asked once for each thing, and built

**Running.** Designed on 2026-12-29, before anything was built.

| Field | Value |
| --- | --- |
| Status | `running`, exploratory |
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
