# What industry already solved, and what it changes in our line

Studied on 2026-12-28 by an AI agent in one session, at the owner's request. It extends [the manufacturing notes](../2026-11-abstractions/manufacturing.md), [the industries study](../2026-12-industries/README.md), [the end-to-end study](../2026-11-e2e-factory/README.md) and [the reuse study](../2026-12-reuse-and-agents/README.md).

**How to read the tags.** *Read in part*: the page or paper was downloaded in this session and the passages cited were read, not the whole text. *Abstract*: only the abstract and conclusion were read. *Snippet*: only a search summary was seen; the source was not opened. Nothing here was read in full from first line to last, and no number is given that was not seen in the place named. Everything under "the line redesigned" and "experiments" is **proposed by the assistant** and confirmed by nobody.

## 1. The answer in one page

**The plain finding first.** Lean manufacturing answers a question we no longer have. It is a method for making the same known design many times with few defects. Our builder already does that: one session, 95 to 100% from a complete order, for 30 cents. Our problem is the step before, which industry calls product development and order taking, and there the car plant is the wrong teacher. The right teachers are Toyota's development system (not its production system), the trades that fit one-off things to people (tailors, orthodontists, kitchen and house makers), and the literature on why mass customization is hard. They agree on four moves: do not ask the customer to specify; narrow what can be ordered; measure and show instead of asking; and keep what was learned from the last customer of the same kind.

The five changes, in the order in which they would move our numbers. All five are the assistant's proposals.

