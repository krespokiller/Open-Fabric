# E29: Do real businesses fit in the machines?

**On paper the bet holds: 93% of the rules of six unseen businesses are done by 24 mechanisms with parameters only. Whole flows do not run out, so the part is the mechanism. For businesses of every kind about 70 are needed, not 24.** **In practice, today, it loses (stage 2, 2026-12-25): on six unseen businesses, Haiku with the engine gives 0 of 18 services whole, and Haiku writing the code from scratch 10 of 18, for a third of the money.** The factory of [`docs/factory.md`](../../docs/factory.md) stands on one bet: that the rules of ordinary businesses can be filled in as an order for a few sealed machines, with almost no code written for each one. If that is false there is nothing to build. This experiment tests the bet first on paper, then with an engine, and last with the whole line, from the idea to the application.

| Field | Value |
| --- | --- |
| Status | Stages 0 to 0e (2026-12-24), 1, 1b and 2 (2026-12-25) `reported`. Stage 3 stopped: the assistant proposes [E30](../E30-chassis/README.md) in its place |
| Kind | exploratory, in stages |
| Dates | 2026-12-24 and 25 |
| Theses | T33 (proposed), and T28, defined in [`docs/theses.md`](../../docs/theses.md) |
| Research questions | RQ2 Assembly |
| Scope | Stage 0: eleven businesses written for earlier experiments. No model builds anything |
| Data | [`data/`](data/) |

**Who decided what.** The goal and the philosophy are the owner's, restated on 2026-12-24 and quoted in [`docs/factory.md`](../../docs/factory.md). The stages, the numbers and the design are the assistant's proposal.

## 1. Verdict per thesis

**T33: evidence against, exploratory.** Stage 2 gives 0 of 18 services whole with the engine and 10 of 18 from scratch, at 3.3 times the cost. An exploratory experiment gives no verdict in the registry, and the owner has not confirmed the criterion.

## 2. Design

### Stage 0: do the rules fit, on paper

| Item | Value |
| --- | --- |
| Material | The complete briefs of eleven businesses: clinic, lockers, building, canteen, library, garage, campsite, driving school, laundry, theatre and food bank. Independent authors wrote them, before this idea, and nobody told them about machines |
| Step 1: the list of machines | One agent reads **five** (clinic, lockers, building, canteen, garage) and writes the smallest list of mechanisms that covers their rules, at most 25. For each one: what it does, its parameters, and what it does not do. The list is then frozen |
| Step 2: the fitting | Two other agents, each alone, take the **six** others. For every rule: `order` if a mechanism of the list does it with parameters only, and the parameters have to be written down; `slot` if it needs one small pure function; `out` if neither |
| What counts | A rule counts as `order` only when both say so. If they differ, the worse of the two |
| Primary measure | Share of the rules of the six businesses that are `order` |
| Other measures | `slot` and `out`; the same by business; mechanisms used by only one business; how often the two agree |

| Reading, fixed before the run | Rule |
| --- | --- |
| **The bet holds on paper** | At least 80% `order`, at most 5% `out`, and no business under 65% `order` |
| **It does not hold** | Under 60% `order`, or over 15% `out` |
| Between the two | One more list of machines, made with other five businesses. If it stays between, it is said |

**What the assistant expects:** 78% `order`, 17% `slot`, 5% `out`.

### Stage 0b: how much is the same for everybody

Added on 2026-12-24, before its run, from a remark of the owner: behind it, every client wants the same.

| Item | Value |
| --- | --- |
| Material | Seven services that Haiku wrote from scratch with every rule told: one each of the clinic, lockers, building, campsite, canteen, garage and library (the first run of `workshop-told` in [E06](../E06-piece-questions/README.md) and [E23](../E23-what-to-ask/README.md)). About 1,100 lines each |
| Classes | `common`: it would be the same in any other business. `shape`: the same mechanism, with the names, fields and figures of this one. `own`: logic that only this business has |
| Who | Two agents, each alone, who mark every line. A script checks that none is missing. Where they differ, the class that is worse for the idea: `own`, then `shape` |
| Measure | Share of the lines that are not empty |

| Reading, fixed before the run | Rule |
| --- | --- |
| Most of it is not of the client | `common` and `shape` together, at least 70% |
| The remark does not hold in the code of a server | Under 50% |

**What the assistant expects:** 30% `common`, 40% `shape`, 30% `own`. It counts lines of a server without screens, so it says nothing of accessibility, gestures or encryption. And few lines can hold most of the errors: a share of lines is not a share of the difficulty.

### Stage 0c: four very different lines

Added on 2026-12-24, before any brief was written. The owner asked for several lines of business (translated from Spanish and shortened): a fintech where everything is done by AI agents, a marketplace like Mercado Libre, a simple landing page and a site that explains things, and a video game. The eleven businesses above are too alike to show where the factory ends.

| Item | Value |
| --- | --- |
| Briefs | One for each line, by four authors who work alone and are not told about machines. A first version that a small team would really order, with its screens: 40 requirements each, of the server, the screens and the use |
| Fitting | The same two agents of stage 0, with the frozen list, after the six businesses |
| Classes | `platform`: it would be the same in any application, so nobody should be asked. `order`: a mechanism of the list with written parameters. `new machine`: a general mechanism that is not in the list and that other businesses would need; it is named. `slot`: one small pure function. `out`: made to measure |
| Measure | For each line, the share of `platform` and `order`, and the new machines that it asks for |

| Reading, for each line, fixed before the run | Rule |
| --- | --- |
| It comes out of this factory | At least 70% `platform` and `order` |
| It comes out if some machines are added | At least 70% once its `new machine` count in, with at most 8 of them |
| It needs another factory | Anything else |

