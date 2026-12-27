# E47: do simpler pieces, a guide of words and an inspector make better screens?

**No, by the rule fixed before: a tie. Each of two blind readers preferred the simpler screens in 6 of 12 pairs.** They won where they show what the person came for, and lost where something useful had been taken away.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None |
| Scope | Claude Code with Haiku, the same finished application of [E45](../E45-finished-interface/README.md), Next.js |
| Proposed by | The owner asked for it on 2026-12-27: the screens "lack a great deal: investigate, be simpler, better copywriting, better experience and accessibility" (translated), and gave a list of ten rules of a designer. The assistant made the design and the rule, which the owner has not confirmed |
| Dates | 2026-12-27 |

## 1. Question

The first pieces ([E45](../E45-finished-interface/README.md)) are finished and accessible, and still broke several rules of the owner's list: a badge in every row, boxes inside boxes, a wheel that makes the page jump. After reading [how real products do it](../../research/2026-12-interfaces/real-apps.md) and [what is known of words and access](../../research/2026-12-interfaces/words-and-access.md), three things changed together. Are the screens better?

- **The pieces take away.** Lines in place of boxes, a badge only for what is wrong, the whole row opens, few places in the menu go above. New ones: `Review` and `Receipt` for money, `Choose` for a few options, `Facts`, an error in each field, an offer to undo.
- **A guide of words**, in the same page as the pieces: what is not said and what is said, with examples in Spanish.
- **An inspector**, `look.mjs`: it opens a screen and says which words, badges, boxes, jumps, small buttons and codes are in the way. The session uses it on its own screens.

## 2. Design

`simple` begins from the same application as `pieces` did in E45, with the same request, which now asks above everything for what is simple. One session for each arm.

**How they are judged.** As in E45: the same people and movements, the same pictures of both, and two readers who do not know what each one is. They answer in which one they would rather work, and in which one they understand sooner what to do. Apart, by program: words on each screen outside the lists, and what the inspector finds. The arm `simple` has the inspector and `pieces` did not, so what the inspector says does not decide.

## 3. Rule, fixed now

The new pieces take the place of the old ones if all of these hold:

- both readers prefer `simple` in at least 60% of the pairs;
- its screens have at least 30% fewer words outside the lists, in the median;
- the exam of the server does not lose anything that passed (89 of 92);
- it costs less than 1.50 dollars.

**What the assistant expects:** preferred in 75% of the pairs, 40% fewer words, and about a dollar.

If the owner says that they do not like it, that is worth more than the rule.

**Changed on 2026-12-27, before any screen was looked at.** The first session was cut after five minutes, because the account that the agents work with ran out for some hours. It is thrown away, and `simple` begins again from the start. Meanwhile [E45](../E45-finished-interface/README.md) had been reported, so the guide of the new session also says what its readers missed: the amount in a list of movements, all the work that waits, the currency of an amount. That is a fourth change on top of the three.

## 4. Limits known before

- Three changes at once: it does not say which one does it.
- One application, one session for each arm. The readers are models that look at pictures.
- Much of what is read about people was seen only in summaries, because the network of the machine does not reach those pages. Each study says which.

## 5. Result (2026-12-27)

| Condition | Asked | Came out | Holds |
| --- | --- | --- | --- |
| Reader 1 prefers `simple` | 60% | 6 of 12 (50%) | **No** |
| Reader 2 prefers `simple` | 60% | 6 of 12 (50%) | **No** |
| Words outside the lists, median | 30% fewer | From 9 to 6.5, 28% fewer | **No** |
| Exam of the server | 89 of 92 | 89 of 92, the same two fail | Yes |
| Cost | Under 1.50 dollars | 1.23 (and 0.20 of the session that was cut) | Yes |

The assistant expected 75% of the pairs, and was wrong. `pieces` had very few words already, so there was little left to take away.

**Both readers chose the same in all twelve pairs**, and what they chose depends on the screen and not on the version:

| Screen, on computer and phone | Preferred | Why, in short |
| --- | --- | --- |
| One client, movements, home | `simple`, always | Each movement says how much, with its sign and its hour |
| Payouts | `pieces`, always | `simple` opens on the ones that were asked for, and hides one of 3,000,000 that was sent and nobody has confirmed. The count of what waits says 1 and not 2 |
| Clients | `pieces`, always | `simple` leaves without colour the one that waits to be verified, puts the states inside a menu, and on the phone cuts the search |
| The form | `pieces`, not very sure | A longer example, and a hint of what to write |

The three screens that won, won by the amounts. That comes from what [E45](../E45-finished-interface/README.md) taught, and not from taking away. **So being simpler, alone, did not show any gain here, and in two places it did harm.**

The inspector found 17 things in the twelve pictures of `pieces` and none in those of `simple`, and `simple` was not preferred. A clean inspection does not say that a screen is good.

Data: [`data/readers.csv`](data/readers.csv), [`data/screens.csv`](data/screens.csv).

## 6. What changes

The pieces are not taken as they were. Before they are tried again they change where they lost:

- `State` also paints what waits for somebody to do something, and not only what is wrong.
- `Find`, new: the search in the whole width, and the states in sight and not in a menu.
- The places of the bar below have a short name.
- The guide says that work that is halfway still waits, and that in the book of the whole house a transfer between clients neither comes in nor goes out.
- The inspector sees hints that are cut and names in two lines.

What comes next is [E48](../E48-what-people-saw/README.md): to hand to a session what those who looked saw, as a workshop does with what comes back from the inspection.