| # | Change | Mechanism in industry | Evidence | Our failure it attacks | Confidence |
| --- | --- | --- | --- | --- | --- |
| 1 | **A refusal is a special characteristic.** Every business refusal or limit lives in one closed table (who it binds, the client's own sentence, on or off). No sentence, no refusal: it ships as a switch that is off. A limit binds customers only, unless the client's sentence names staff. In use, a refusal tells the owner which rule stopped whom, and the owner turns it off with one touch | FMEA: when a defect cannot be detected, lower how often it occurs and how much it costs. Shingo's source inspection: check the conditions before the work, not the product after. Zipkin: the adjustable seat beat the customized seat | Zipkin (read in part); Shingo through Grout and Downs (read in part); our own seven failed detections | The unasked-for refusal (90% to 25%) and the limit for customers put on staff | Medium. Untested. A page of house rules has failed before (E38) |
| 2 | **Build twice and read the difference.** Two builds of one order differ exactly where the order is silent. A machine replays the same calls on both and lists where they answer differently; only those points go to the client, as cases | Set-based engineering: Toyota carries several designs and narrows late, and still finishes first | Sobek, Ward and Liker (read in part) | "Building twice gives different results"; one omission that costs 17 tests; refusals the builder adds by itself (E65) | Medium. The idea is an inference; nobody has measured it |
| 3 | **A fitting, not a questionnaire.** The client does a few of their own daily tasks on the running application and is shown people being turned away, as cases. Two or three short fittings | The fourth kind of elicitation, "reactions to prototypes"; tailors make two or three fittings; orthodontists show the planned result before making anything | Zipkin, bespoke tailoring, clear aligners (read in part); Boehm's experiment (snippet); our E52 and E53 | 80 questions; "asking hardens the rules" (E67); clients who approve a hundred look-alike lines (E65, E71) | Medium for direction, low for size. Needs a real person |
| 4 | **Needs accumulate over customers, not inside one interview.** Keep one file per kind of business (needs, usual decisions, switches). The third gym starts from the first two, as questions and switches that are off, never as rules | Voice of the customer: "Rarely will any given customer enunciate every need. Needs accumulate over customers"; about ten interviews give 90% of the needs of a product. Toyota's engineering checklists | MIT Sloan note on Griffin and Hauser (read in part); Sobek, Ward and Liker (read in part); ReqElicitGym (read in part) | The ceiling of 77% on any single interview | Medium. Our E29 found that whole flows do not run out, which is a warning |
| 5 | **Measure a process, not a contest.** Report how many servers collapse and the root of each, not only a mean. Measure once how much two builds of one order differ. Stop changing the line on trials that cannot see the change. Qualify the exam and the simulated client as gauges | Shewhart and Deming: tell assignable causes from chance, and do not "tamper" | Tampering (read in part); earlier notes on SPC and gauge studies | Seven trials of four to ten servers decided by means; five corrections of exam material after the fact | High that we are doing it wrong; medium on how much it frees |

## 2. Findings by question

### 2.1 From a vague wish to something buildable

| Claim | Source | Read |
| --- | --- | --- |
| Mass customization needs three capabilities, and the first, elicitation, "is hard. Customers often have trouble deciding what they want and then communicating" it. There are four kinds of elicited information: identity, **choices from menus, physical measurements, and reactions to prototypes** | Zipkin, [The Limits of Mass Customization](https://sloanreview.mit.edu/article/the-limits-of-mass-customization/), MIT Sloan Management Review, 2001 | In part (most of it) |
| A configurable product can replace customization: Toyota tried a seat-measuring device and "it never happened. Instead, adjustable seats developed rapidly" | Same | In part |
| Demand for customization is limited to "a few attributes of a few products" where preferences differ sharply and are easy to discern | Same | In part |
| An experiential interview "is not a series of questions". The interviewer asks for a real episode in detail and says "tell me more". "Rarely will any given customer enunciate every need. Needs accumulate over customers" | [MIT Sloan courseware note on the voice of the customer](https://ocw.mit.edu/courses/15-810-marketing-management-analytics-frameworks-and-applications-fall-2015/2ddfdbcc07a04fc5638cc8ce346dca01_MIT15_810F15_Voice.pdf), which reports Griffin and Hauser 1993 | In part |
| About ten one-hour interviews, or seven two-hour focus groups, found 90% of the needs for a piece of office equipment; "usually twenty interviews are sufficient for each distinct segment". These are interviews with different customers of one product | Same | In part |
| Needs sorted by customers describe use; needs sorted by the team describe how the thing is built, and the first was "much better" in every comparison the consultancy made | Same | In part |
| Kano: "must-be" needs are "taken for granted"; the customer is neutral when they are met and very dissatisfied when not. Delighters "are often unspoken". **Reverse** quality: a high degree of achievement that dissatisfies. The questionnaire asks each feature twice: how do you feel if it is there, and if it is not | [Kano model, Wikipedia](https://en.wikipedia.org/wiki/Kano_model) | In part. Kano's 1984 paper is in Japanese and was not opened |
| Toyota "considers a broader range of possible designs and delays certain decisions longer than other automotive companies do", yet develops faster. It keeps at least two full-scale models in parallel. Each function keeps an **engineering checklist** of what is feasible, and a design inside it is accepted without argument. The chief engineer is "totally responsible" for the vehicle from concept to launch and controls the narrowing | Sobek, Ward and Liker, [Toyota's Principles of Set-Based Concurrent Engineering](https://sloanreview.mit.edu/article/toyotas-principles-of-setbased-concurrent-engineering/), 1999 | In part |
| Genchi genbutsu: to understand a situation, observe it where the work happens | [Wikipedia](https://en.wikipedia.org/wiki/Genchi_Genbutsu) | In part. The story of the Sienna chief engineer driving across North America was seen only in a snippet, and so was the "concept paper" |
| Contextual inquiry, the same idea in software: about two hours, one person, at their workplace, watching the work and asking about it, plus "detailed re-tellings of specific past events" | [Wikipedia](https://en.wikipedia.org/wiki/Contextual_inquiry) | In part |
| Film: previsualization lets the director try staging "without incurring actual production costs"; advertisers used animatics to sell and to guide production | [Wikipedia](https://en.wikipedia.org/wiki/Previsualization) | In part |
| A bespoke garment takes "2-3 fittings"; made-to-measure alters a standard block pattern instead of drafting from nothing | [Bespoke tailoring, Wikipedia](https://en.wikipedia.org/wiki/Bespoke_tailoring) | In part |
| Prototyping against specifying, seven student teams, one product: about 40% less code and 45% less effort with prototypes, easier to use, somewhat less robust | Boehm, Gray and Seewaldt, IEEE TSE 1984 | Snippet |
| The best of seven language models uncovered 32% of a simulated user's implicit requirements; all "elicit less than half", and the useful questions come late in the talk | [ReqElicitGym, arXiv 2602.18306](https://arxiv.org/abs/2602.18306), 2026 | In part |

**What they do with what the customer does not know that they did not say.** Nobody solves it by asking better. They use four devices. They **observe** an episode instead of asking for rules (voice of the customer, genchi genbutsu). They **know it already** from earlier customers of the same kind, so the customer is never asked (must-be quality, checklists, the block pattern). They **show a cheap trial** and watch the reaction (fittings, clay models, previsualization). They **leave it adjustable** after delivery (the seat). Not opened, so not claimed: the House of Quality article, the jobs-to-be-done article, architects' briefing (the three sites refuse automated reading), and surgery beyond the checklist.

Our numbers agree with these sources. ReqElicitGym's 32% and our 41% for asking the agent directly are the same finding. E52 and E53 (showing what was built gave more than a 38-round interview) are the fitting. E67's "asking hardens the rules" is why the experiential interview forbids a series of questions: a question of the form "can they do it if...?" is a leading question.

### 2.2 Stopping a defect where it is born

| Claim | Source | Read |
| --- | --- | --- |
| Shingo's three inspections: judgment (sorting bad from good after the fact, which he cautioned against), informative (feeding results back), and **source inspection**, which "determines 'before the fact' whether the conditions necessary for high-quality production exist". The device often prevents production until they exist | Grout and Downs, [tutorial on mistake-proofing](https://mistakeproofing.com/a-brief-tutorial-on-mistake-proofing-poka-yoke-and-zqc/) | In part. Shingo's book was not opened |
| Human inspection misses. "Error rates of 20% to 30% are frequently quoted" across inspection tasks; "100% inspection does not alleviate the problem"; detection "could deteriorate up to 40% in 30 minutes"; more detection is bought with more false alarms | See, [Visual Inspection: A Review of the Literature](https://www.osti.gov/servlets/purl/1055636), Sandia report SAND2012-8590 | In part |
| Deming's third point: "Cease dependence on inspection to achieve quality" | [Wikipedia](https://en.wikipedia.org/wiki/W._Edwards_Deming) | In part |
| Jidoka: the machine detects the abnormality and stops, or the operator pulls the cord, and the board lights up, so that people "need only respond when there is an abnormality". Toyota adds that skill is found "through manual work" first and then put on the line | [Toyota, production system](https://global.toyota/en/company/vision-and-philosophy/production-system/) | In part |
| PPAP: before volume production the supplier submits sample parts from the real process and the customer signs. Its 18 elements include customer engineering approval, sample production parts and a master sample signed by both | [Wikipedia](https://en.wikipedia.org/wiki/Production_part_approval_process) | In part. The AIAG manual is not free and was not opened |
| First-article inspection checks the first piece of a new or changed process against the drawing | [Wikipedia](https://en.wikipedia.org/wiki/First_article_inspection) | In part |
| Tampering: adjusting a process "on the basis of outcomes which are within the expected range of variability" increases the share of bad output | [Wikipedia](https://en.wikipedia.org/wiki/Tampering_(quality_control)) | In part |
| Toyota's four rules: all work specified in content, sequence, timing and outcome | Spear and Bowen, HBR 1999 | Snippet; the site refuses automated reading |

**Which one attacks "a refusal that nobody asked for"?** Inspection of any kind does not, and the Sandia review says why our seven attempts failed. Reading a list of forty to a hundred lines to find the one wrong refusal is a visual inspection for a rare defect among look-alikes. Trained people miss 20 to 30% of defects in such tasks and get worse within half an hour. In E65 the client passed 8 of 117 and 4 of 101 wrong lines, and in E71 one client answered "ok" to each part. That is the expected result, with a person or a model.

What industry does when detection fails is in the logic of FMEA (how severe, how often, how detectable; the page on FMEA was downloaded but the claim here rests on general knowledge): lower occurrence at the source and lower severity by design.

- **Occurrence, at the source.** In our line the refusal is born in four places: the order taker supposes it (E70), a question invites a "no" (E67), the order drops whom a limit binds (E68), and the builder is prudent (E65). A source inspection is a condition on the form: a refusal cannot enter the order without the people it binds and the client's sentence. This differs from what we tried, which was reading the finished order to look for the bad line.
- **Severity, by design.** A wrong refusal costs 47 to 67 tests because it is welded into the code and sits before everything else. As a named switch that the owner sees and turns off, it costs one touch. This is Zipkin's adjustable seat.
- **Andon in use.** Each time the application turns somebody away, it counts it, and the owner's first screen says which rule turned away how many people this week. The defect shows itself where it is born. We have nothing like it.

**Is the variation between two builds common cause?** *Inference.* It cannot be answered yet, and that is the finding: we have never built one order ten times, so we have no limits to judge a point against. What the reports suggest is two things mixed. Differences of a few tests look like common-cause variation of a process whose input leaves decisions open; the remedy is on the system (the order or a standard says it), not on the build. A fall to 25% is an assignable cause with a name, and averaging it into a mean of six hides both. Changing the interview after each trial of four to six pairs, when chance alone moves a server by several tests, is what Deming called tampering.

### 2.3 Flow: what makes sense for an operator that costs cents and forgets

| Idea | Verdict | Why (inference, except where a source is named) |
| --- | --- | --- |
| Bottleneck (theory of constraints) | **Keep. It is the main one** | The constraint is the order, not the build. The steps say to get the most from the constraint and subordinate the rest. Every dollar on stations after the build was spent off the constraint: E49 and E71 gave nothing |
| Jigs and fixtures | Keep | A form with closed slots, the finished screen pieces, a chassis: they hold the work so the operator cannot place it wrong. E45 supports the screens |
| Standardized work | Keep, and it matters more than at Toyota | The operator forgets everything, so the standard is the only memory. Kaizen cannot live in the operator; it lives in the request, the checklist and the machine |
| Rolled yield | Keep | Already in [the factory page](../../docs/factory.md). It explains E40: more stations, lower yield |
| Set-based work, several builds | Keep. New for us | Toyota pays clay models to keep options open. We pay 30 cents |
| First-piece approval | Keep | The fitting |
| Takt, line balancing | Cargo cult | They match a steady rate of demand to limited people. We have no rate and no scarce operator |
| One-piece flow, WIP limits, pull | Cargo cult inside one application | Inventory costs nothing here. The one real meaning: do not build in batches before the client has seen anything |
| SMED | Cargo cult | Changeover is zero; a session starts clean |
| Interchangeable parts and tolerances | Mostly does not transfer | Copies of code are identical. Variation is in the context, as the industries study already said |
| Andon pulled by the operator | Weak | A model seldom knows it is wrong. In 1,600 traces of multi-agent systems, agents went on with wrong assumptions instead of asking, and verifiers made "only superficial checks" ([MAST, arXiv 2503.13657](https://arxiv.org/abs/2503.13657), read in part). The stop has to come from a machine or from use |

### 2.4 Who tried to make software this way

| Who | What happened | Why it stopped or stayed small | Still true with today's models? | Read |
| --- | --- | --- | --- | --- |
| Japanese software factories (Hitachi 1969; NEC, Toshiba, Fujitsu 1976-77) | Cusumano describes six phases, from organization to standard tools to "incremental product / variety improvement". A 1990 comparison of 40 systems reportedly found Japanese reuse at least twice the American, and reuse helped productivity "when designs and code are not changed much" | They worked on families of similar, semi-custom systems. The method is process discipline for repeating a domain, not a way to build an unknown thing | **Yes.** It matches E18: a part that is edited loses | [Software factory, Wikipedia](https://en.wikipedia.org/wiki/Software_factory) in part; Cusumano's papers snippet only (the archive refuses automated reading) |
| Software product lines | Reported: Cummins from about a year to about a week per product, Nokia from 5 to 25-30 products a year | High investment before the first product; pays only inside one stable family | Partly. Writing the family costs less now; knowing the family does not | Snippet. Figures are as retold by others |
| Microsoft Software Factories (2004 on) | A set of guidance packages for Visual Studio 2008 and 2010 | Tied to one vendor's tools; the releases seen on the page are dated 2006 to 2010 (the page was searched, not read through) | No longer a reason: tools are cheap | [Wikipedia](https://en.wikipedia.org/wiki/Software_factory_(Microsoft_.NET)) in part |
| CASE and MDA | Whittle and colleagues, 450 practitioners: developers "rarely use it to generate whole systems"; they apply it to key parts. Wikipedia's criticisms of MDA: one-way generation called idealistic, vendor lock-in | The model had to say everything, in a language people did not know | **Yes, and we measured it:** E29, 0 of 18 with an order sheet for the whole business | [CASE](https://en.wikipedia.org/wiki/Computer-aided_software_engineering) and [MDA](https://en.wikipedia.org/wiki/Model-driven_architecture) in part; Whittle snippet |
| Low-code | In wide use for internal tools | Doubts about large and critical systems, cost and lock-in | Partly | [Wikipedia](https://en.wikipedia.org/wiki/Low-code_development_platform) in part |
| Builder.ai | Sold "AI" application building; insolvent in May 2025 after reports that the work was done by outsourced engineers and that sales were inflated | The factory was a claim, not a process | A warning about promises, not about method | [Wikipedia](https://en.wikipedia.org/wiki/Builder.ai) in part |
| Multi-agent "software companies" (ChatDev, MetaGPT and others) | Failure rates of 41% to 86.7% across seven systems; 14 failure modes; many come from the design of the organization, not from the model | More stations and more hand-offs make more places to fail | **Yes.** It is our E40 | [MAST](https://arxiv.org/abs/2503.13657) in part |
| Lean software development | A set of principles | No controlled evidence was found in this session | Unknown | [Wikipedia](https://en.wikipedia.org/wiki/Lean_software_development), downloaded, not relied on |

The pattern: each attempt that sealed **the whole product behind a specification** stayed a niche, and each that sealed **a platform for one family** worked inside that family. The reason that no longer holds is the cost of writing. The reason that still holds is that somebody must know what to build, and that knowledge grows by family.

### 2.5 Trades that deliver one-offs to people who cannot specify

| Trade | Mechanism | Evidence | Read |
| --- | --- | --- | --- |
| Clear aligners | Measure, do not ask (a scan). Show the planned result to doctor and patient "for approval or modification before aligners are manufactured". Then plan for correction: independent studies report that the first set achieves about half of the predicted movement (41% in an early study, 50% in 2020) | [Clear aligners, Wikipedia](https://en.wikipedia.org/wiki/Clear_aligners) | Mechanism in part; the accuracy figures are a snippet |
| Tailoring | Bespoke: measure, draft, 2-3 fittings, 2-3 months. Made-to-measure: a standard block altered | [Wikipedia](https://en.wikipedia.org/wiki/Bespoke_tailoring) | In part |
| Japanese prefabricated houses | A modular kit and show homes where staff walk the client through choices on a computer | Search results on Sekisui Heim | Snippet |
| Levi's custom jeans, Andersen windows | Menu, measurement, and trying on a sample garment in the shop | Zipkin | In part |
| Prosthetics, kitchens, ships, aircraft cabins | Not verified in this session | | Not read |

Who does best: the ones that **do not let the customer specify at all**. They offer a bounded space, take measurements, show the result before making it, and expect a correction round. The aligner figure matters for our goal: an industry that scans the customer with a machine still gets half of the plan in the first round and budgets a second. A first-pass goal of 90% from a talk may be the wrong target; the target may be a cheap second pass.

## 3. What we are doing that industry learned not to do

1. **Inspecting at the end, by reading.** E49, E66 and E71 are judgment inspection.
2. **Tampering.** Changing the interview after trials whose difference was inside the noise.
3. **Asking closed questions.** The sheet of 80 is "a series of questions", and E67 saw it harden the rules.
4. **Engineering to order every time.** Each business starts from nothing; nothing learned from one gym reaches the next.
5. **Point-based design.** One order, one build, then repair.
6. **Using a gauge that was never qualified.** E65, E67 (twice), E68 and E70 each found the exam or the client's file at fault afterwards.
7. **Averaging over assignable causes.** A mean of 77% describes no server: most are near 90% and a few near 25%.
8. **Automating before doing it by hand.** No real person has gone through the line, and Toyota's own page says the skill comes from manual work first.
9. **Stations for their own sake.** E40 and the MAST data say the same.

## 4. What does not transfer, and the argument against the philosophy

- **Construction is free; the design is the product.** Fowler, following Reeves: "In software: construction is so cheap as to be free", all the effort is design, and "we should be very wary of the traditional engineering metaphor" ([The New Methodology](https://martinfowler.com/articles/newMethodology.html), read in part). Our data are the strongest confirmation there is: 30 cents and 95 to 100%.
- **Lean outside the plant has weak evidence.** A systematic review of 22 studies in healthcare found "no statistically significant association with patient satisfaction and health outcomes", a negative association with costs and worker satisfaction, and concluded that "the evidence to date simply does not support" the claim of quality gains ([Moraros, Lemstra and Nwankwo, 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC4833201), abstract and conclusion read).
- **So, plainly:** the image of a car line, with many stations and parts moving along, is wrong for the part of the work that is failing, and our experiments have said so three times (E29, E40, E49). "Common code is not written from scratch" is defensible for the platform, for security and recall. It has not yet shown a gain in correct applications or in cost (E33 undecidable, E32 found a shared fault in 18 of 18). Nothing read here proves that it will. What the reading supports is narrower: **common knowledge should not be asked from scratch.** The factory worth building first is a factory of orders, by kind of business, with a platform under it.
- **Where the contrarian view goes too far.** The same sources show that discipline at the source, checklists, prototypes and families work. The philosophy survives as a platform plus a trade file. It does not survive as an assembly line.

## 5. The line redesigned

**Proposed by the assistant.** One builder, few stations, two machines that are new.

| # | Station | In | Out | Who | How a defect is stopped | Measured | State |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | **Trade file** (outside the line) | Orders and corrections of earlier clients of the same kind | Needs, usual decisions, and switches that are off | A machine merges; Opus or a person admits | Nothing enters as a rule, only as a question or a switch | Share of a new order that the file already had | Missing |
| 1 | **Door** | An idea | One page: who the people are, what a day looks like, in the client's words | Haiku, with a person | Read back in ten lines. Episodes ("tell me about yesterday"), not rules | Minutes and words of the client | Have (`person.mjs`); change the questions |
| 2 | **Order** | The page, the trade file | The order, with one closed table of refusals and limits | Haiku fills; a **machine** checks | A row without the people it binds and the client's sentence does not enter; it becomes a switch that is off. Staff are not bound unless named | Refusals without a source | Have the order; the table and the check are missing |
| 3 | **Build, twice** | The order, the platform | Two servers and screens | Haiku, one session each | The platform parts arrive closed and are not edited | Cost; what differs | Have one build (E49) and the screen pieces (E45) |
| 4 | **Difference and walk** | Two builds, the order | A short list of cases: where the builds differ, and every person turned away on a path the order allows | **Machine** | A refusal that is not in the table goes back to the builder | Divergences per order; refusals outside the table | Missing. The replay machine of E55 is half of it |
| 5 | **Fitting** | One build, the cases | Marks; switches turned | The client, 20 minutes; Haiku corrects; the replay machine guards | The client does their own tasks and sees the cases. A switch is turned by a machine, with no edit of code | Client minutes; corrections at the second fitting | Have show-and-correct (E52) and the replay (E59); the form changes |
| 6 | **Use** | The application | An owner's screen: rules, switches, and who was turned away by which rule this week | Machine | Andon in use | Wrong refusals found in the first week | Missing |
| 7 | **Learning** | Corrections and switches turned | The trade file, updated | Machine; a person admits | | What repeats across clients | Missing |

**Throw away:** lists of lines read to the client as an inspection (E66, E71), the inspection with a list after the build (E49), sessions by parts (E40), a stronger model asking (E70). **Keep until a fitting beats it:** the sheet of questions, which E68 took. **Keep:** the talk, one builder, the screen pieces, summing up early, the replay machine.

## 6. Experiments

**Proposed by the assistant.** None has run. A complete server is taken as 0.30 dollars.

| # | Trial | Prediction | Rule that proves it wrong | Cost |
| --- | --- | --- | --- | --- |
| X1 | **Refusals as switches, from the source.** Six businesses the line has not seen. Arm A: the line as it is. Arm B: the same talk; the order carries the closed table; the builder puts every business refusal behind a named switch; a machine walks each kind of person through each allowed action in each state and lists who is turned away; the client sees only those cases and says keep or off; a machine turns the switches | No server of arm B under 50%. Mean of B at least 6 points over A | Any server of B falls under 50% by one refusal; or the gain is under 4 points; or more than 2 of 6 lose over 3 points. Known risk: the vet fault was in the order itself, and E70's reader thought a plain case would not show the gym fault, hence "in each state" | About 5 dollars with controls |
| X2 | **Build twice.** The orders of E68 and E69 are built once more; a machine replays one script of calls on both builds and lists the differences. A reader with the exam counts how many tests that flip between builds fall on a listed difference | At least 60% of the flips are on the list, and the list has 15 items or fewer per business | Under 30% of the flips, or more than 40 items | About 4 dollars |
| X3 | **A fitting with a real person.** One to three people with a real small business. A: talk and the 40 questions, then build. B: a talk of 8 rounds, build, then 20 minutes doing their own tasks, marks, correction, a second short fitting. No hidden exam exists for a real business, so the measures are the person's minutes, the corrections still asked for at the last fitting, unwanted refusals met, and which application they choose without knowing which is which | B takes half the person's time or less and is chosen | The person chooses A, or B leaves more corrections. With so few people it describes and does not prove | About 2 dollars and an hour and a half of each person |
| X4 | **How much chance moves a server.** One complete order and one order from a talk, eight builds each | From the complete order the marks stay within about 2 points. From the talk they spread by 5 or more, with at least one build 15 points under the middle | Both are tight: then "chance" in our reports was something else | About 5 dollars |
| X5 | **The third client of a trade.** Three businesses of one kind, written by someone who does not see the line. The third starts from the merged orders of the first two, as questions and switches that are off | At least 8 points over talk and sheet, with under 300 words from the client | Under 5 points; or a rule of an earlier client enters as a refusal and brings the server down | About 3 dollars, plus writing the material |

## 7. What was not read or verified

- **Nothing was read in full.** Pages were downloaded and searched for the passages cited.
- **Not opened, because the site refuses automated reading or was out of reach:** the three Harvard Business Review articles (House of Quality, Decoding the DNA of the Toyota Production System, jobs to be done), the Lean Enterprise Institute, Cusumano's working papers, the building-design guide on programming, von Hippel on toolkits and sticky information, Haug on why configurator projects fail, the product-line Hall of Fame, Whittle's papers. Their claims above are snippets or are absent.
- **No primary text** of Shingo, Ohno, Kano, Akao, Deming, Goldratt, the AIAG manuals, Morgan and Liker, or Cusumano's book.
- **Not researched or not verified:** surgery beyond one page, prosthetics, kitchens, shipbuilding, aircraft interiors, the Toyota concept paper, andon pull counts, and the AI builders of 2026 beyond what the earlier studies hold.
- **All five changes are inference.** None has been measured here, and the assistant has been too optimistic in most forecasts of E65 to E71.
- **About the network.** At the start the session could open only package registries. The agent proposed a personal environment that allows twenty named reading sites, it was approved, and the session used it; a later instruction from the coordinating session said not to change the environment, and nothing further was changed. Hosts that would open the sources that matter most, in order of value: `cacm.acm.org`, `www.mit.edu`, `web.mit.edu`, `splc.net`, `orbit.dtu.dk`, `eprints.lancs.ac.uk`, `apps.dtic.mil`, `academiccommons.columbia.edu`, `pubmed.ncbi.nlm.nih.gov`, `www.ahrq.gov`, `pressroom.toyota.com`, `mediatum.ub.tum.de`, `www.itl.nist.gov`, `ieeexplore.ieee.org`, `www.nejm.org`. Three hosts that were allowed still refuse automated reading: `hbr.org`, `core.ac.uk` and the file server of `dspace.mit.edu`.

## 8. Correction of 2026-12-28, by the assistant that asked for the study

The study says that not writing common code from scratch "has not yet shown a gain in correct applications". That is harsher than our own records, and it leaves these out:

- [E18](../../experiments/E18-cost-and-serious-defects/README.md), `booking`: 9 of 11 correct with the pieces against 0 of 11 from scratch. Over its three businesses the pieces lost to the gauge alone.
- [E30](../../experiments/E30-chassis/README.md): 18 of 18 services whole on the chassis against 9 from scratch. The reading of the failures laid the whole gain on one mistake, dates that do not exist.
- [E33](../../experiments/E33-chassis-or-sentence/README.md): 24 of 36 whole on the chassis against 17 of 36 with one sentence, a difference that luck could still give, at 2.4 times the cost. Read afterwards, 5 mistakes of the agents on the chassis against 33.

What holds: a gain wherever the piece fits the business, never yet at a lower cost, and not proved in general. The conclusion of the study for the next step does not change, because what fails today is the order and not the build.
