# E73: whom a refusal binds

**The rule of the tuning is not met: the lowest server goes from 25.0% to 48.3%, and 60% were asked for. The five go up, from 70.5% to 80.4% in the mean, and none loses a test that it always passed.** Reported on 2026-12-29. One paragraph in the order, the same in every business: a limit binds whoever does the thing for themselves, and not the people of the house who do it for somebody, unless the order names them.

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory, tuning |
| Thesis | None: it is a station of the line |
| Scope | Claude Code with Haiku, Next.js, servers without screens |
| Proposed by | The first change of the [study of industry](../../research/2026-12-what-industry-solved/README.md), made smaller by the assistant. The owner asked on 2026-12-28 to decide and try. The design and the rule are the assistant's |
| Dates | 2026-12-28 and 2026-12-29 |

## 1. Question

[E72](../E72-how-much-is-chance/README.md) says that 87% of what is lost is lost in every build of the same order. The largest root is known since [E68](../E68-a-client-who-does-not-invent/README.md): the order says a limit, two kinds of people do that action, and the builder puts it on both. Nobody spoke of it, so there is nothing wrong to be read on the paper ([E71](../E71-the-line-to-its-end/README.md)). Asking for it did not hold in new businesses ([E69](../E69-ask-first-whom-it-binds/README.md)). **What if it is not asked, and the house has a law for when nobody says it?**

## 2. What changes

[`bound.mjs`](../../bench/line/bound.mjs) puts the law in the place of the paragraph that the order already had about refusals. It uses no model and costs nothing. The talk, the sheet, the annex, the request and the model are the same.

The study also proposed that a refusal without words of the client behind it is born as a switch that is off. It was looked at first on paper: in the orders of building and florist that come out of the sheet there are 34 and 41 refusals, and none was left to be turned off. It is not tried here.

## 3. Two steps

1. **Tuning**, on the five orders of E72, which have four builds each to compare with. Two new builds of each with the law. These five have been used: their result decides only whether the second step is worth it.
2. **Trial**, on six businesses that nobody in the line has seen, with new exams. One talk and one sheet for each, and the same order with and without the law. It is designed in detail, and committed, when the first step passes.

## 4. Rule of the tuning, fixed now

It goes on to the trial if both hold:

- **Vet**, where the fault is known, passes 60% in the mean of its two builds. It has 25.0% in four.
- **The other four** do not come down more than 3 points in their mean, from 81.9%. A law that opens doors can open one that had to be closed, and that is read also in the exams of dangers, given apart.

If vet does not rise, the law is not read or is not the root, and it is looked at before anything else. If the others come down, what the law opened is said by its kind.

2 dollars at most for the ten builds, set aside before each one.

**What the assistant expects:** vet between 75% and 88%; the other four 1 point up or down; it goes on.

## 5. Risks

| Risk | What is done |
| --- | --- |
| The law was written by who knew what had failed in vet | It names no business and no action. And that is why there is a trial on others |
| In some business the people of the house are bound too | The law says how: the order names them. How often that is lost is seen in the exams of dangers |

## 6. Results

Ten servers, each finished in one session, for $1.4 in all. [`data/score.mjs`](data/score.mjs) makes the table.

| Order | Without the law, four builds | With it, 1 | With it, 2 | Change | Rules passed | Dangers passed |
| --- | --- | --- | --- | --- | --- | --- |
| Vet | 25.0% | 48.9% | 47.8% | +23.3 | 13.5 to 28.5 of 59 | 9.0 to 15.0 of 31 |
| Building | 89.1% | 89.7% | 92.0% | +1.7 | 45.8 to 46.0 of 53 | 31.8 to 33.0 of 34 |
| Courier | 82.7% | 83.3% | 89.3% | +3.6 | 44.5 to 46.5 of 53 | 25.0 to 26.0 of 31 |
| Daycare | 89.3% | 90.2% | 93.9% | +2.7 | 47.3 to 47.5 of 54 | 26.0 to 28.0 of 28 |
| Florist | 66.3% | 83.1% | 85.5% | +18.1 | 33.8 to 45.5 of 53 | 21.3 to 24.5 of 30 |
| **Mean** | **70.5%** | | | **+9.9** | | |

Tests that no build passed without the law and both pass with it: 21 in vet and 14 in florist. Tests that every build passed without it and both lose with it: none.

## 7. Verdict

1. **Vet does not reach 60%.** The rule is not met, and there is no trial of the law alone.
2. The other four do not come down: from 81.9% to 88.4%.

The assistant expected vet between 75% and 88%, and was wrong. It did not expect florist to go up.

## 8. What was seen

A reader with the exam in sight looked at what still fails in vet, and put the same faults into a reference server: the 46 fails came out the same.

- **42 of the 46 hang from one limit put on the staff.** The staff are free of all the others, as the law says. This one is worded in the order as if it were about the staff themselves, and the law says that a limit binds them where the order names them. So the builders read it well. Only the client knows that it is not so.
- **The law opened one door that had to stay closed.** A limit of safety, that holds for everybody, was taken off the staff in both servers. The exam did not show it, because the other fault stops the test before. The law says since 2026-12-29 that what keeps people, animals or things from harm holds for everybody. That sentence has not been tried.
- Florist was not looked at. Its 14 tests come together, which looks like another root of the same kind.

## 9. What follows

[E74](../E74-who-hears-a-no/README.md) asks the client who hears a no, from the code. The law stays in it, because what it gives in the five is over what chance explains (5.0 points for five businesses with two builds against four), and because it costs nothing. **These five were used to make it, so 9.9 points are not what it will give in others.** The last tuning of this kind gave 17 points here and 1.7 in new businesses ([E69](../E69-ask-first-whom-it-binds/README.md)).

## 10. Limits

- The exam of vet gives other results on other days of the week. The builds without the law were examined on a Monday, and those of vet with it, on the same one. Two of the others were examined after midnight.
- One model, one stack, servers without screens.