**What the assistant expects:** the marketplace comes out with some machines more; the fintech too, with one large new machine, the one that lets an agent act only within limits and leaves a record; the site needs few rules and a good paint shop; the game needs another factory, except its accounts, purchases and scores.

### Stage 0d: do the flows of all businesses run out

Added on 2026-12-24, before its run. The owner asked to think of every model of business, and named some: Addi, Cobre, Kushki, Mercado Libre, Galgo, Uber, and agents on WhatsApp that make appointments, collect debts and do work of every kind. The list of businesses has no end. The question is whether the list of **flows** has one.

| Item | Value |
| --- | --- |
| Businesses | 48 kinds, in 8 families of 6: payments and credit; buying and selling; transport and places; bookings and health; agents that talk; companies inside (stock, invoices, people); content, learning and community; property, public services and trades |
| Flows | One author per family, who works alone and is not told what it is for. For each business, its 12 most important flows: who starts it, the steps, what changes, what can go wrong, and what must never happen |
| Types | Two agents, each alone, go through the 48 in two different random orders and give each flow a type. Two flows are of the same type when they have the same states, the same guarantees and the same kind of actors, and differ only in names, figures and fields. If not, a new type |
| Measure | New types that each business adds, in order; and how many types are needed for 80% of the 576 flows |

| Reading, fixed before the run | Rule |
| --- | --- |
| **They run out** | In both orders, the last 12 businesses add fewer than 1 new type each on average, and at most 40 types cover 80% of the flows |
| **They do not** | In either order, the last 12 add 3 or more each |
| Between the two | It is said as it is, with the families that keep adding |

**What the assistant expects:** about 70 types in all, 35 for the 80%, and 0.8 new ones per business at the end. The agents write from what they know of these businesses, not from inside them, and may forget what makes each one different. That favours the idea.

### Stage 0e: do the mechanisms run out, if the flows do not

Added on 2026-12-24, **after seeing that stage 0d fails** and before its own run. It is a second question and does not repair the first: whole flows do not run out, so a part, if there is one, has to be smaller than a flow.

| Item | Value |
| --- | --- |
| Material | The same 576 flows, in the same two orders |
| Who | Two other agents, each alone, one per order. They start with the 24 frozen mechanisms |
| Task | For each flow, the mechanisms that make it. If something in the flow is done by none, a new mechanism, defined with the same precision as the 24: what it does, parameters, guarantee, and what it does not do. If it is so particular that no other kind of business would use it, `made to measure` and not a mechanism |
| Measure | New mechanisms that each business adds; share of flows with something made to measure |

| Reading, fixed before the run | Rule |
| --- | --- |
| **They run out** | In both orders, the last 12 businesses add at most 0.25 each on average, there are at most 60 in all, and at most 10% of the flows have something made to measure |
| **They do not** | In either order, 1 or more each at the end, or over 100 in all, or over 25% of the flows with something made to measure |
| Between the two | It is said as it is |

**What the assistant expects:** 55 in all, 0.3 per business at the end, 15% of the flows with something made to measure: in between. The flows are told in a few lines, which hides details, and that favours the idea.

### Stage 1: the engine

Stage 0 holds, so it is built. It is a prototype inside the bench, not the product. Written on 2026-12-24, before any of it.

| Step | Who | What comes out |
| --- | --- | --- |
| 1. The norm | One agent, from the frozen list | The exact form of an order, of the calls and of every answer. It closes what the list left undefined and **adds no ability**, so that the six businesses of stage 0 are still a fair test. What does not fit there will not fit here |
| 2. The master gauge | Another agent, from the norm alone | Orders and calls with their expected answers, for each mechanism and for mechanisms together: limits, repeated calls, calls at the same moment, rounding, bad data. Half of it is kept from the builders |
| 3. Two engines | Two agents, each alone, from the norm and half of the gauge | The same engine in Go and in Rust, on PostgreSQL |
| 4. The orders | Another agent | The order of each of the five businesses that the list was made from. Each engine runs them, and the exam of each business judges |

| Reading, fixed before the run | Rule |
| --- | --- |
| **The engine exists** | One of the two passes at least 95% of the hidden half of the gauge, and at least 4 of the 5 businesses pass their exam whole, with no line of code for any of them |
| **It does not** | Under 80% of the hidden half, or fewer than 2 businesses whole, after three rounds of repair |
| Go or Rust | The one with more of the hidden half. If they are within 2 points: the one with fewer dependencies and fewer lines to inspect, if it answers within twice the time of the other |

**What the three rounds may touch,** fixed before any engine runs: the faults of the engine and those of an order. Not the abilities of the norm. A business that fails because the norm cannot do something counts as failed, and the gap is a machine to improve.

**Known before any engine runs (2026-12-24).** The five orders are written, with no code, of 16 to 17 KB each. Their author found gaps of the norm that the paper of stage 0 did not see, because it judged rule by rule and not the exact form of each answer: one heavy in the lockers, one medium in the clinic and one in the garage, and only light ones in the canteen and the building. **So the 4 of 5 is already in danger,** and the assistant now expects 2 or 3. Most of the gaps are about lists inside a record.

**What the assistant expected before that:** both over 95% in the end, 3 of 5 businesses whole at the first try and 5 after repairs, and no difference in speed that matters, because the work is in the database.

### Stage 1b: the norm 1.1

Added on 2026-12-25, after the result of stage 1. The norm gets the four abilities that the five businesses showed to be missing, in a general form, **and nothing that was learned from the six unseen ones**: their batches with an expiry date and their repeat keys stay out, although they are known, so that stage 2 is a fair test. The engine that is chosen gets them, the gauge gets their cases, and the five exams run again. **What is asked for:** the five whole. It is material already used, so it only says that the norm can be repaired.

