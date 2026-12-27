# E48: does a session put right what people saw on the screens?

**Yes, by the rule fixed before: the ten points were put right, and each of two blind readers preferred the result in 9 of 12 pairs.** The owner has not said yet what they think.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, the application of [E47](../E47-simple-screens/README.md), Next.js |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

In a workshop, what the inspection sends back is touched up and goes on. The line has one that breaks and repairs the server ([E46](../E46-break-and-repair/README.md)) and nothing alike for the screens. If a session receives what people said when they looked, does it put it right without spoiling what was well?

## 2. Design

`touched` begins from `simple`, with the pieces as they were left after E47, the request [`touch.md`](../../bench/line/requests/touch.md), and [`SEEN.md`](data/SEEN.md): ten points that the two readers of E47 and the assistant saw. One session.

Two new readers compare it with `pieces`, the best version until now, with the same people, movements and pictures as in E45 and E47. They do not know which is which.

## 3. Rule, fixed now

The station stays in the line, with the new pieces, if all of these hold:

- both readers prefer `touched` over `pieces` in at least 70% of the pairs;
- at least 8 of the 10 points are put right, or left with a reason, seen by the assistant in the pictures and in use;
- the exam of the server does not lose anything that passed (89 of 92);
- it costs less than 0.80 dollars.

**What the assistant expects:** 75% of the pairs, 9 points, 0.60 dollars.

## 4. Limits known before

- The points come from the same six screens that are judged afterwards. It says whether it corrects what it is told, and not whether the rest of the application is well.
- One application and one session. The readers are models that look at pictures.

## 5. Result (2026-12-27)

| Condition | Asked | Came out | Holds |
| --- | --- | --- | --- |
| Reader 1 prefers `touched` | 70% | 9 of 12 (75%) | Yes |
| Reader 2 prefers `touched` | 70% | 9 of 12 (75%) | Yes |
| Points put right, seen by the assistant | 8 of 10 | 10 of 10 | Yes |
| Exam of the server | 89 of 92 | 89 of 92, the same two fail | Yes |
| Cost | Under 0.80 dollars | 0.78 | Yes, barely |

**The station stays in the line, with the new pieces.** The assistant expected 75%, 9 points and 0.60 dollars.

Against the same version `pieces`, the application went from a tie (E47) to 75%. Both readers chose the same in all twelve pairs again. The six answers for `pieces` are three screens:

- **The home on a phone.** To put back the balances (point 10) left three figures without a name under each currency. That is a new fault, made by a correction, and its cause was a piece: on a phone a list lost the names of its columns.
- **The clients, on a computer.** The states and the type take three lines before the first client.
- **The payouts, on a computer,** with little sureness: the number of the payout is missing, and two states share one colour.

**Afterwards, and outside the measure,** the piece was corrected: a figure takes its name with it on a phone, and another filter goes beside the search. The application received the corrected piece and nothing else, was built again, and its exam still gives 89 of 92. One correction in a piece reaches every application that uses it. That is what the pieces are for.

Data: [`data/readers.csv`](data/readers.csv), [`data/screens.csv`](data/screens.csv).

## 6. What it does not say

- The same six screens were seen, corrected and judged. The other screens of the application had nobody to look at them.
- The readers of E48 were new, but they are the same kind of reader as those who wrote the points. Models agree with models. A person of the trade may see something else.
- Who looks is still outside the line: the points were gathered by the assistant from two readers. The line needs a station that looks.