### Stage 2: an unseen business

Haiku gets the finished order in words, and fills in the sheet of the machine for the six businesses that the engine was not made for. The exams of the library and the campsite already exist. Against it: Haiku from scratch with the same words and the same gauge. **The criterion is fixed before the first run**, on correct services, dollars, and rules met.

**Correction, 2026-12-25.** This paragraph said that all the exams existed. Four did not: driving school, laundry, theatre and food bank. Four authors write them now, each alone, with the assignment of E23, before any order of these businesses is filled in. They do not know of the engine or of its machines.

**Design, 2026-12-25, before any order of these businesses is filled in and before their exams are finished.** Proposed by the assistant.

The bar is high and it is known: with every rule told, Haiku from scratch passed the whole exam in **7 of 10** services of E06 and E23, for US$0.07 to 0.20 each. Those exams ask only for the rules. Where the exam also asked for what nobody says (calls at the same moment, repeated calls, other people's data, bad input), Haiku from scratch passed **0 of 8** (E21). So a factory that only gives the right rules is worth little. It has to give the rest too.

| Element | Choice |
| --- | --- |
| Businesses | The six of stage 0: library, campsite, driving school, laundry, theatre, food bank |
| Arm `order` | Haiku in Claude Code, with the complete brief, the norm 1.1 with its examples, and the engine that was chosen, which it can start and call. It gives an order and a list of what the norm cannot do |
| Arm `scratch` | Haiku in Claude Code, with the same complete brief and the Next.js skeleton, as in `workshop` |
| Runs | 3 of each arm and business: 18 against 18. The cap of the harness, US$3 for each run |
| Judge 1: the rules | The exam of each business. Its author knows of no engine |
| Judge 2: the hazards | At least 20 tests for each business, by another author from the complete brief, of what any sound service does without being told. Proved against the reference of the exam, with each hazard planted once. Its author knows of no engine either |
| Trial of the arm | On the building and the canteen, which are used material. Those runs count for nothing |

| Question | Rule, fixed now |
| --- | --- |
| **Can the cheapest operator run the machine?** | Yes if `order` meets at least 90% of the rules that stage 0 judged as `order`. No under 70% |
| **Does the assembled service hold better?** | Yes if more of the 18 services of `order` pass all the hazards, with p < 0.05 (Fisher, two-sided) |
| **Is it better today, with its gaps?** | Yes if more services of `order` pass both exams whole, with p < 0.05, and their median cost is at most twice that of `scratch`. No if `scratch` has as many or more |
| **Does it say what it cannot do?** | Of the rules that a service of `order` fails, the share that its list had announced. No threshold: it is reported, beside the same share in what `scratch` says at the end |

**Controls of the exams, before any order is filled in (2026-12-25).** Made by the assistant with `prove.mjs` and `prove-hazards.mjs`, apart from the authors, and counts only. Every reference passes both exams, twice on one service and in reverse order.

| | Library | Campsite | Driving school | Laundry | Theatre | Food bank |
| --- | --- | --- | --- | --- | --- | --- |
| Rules with a test of their own | 37 of 37 | 35 of 36 | 39 of 39 | 34 of 34 | 36 of 38 | 29 of 36 |
| Tests of hazards | 28 | 28 | 28 | 28 | 28 | 28 |
| Planted hazards that they see | 39 of 39 | 40 of 40 | 40 of 40 | 40 of 40 | 40 of 40 | 40 of 40 |
| Correct designs, different from the reference, that they accept | 14 of 14 | 14 of 14 | 14 of 14 | 14 of 14 | 14 of 14 | 14 of 14 |

One correct design of the campsite failed the first time, while the machine was busy, and none in the 84 runs that followed. Nine of the ten rules without a test of their own need a clock that nobody can move from outside. The hazards were proved on a service in memory; on a real database a narrow race shows less often, for both arms the same.

**What the assistant expects:** 80% in the first question, in between; yes in the second, about 14 of 18 against 3 of 18; **no in the third.** Stage 0 found that five of the six businesses have at least one rule that the norm cannot do, so at most the three services of the campsite can pass whole, and `scratch` can do better than that. The gaps are not excused: a person who buys a service does not care whose fault it is.

**Frozen before the first run, 2026-12-25:** the engine `48562e7d2651de31`, the norm `bd95e413480b8d29`, the work sheet `aba5498e3ba579e5` (first 16 characters of the SHA-256 of the binary, of `norm.md` and of `handbook.md`). The arm `order` starts now and `scratch` waits, because it needs the port that E27 and E28 use. The two arms will not run at the same hours. The exams run when both have finished, so that nothing that the assistant sees in one can change the other.

### Stage 3: the whole line

Idea, conversation, order, look, screens, box and handover, as in the stations of [`docs/factory.md`](../../docs/factory.md#the-stations). A person does it at least once: whether it is pleasant is not something that an agent can say.

## 3. Controls

| Control | How |
| --- | --- |
| The list is not made for the exam | Its author sees five businesses and is told not to open the others. The list is frozen before the fitting |
| "Fits" is not a kind opinion | The parameters have to be written. A third agent takes a sample of 40 rules marked `order` by both and says, for each one, a case where the mechanism with those parameters would do something else than the rule. Over 10% of such cases, and the count is not used. Made exact on 2026-12-24, after the fitting and before this control: each rule has two sheets of parameters, one by each agent, so there are 80, and over 10% of them that break means that the count is not used. A sheet that rests on something that the list does not define is counted apart |
| A list of anything would fit | The mechanisms are at most 25, each one with what it does not do. "Run custom code" is not a mechanism |
| The proof is stage 2 | Stage 0 can only kill the idea cheaply. It cannot confirm it |

## 4. Results

### Stage 0, step 1 (2026-12-24)

**The list is frozen: 24 mechanisms,** in [`data/machines.md`](data/machines.md). Its author says that all the 178 rules of its five businesses fit in it with parameters only. **That number proves nothing**: the list was made from those rules, and by the one who judges. What counts is the six businesses that its author did not see. One mechanism (a waiting list) is used by none of the five, and one (a table of prices) by a single rule. The author expects the trouble elsewhere in the three that lean most on the small language for expressions: 44 of the 178 rules use them.

### Stage 0 (2026-12-24): the rules fit, on paper

**The bet holds on paper.** Of the 220 rules of six businesses that the author of the list had not seen, 205 (93%) are done by the 24 mechanisms with parameters only. It asked for 80%.

| Business | Rules | `order` | `slot` | `out` |
| --- | --- | --- | --- | --- |
| Campsite | 36 | 36 | 0 | 0 |
| Laundry | 34 | 33 | 1 | 0 |
| Library | 37 | 35 | 0 | 2 |
| Driving school | 39 | 36 | 3 | 0 |
| Theatre | 38 | 35 | 1 | 2 |
| Food bank | 36 | 30 | 1 | 5 |
| **All** | **220** | **205 (93%)** | **6 (3%)** | **9 (4%)** |

Where the two agents differ, the worse one counts; they agree in 211 of 220. Each one alone gives 208. **The assistant expected** 78%, 17% and 5%.

- **Control: 1 of 80 sheets breaks,** and 10% was the limit. A third agent attacked both sheets of 40 rules drawn at random. 74 hold, 1 breaks and can be repaired with a parameter that exists, and 5 rest on something that the list does not define. In 2 of the 40 rules neither sheet holds, both by the same gap in the text. Read as strictly as possible it would be 5 of 40.
- **What does not fit:** batches with an expiry date (5 of the 9 `out`), a repeat key that belongs to the thing and not to who calls, several things freed at once for a queue, and lists whose items have to be joined or compared.
- **Some orders are legal and bad.** A thousand records made in advance for each person to get a report, a run of rules almost the same to make one record per hour, rounding used to see if a number divides another. They count as `order` and nobody should build them so.
- **It is paper.** Nothing ran. The rules are easier than a whole service, and the three judges are the same model. Stage 1 is where it can fail.

### Stage 0c (2026-12-24): the four lines of the owner

Of 40 requirements each, and the worse of the two agents.

| Line | `platform` or `order` today | With the new machines | `slot` | `out` | New machines, one agent and the other | Reading |
| --- | --- | --- | --- | --- | --- | --- |
| Marketplace | 18 | 37 (93%) | 3 | 0 | 8 and 8 | **It comes out with some machines more** |
| Fintech with agents | 22 | 39 (98%) | 1 | 0 | 10 and 8 | By the letter, another factory: 10 is over the 8 allowed |
| Site that explains | 14 | 36 (90%) | 2 | 2 | 9 and 9 | By the letter, another factory: 9 |
| Video game | 9 | 16 (40%) | 2 | 22 | 5 and 6 | **Another factory** |

- **The limit of 8 was the assistant's and had no basis.** It stays as written. The fintech and the site need almost the same machines as the marketplace, plus one large one each.
- **The machines that repeat are the ones to build first:** payments, messages, files, signing in, search and calls to others. The two agents named them alone and agree.
- **Two of the names hide a product each:** the AI agent and the editor of pages.
- **In the game the core is made by hand,** as expected: the board, its feel and the real time. Around it, a friend list, a ranking, a profile.

The briefs are in [`data/lines/`](data/lines/), and the sheets in `data/fit-1-a.csv`, `fit-1-b.csv`, `fit-2-a.csv`, `fit-2-b.csv` and `attack.csv`.

### Stage 0b (2026-12-24): how much is the same for everybody

**Of every 100 lines that Haiku wrote from scratch, 8 are of the client.** Seven services, 6,694 lines that are not empty. Where the two agents differ, the worse class counts.

| Service | `common` | `shape` | `own` |
| --- | --- | --- | --- |
| Clinic | 40% | 54% | 6% |
| Lockers | 42% | 54% | 5% |
| Building | 40% | 47% | 13% |
| Campsite | 46% | 47% | 8% |
| Canteen | 43% | 53% | 5% |
| Garage | 41% | 48% | 11% |
| Library | 42% | 46% | 11% |
| **All** | **42%** | **50%** | **8%** |

- **By the rule written before, most of it is not of the client:** 92% against the 70% asked for. The owner's remark holds in the code of these servers. The assistant expected 70% and was wrong by a lot.
- **What is `own` is always of the same kind,** say the two: charges and refunds with several conditions, sharing out money, choosing who comes next, checks between two records, effects of one state on another, and who sees what by their relation to it. Some of it could be a mechanism with parameters, so 8% is nearer to a ceiling.
- **The two agree in 97% of the lines, and that is less than it seems.** They are the same model with the same instructions. Take them as one judge.
- **It is not a share of the work or of the errors.** The 8% can hold the hardest part.
- **These services have no screens,** so nothing is said of the interface.

The marks are in [`data/lines-1.csv`](data/lines-1.csv) and [`data/lines-2.csv`](data/lines-2.csv).

### Stage 0d (2026-12-24): the flows do not run out

**By the rule written before, they do not.** The last 12 businesses still add 6 new types each, and 3 were enough to say so.

| New types per business, of 12 flows | Order 1 | Order 2 |
| --- | --- | --- |
| Businesses 1 to 12 | 10.1 | 10.9 |
| 13 to 24 | 8.7 | 9.8 |
| 25 to 36 | 6.9 | 7.8 |
| 37 to 48 | **6.1** | **6.4** |
| Types in all | 381 | 420 |
| Types needed for 80% of the flows | 266 | 305 |
| Flows that the 40 largest types cover | 175 of 576 (30%) | 157 (27%) |

- **The assistant expected** 70 types, 35 for the 80%, and 0.8 new ones at the end. It was wrong by five to eight times.
- **It goes down and does not flatten.** A business that arrives after a close relative adds few (2 to 4 of 12). Those with a physical process or a regulation of their own keep adding 8 to 11: laboratory, farm cooperative, events, factory, insurance.
- **The count can be wrong in both directions.** The two agents would now separate about a third of the flows of their largest types, and neither compared the types of one single flow with each other (286 and 341 of them). The rule of same type was strict: one finished program must run both.
- **What it means.** A catalog of finished flows (a booking, a collection, a refund) would need hundreds of parts and still miss. **The approach P4 of [`product.md`](../../docs/product.md), whole blueprints, gets weaker.** It says nothing yet of smaller parts, which is what stages 0 and 0e look at.

The flows are in [`data/flows/`](data/flows/), and the types in `data/types-1.csv`, `types-1.json`, `types-2.csv` and `types-2.json`.

### Stage 0e (2026-12-24): the mechanisms run low, and they are many more than 24

**By the letter of the rule they do not run out,** because one of the two counts passes 100 in all. The curve says something better than the verdict, and the total something worse than what stage 0 let think.

| New mechanisms, by 12 businesses | Order 1 | Order 2 |
| --- | --- | --- |
| Businesses 1 to 12 | 47 | 52 |
| 13 to 24 | 11 | 19 |
| 25 to 36 | 5 | 7 |
| 37 to 48 | **4** | **3** |
| New per business at the end | 0.33 | 0.25 |
| In all, with the 24 | 91 | **105** |
| Flows with something made to measure | 10 of 576 (1.7%) | 7 (1.2%) |

- **The assistant expected** 55 in all, 0.3 at the end and 15% made to measure.
- **It almost flattens.** The last 12 businesses add 3 or 4 mechanisms, against 73 and 77 types of flow in stage 0d. That is the size of a part.
- **The 24 alone finish almost no real flow: 1 of 576 in one count and 7 in the other.** Nearly every flow sends a notice, keeps a file, charges, or calls another system. The 93% of stage 0 is of the rules of small and narrow services, whose briefs asked for none of that.
- **How many are needed.** Adding the most used first to the 24, the flows that have everything:

| Mechanisms added | Order 1 | Order 2 |
| --- | --- | --- |
| 12 | 33% | 24% |
| 20 | 49% | 40% |
| 30 | 67% | 58% |
| 40 | 79% | 71% |
| 50 | 89% | 82% |

- **So a factory for any business has about 70 machines, and there is no short cut in the first ten.** It can be reached family by family: a business that arrives after its relatives brings almost nothing new.
- **The two agents add almost the same first ones,** with other names: notices, files, documents, charges, signed acceptance, calls to other systems, scheduled work, payouts, conversation with an agent.
- **What makes these numbers kind to the idea.** The flows are told in few lines. When each agent read 20 flows again, 3 and 2 had something that no mechanism does. "Call to another system" hides one connector for each partner, in 167 and 98 flows. And 7 and 6 of the new ones appear in one business only.
- **An accident.** The agent of order 1 wrote over a draft of the agent of order 1 of stage 0d, which had already finished, and saw some words of it. Nothing of the results was lost.

The data are in `data/parts-1.csv`, `parts-1.json`, `parts-2.csv` and `parts-2.json`.

### Stage 1, round 0 (2026-12-25): the first engine and the five orders meet for the first time

**Two of the five businesses pass their whole exam at the first try, from an order sheet and with no code.** The engine in Go had never seen these businesses, and the author of the orders had never had an engine.

| Business | Tests of its exam | Rules met |
| --- | --- | --- |
| Building | **53 of 53** | 34 of 34 |
| Canteen | **57 of 57** | 36 of 36 |
| Garage | 70 of 73 | 35 of 36 |
| Clinic | 57 of 59 | 32 of 33 |
| Lockers | 30 of 54 | 18 of 36 |

- **It is what the gaps of the orders announced:** the three with a medium or heavy gap fail and the two with light ones pass. The causes are being separated into engine, order, norm and exam.
- **The engine** has 14,567 lines of Go and one direct dependency, the driver of PostgreSQL. It passes the 30 calls of the examples and 279 of 281 cases of the public half of the gauge. The hidden half comes next.
- **The engine in Rust gives the same result, test by test** (round 0, the same orders). Another agent built it alone, from the same norm: 12,888 lines, 15 direct dependencies and 87 crates in all, 279 of 281 cases of the public half, the same two that the engine in Go fails, and both teams say that those two are faults of the gauge. In the exams both fail the same 29 tests and no other. So the norm is read in one way by two builders who did not speak to each other.
- **The gauge:** 563 cases by an agent that never saw an engine, 58 of them with calls at the same moment. In the half that no builder saw, **the engine in Go passes 280 of 282 (99.3%) and the one in Rust 282 of 282.** The rule asked for 95%. In the public half both pass 279 of 281.
- **Go is chosen, by the rule.** The two are within 2 points, so what counts is what a person would have to inspect, if it is not slower than twice the other.

| | Go | Rust |
| --- | --- | --- |
| Direct dependencies, all | **1, 6** | 15, 87 |
| Own lines, without separate test files | 14,567 | **12,888** (45 unit tests inside) |
| Lines of the dependencies that are compiled | **77,424** | 921,711, not all of them reach the binary |
| Median ms of a booking, 1 and 8 at a time | **2.2**, 21.4 | 3.9, **17.8** |
| Median ms of a list, 1 and 8 at a time | **2.9**, 16.2 | 3.6, **14.9** |

The time is the median of 5 rounds of 800 calls, one engine after the other, on a machine that was doing other work ([`data/speed.jsonl`](data/speed.jsonl)). A first look with 3 rounds of 600 gave bookings in Go at 2.2 times those of Rust, over the limit of the rule; the longer measure, made to decide, gives 1.2. The rule did not say how to weigh fewer own lines against more lines of others. They were added up. Rust loses nothing in quality: it is the better one in the gauge, and it stays as the control of the other.
- **Whose fault is each of the 29 failures** (another agent, that could read the exams): none of the engine, none of an exam, 1 of an order and **28 of the norm**. Four abilities are missing: a list of plain values that can repeat (23 tests, all in the lockers), an object of an answer that is empty as a whole, a list that the engine makes itself inside an answer, and a lock after wrong codes that counts with the clock of the call. With a translator that plays only those four, the three businesses pass whole. It is a probe and does not count.
- **So stage 1 stays between its two readings:** the gauge passes, and 2 businesses are whole, where 4 were asked for, and fewer than 2 meant that the engine does not exist. The rounds of repair could touch the engine and the orders, and not the abilities, so more rounds would not change it. With the order of the garage corrected it goes from 70 to 71 of 73.
- **The paper of stage 0 was too kind.** Its author said that the 178 rules of these five fitted whole. Rule by rule it was nearly true, 155 of the 175 rules with a test of their own are met. What does not fit is the exact form of what goes in and out.
- **These are the five businesses that the list of mechanisms was made from.** It is the easy side. The test is stage 2.

### Stage 1b (2026-12-25): the norm 1.1

**The five businesses pass their exam whole: 296 of 296 tests and 175 of 175 rules, from five orders and with no code for any of them.** It is what stage 1b asked for. The engine in Go got the four abilities in 1,709 new lines; three orders were written again; the first run was the last one.

| Business | Norm 1.0 | Norm 1.1 |
| --- | --- | --- |
| Building | 53 of 53 | 53 of 53 |
| Canteen | 57 of 57 | 57 of 57 |
| Garage | 70 of 73 | **73 of 73** |
| Clinic | 57 of 59 | **59 of 59** |
| Lockers | 30 of 54 | **54 of 54** |

- **It is material already used.** The list, the norm 1.1 and the orders were made or repaired with these five in view. It shows that a gap of the norm can be closed once for everybody, and nothing about a business that nobody has seen.
- **The verdict of stage 1 does not change:** with the abilities fixed before the run, 2 of 5.
- **A 1.0 order behaves the same:** 625 equal calls to both versions gave the same answers, says the builder. The public half of the gauge, 334 cases with the new ones: 334.

**Correction, 2026-12-25: with the hole of the next section closed it is four businesses whole, and the lockers 53 of 54.** The fourth ability, the lock that counts with the clock of the call, was there to pass one test of the lockers, and it was a security hole. The norm no longer allows it to a customer. The brief of the lockers asks for something that is not safe, and the service does not do it.

### Inspection of the engine (2026-12-25)

Another agent, that had not written the engine, read its 15,800 lines and attacked it as a stranger, as a customer, as the author of a sheet and as somebody with the machine. Its report: [`bench/engine/inspection/2026-12-25.md`](../../bench/engine/inspection/2026-12-25.md).

- **One critical hole, of the norm and not of the code.** With `lock_clock: "call"`, a customer who sends the time of the call moves it forward and guesses at a code without end: 40 wrong tries and none blocked. In the lockers that opens the parcel of a neighbour. **The assistant had asked for that ability** so that the norm could do what the exam wanted, with a written warning. A warning is not a control. Now the engine refuses such a sheet unless only the back office can make that call.
- **What held:** data of others by list, filter and id; SQL through any value or sheet; limits and balances with calls at the same moment; keys; strict JSON; money.
- **Minor:** no TLS and no limit on connections (it needs a proxy in front), history that grows without end, secrets in the environment of the process, and an answer that tells an id that exists from one that does not where the sheet lets anybody act.
- **Dependencies:** the inspector could not reach the database of Go. The assistant took the public one of OSV (10,292 notices for Go): every notice about the six dependencies or about Go 1.27 with a version that repairs it is repaired in the versions used.
- **Its answer to "would you put a real business with real money on it today?"** No. The core, yes; first the hole closed, then a proxy with TLS and limits, a database role with few rights, and a rule for what is kept.
- **It is one inspector and the same model that wrote the code.** A person who does this for a living has to look before any real use.

**Repaired the same day.** The engine refuses such a sheet. It also reads the head of each request before the HTTP library does, in 440 new lines, and holds at most 1,000 connections. It passes **671 of 671 cases of the gauge, 336 of them hidden**, and the five businesses give 53, 57, 73, 53 of 54 and 59. The new lines stand where a request is cut from the next one, a place where servers are attacked, so they get an inspection of their own.

**Inspection of those 440 lines (2026-12-25).** A third agent: [`2026-12-25-front.md`](../../bench/engine/inspection/2026-12-25-front.md). No critical hole. It found no way for the two readers to disagree on where a request ends: 70 cases by hand, 44,466 odd requests through HAProxy and nginx, and minutes of random bytes. **Two serious ones, both about the limits that the assistant had asked for:** 1,000 silent connections stop the engine for everybody for up to two minutes, and 64 unfinished bodies without a key block the others. A limit made to protect the engine became the way to stop it. The builder repairs both, and three minor ones, in the version after stage 2; the frozen one stays as it is, because no exam and no operator depends on it. The advice of the inspector is to keep the file.

**Repaired, 2026-12-25,** in the engine that follows the frozen one. A new connection takes the place of the one that has been waiting longest, and a big body gets a place only after 16 KB and a good key, eight for each caller. The builder ran the proofs of the inspector again: with 1,000 silent connections the engine answers at once, and with the 64 bodies too. Two of the inspector's suspicions were right and are closed. It still needs a proxy in front of the internet, because nothing limits the calls of one address. The assistant ran the whole gauge and the five businesses again, with the same result as the frozen one.

### Trials of stage 2 (they count for nothing)

Haiku filled in two orders of used businesses with the norm 1.0, alone, from the complete brief.

| Business | Tests | Rules | US$ | Minutes |
| --- | --- | --- | --- | --- |
| Canteen | 56 of 57 | 36 of 36 | 0.57 | 11 |
| Building | 53 of 53 | 34 of 34 | 0.53 | 10 |

The cheapest operator can run the machine. It is dear: the same model writes such a service from scratch for 0.07 to 0.20. Of the 137,000 tokens that it wrote for the canteen, 108,000 were thought, most of them about the form. So the author of the norm wrote a work sheet of 5,000 words, [`handbook.md`](../../bench/engine/handbook/handbook.md), and it is tried on used businesses before stage 2 starts.

**With the work sheet,** norm 1.1 and the engine in Go: the garage passes 73 of 73 for US$0.49 in 8 minutes. The sheet saves little, because the operator looked up the long norm six times anyway. It stays, and stage 2 uses it in all its runs.

**The canteen again, with the sheet: 1 of 57,** for US$0.68 in 12 minutes. One word: the brief calls the key of a person `api_key`, the engine calls it `key` when the order says nothing, and nobody could enter. The operator had made 188 checks of its own and all passed, because its script used the name of the engine. With that word corrected by hand it passes 54 of 57 and the 36 rules. It is a fault of the station and not of the worker, so the work sheet got two lines: the names of the first answer, and a last step that compares every endpoint with the brief by its raw answer. A third round of trials says if that is enough.

**Third round, with the two lines:** the canteen 56 of 57 (US$0.53, 10 minutes) and the building 53 of 53 (US$0.73, 10 minutes). Two runs do not prove that the fault is gone. In all, six orders of three used businesses: three pass whole, two miss one test, the same one, that their list of gaps had announced, and one was out of reach by a word. The sheet did not make the work cheaper: US$0.49 to 0.73 with it, 0.53 and 0.57 without. **The work sheet is frozen here for stage 2,** except for a line on `lock_clock` that came from the inspection.

### Stage 2, the arm `order` is filled in, not judged (2026-12-25)

The 18 orders exist, each with its list of gaps. Together they cost US$11.51: US$0.60 and 10 minutes at the median, US$0.42 to US$1.07. The theatre is the dearest business. **No exam has run, so this says nothing of whether they work.** The table is [`data/stage2-orders.csv`](data/stage2-orders.csv), and [`data/stage2-orders.sha256`](data/stage2-orders.sha256) has the fingerprints of the sheets and the lists, published before the exams so that nobody can touch them afterwards without it showing.

### Stage 2 (2026-12-25): from scratch wins

**On six businesses that the engine had never seen, Haiku from scratch gives 10 of 18 services whole, and Haiku with the engine gives 0 of 18, for more than three times the money.** By the rule written before any order, the factory is not better today. The thesis T33 has this evidence against it.

| | `order` | `scratch` |
| --- | --- | --- |
| Services that pass the exam of the rules whole | 0 of 18 | **18 of 18** |
| Services that pass all the hazards | 7 of 18 | **10 of 18** |
| **Services that pass both** | **0 of 18** | **10 of 18** |
| Tests of hazards passed | 399 of 504 | 494 of 504 |
| Dollars, median and range | 0.60 (0.42 to 1.07) | 0.19 (0.06 to 0.28) |
| Minutes, median | 10.3 | 8.4 |

| Rules met, of those with a test of their own | Run 1 | Run 2 | Run 3 | `scratch`, the three |
| --- | --- | --- | --- | --- |
| Library | 34 of 37 | 29 | 34 | 37 |
| Campsite | 34 of 35 | 33 | 14 | 35 |
| Driving school | 38 of 39 | 34 | **39** | 39 |
| Laundry | 31 of 34 | 30 | 30 | 34 |
| Theatre | 5 of 36 | 34 | 5 | 36 |
| Food bank | 27 of 29 | 4 | 4 | 29 |

| Question | Rule | Result |
| --- | --- | --- |
| Can the cheapest operator run the machine? | At least 90% of the rules that stage 0 judged as `order`; under 70%, no | **In between: 76%** (446 of 588) |
| Does the assembled service hold better? | More services pass all the hazards, p < 0.05 | **No:** 7 against 10, p = 0.51 |
| Is it better today, with its gaps? | More services pass both, p < 0.05, and at most twice the cost. No if `scratch` has as many or more | **No:** 0 against 10, p = 0.0003 the other way, and 3.3 times the cost |
| Does it say what it cannot do? | Reported | Of the failed rules, 49% were announced (83 of 171). `scratch` failed none |

**What the assistant expected:** 80%, 14 against 3, and no. The first was near. **The second was wrong, and it was the one that mattered:** the sealed machine had to be sounder than code from scratch in what nobody asks for, and it was not. `scratch` was expected to hold 3 of 18 and held 10.

**Two different things happen in `order`,** seen in the counts only. Thirteen services are near: they miss between 0 and 8 rules. Five fall down together, with 4, 4, 5, 5 and 14 rules, as the canteen did in a trial because of one word. The next section says why.

Data: [`data/stage2-exams.csv`](data/stage2-exams.csv).

### Why stage 2 went that way (2026-12-25)

Another agent, that may read the exams, looked for the causes. It corrected each one in a copy of the sheet and ran both exams again. In general terms: [`data/stage2-causes.md`](data/stage2-causes.md) and [`data/stage2-causes.csv`](data/stage2-causes.csv). It does not change the table above.

| Class of the 66 causes | Causes | Failed tests |
| --- | --- | --- |
| The operator misread the brief | 11 | 176 |
| The operator misused the norm | 10 | 44 |
| The norm says it only by a detour that a cheap operator does not find | 33 | 166 |
| The norm cannot say it | 12 | 17 |
| The engine or the exam is wrong | **0** | 0 |

- **The engine is sound. The order is the problem.** Every corrected service passes 28 of 28 hazards, and no fault of the engine showed up. Of the 105 failed hazards, 99 are consequences of an order that is wrong for another reason. So the "no" of the second question is true of the services, and says little of the engine.
- **The six low services fall by the form of the interface and not by a rule of the business:** a renamed field, a name of two parts, a call refused for a parameter. Three operators tried their sheet with their own wrong name, so the trial repeated the mistake.
- **Correcting every fault of the operator is not enough:** 0 of 18 whole. With all the detours as well, 12 of 18. Two businesses need abilities that do not exist.
- **The list of gaps cannot be trusted.** It announced 49% of the failed rules, and 77% without the six low services. Of 75 gaps announced, 57 were not real. It never announced a misreading. That answers the fourth question of the design.
- **From scratch it failed by little things:** eight services accept an impossible date and change it in silence, and one gives an internal error with a number out of range. It is bad data, as in [E21](../E21-building-an-unseen-business/README.md): common code, and not business.

**What the assistant reads in it.** Stage 0 asked if the rules fit, and they do. It did not ask what it costs to write them in that language, nor what happens to all that is not a rule: the names, the shapes, the answers. An agent already has a language for that, which is code, and writes it well when it is told everything. What it forgets is what is the same in every business. The norm had it the wrong way round: it sealed what changes and left the operator to describe it.

### The gauge with the norm 1.1 (2026-12-25)

669 cases now, 106 of them for the four new abilities. The engine in Go passes 334 of 334 in the public half and **333 of 335 in the hidden half, with all the new ones**. The two that fail are the same as before: the order of the first checks of a request that the HTTP library refuses by itself. Its author judged that the engine is wrong, and the builder got that in one general sentence. The two public failures of stage 1, in both engines, were faults of the gauge: one case had lost its environment, and one database was shared. With them corrected, on the norm 1.0: Go 561 of 563 and Rust 563 of 563.

## 5. Deviations

**2026-12-25, stage 2.** The arm `scratch` was going to wait for E27 and E28. The assistant put it before E28, because this comparison decides more. No exam of either arm had run; only the cost and the minutes of seven orders were known. While the arm `order` ran, the engine was inspected and repaired on the same machine: the minutes of the operators carry that load.

**2026-12-25, stage 2, the main folder was in sight.** The sandbox of `scratch` covers `/tmp` and the folder that it is launched from. This arm was launched from a second copy of the repository, so the first copy stayed readable. It had the complete briefs of the six businesses and the exams of the rules of two, library and campsite, and none of the hazards. The assistant went through the 637 tool calls of the 18 sessions: none leaves its own folder and the temporary ones, and the audit of the harness has no hit. The arm stands.

**2026-12-25, stage 2, one attempt thrown away.** The first service of `scratch`, a library, started at 04:08 UTC. At the same time the assistant was trying a repair of E27, and its trial put another service on the port that the agent uses to try its own. The attempt was stopped before its end and before any exam, set apart and started again from zero. The rest runs in one queue, one thing at a time. The driving school goes last in that queue, because its exam sees less before 05:00 UTC.

**2026-12-25, stage 1b.** The team of Go was sent to build the norm 1.1 while Rust was still being built, so before the choice between the two. The choice still uses the two engines of the norm 1.0, kept apart as they were at round 0. If it falls on Rust, Rust gets the 1.1 as well.

**2026-12-25, stage 1.** While the engine in Go ran its own tests, `/dev/null` of the machine was replaced by an ordinary file for some minutes, probably by its compiler running as root. It was put back. The two sessions of E27 that touch those minutes passed their whole exam, 73 of 73. The teams of the engine work at low priority on the machine where E27 runs, so its minutes from 23:15 UTC on are an upper bound.


**2026-12-24, before anything ran.** A first outline of this record had an agent writing the server and the screens from scratch at two stations. The owner reminded the assistant of the philosophy and it was replaced before it was published.

## 6. Limits

- The eleven businesses are bookings, loans, orders and members, with money. A game or a video service is something else.
- Their authors are agents. Real clients ask for stranger things.
- The same rules are written as text with a clear end. In a conversation they are not.
- It is an instrument, not the product: no gate of the [decision map](../../docs/decisions.md#decision-map) has been met for an engine of our own.

## 7. What changes

Nothing yet.
