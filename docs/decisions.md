# Decisions

Three kinds of statement live here, and they must not be confused: what the owner decided, what the assistant recommends, and what is still open.

| Kind | Summary |
| --- | --- |
| Decided by the owner | Research comes first and runs on several stacks. The purpose and the three promises stand as theses under test. The product direction is a production line in a single stack, with the developer's agent as assembler and a gauge in two forms |
| Recommended, not confirmed | Go for the backend. React with Tailwind and shadcn for the frontend. Pieces delivered as copied code with a locked gauge and a hidden suite. An escalation channel. Correctness-first messaging. A new project name. The decision map below |
| Open | Name, model or agent and budget, language, frontend, piece delivery, ownership |

**Who** is one of three values in this document:

- **Owner:** stated by the project owner.
- **Assistant:** proposed by the AI assistant. It is a recommendation until the owner confirms it.
- **Record:** written in the earlier record, [`context.md`](context.md), without naming who decided.

## Decision log

Newest first.

| Date | Decision | Who | Why |
| --- | --- | --- | --- |
| 2026-12-25 | **Proposed, not confirmed:** seal the chassis and not the business. The agent writes the business in code on top of sealed common parts, and what is kept is what the client said and the tests that come from it. The engine that ran a whole business from a sheet is not extended for now | Assistant | [E29](../experiments/E29-idea-to-application/README.md), stage 2: 0 of 18 services whole with the sheet, 10 of 18 from scratch. The correction is in [`factory.md`](factory.md), and its test is [E30](../experiments/E30-chassis/README.md), which it passed on 2026-12-25: 18 of 18 services whole with the chassis, 9 from scratch. Weaker since 2026-12-26: [E32](../experiments/E32-rough-treatment/README.md) finds no gain beyond dates that do not exist. Still undecided after [E33](../experiments/E33-chassis-or-sentence/README.md), the same day: 24 of 36 services whole against 17 of 36 with one sentence, p = 0.07, at 2.4 times the cost. Nothing is built on it for now |
| 2026-12-24 | The goal is the whole assembly line: a person arrives with an idea and gets the application, with infrastructure, backend and frontend, and with help to make the interface in a didactic and pleasant way. **The philosophy does not move:** no more code written from scratch, but very well engineered code, on polished stacks, assembled as in a real industry, with its machines and operators defined. It may evolve and improve | Owner | Statements of the day, translated from Spanish. The machines, posts and stations are the assistant's proposal, in [`factory.md`](factory.md), and their first test in [E29](../experiments/E29-idea-to-application/README.md) |
| 2026-12-24 | Repeat the key tests with Sonnet, with a cap of US$10 in total | Owner | Answer to a question of the assistant. The design is the assistant's, in [E28](../experiments/E28-larger-model/README.md) |
| 2026-12-22 | Run E18, with the gauge arm and Haiku, without asking again | Owner | Answer to the proposal of E18 (135 runs), translated from Spanish: "you got it wrong by asking me, can you do it without telling me? we have a big Claude subscription anyway". The criteria and the design with four arms are the assistant's |
| 2026-12-22 | Focus on users who work with Claude Code and Codex. The model is an adapter behind a port, so a local model stays possible. The data stays local, and the project uses Engram (Gentleman-Programming). What is tested uses open-source technologies, with numbers and with counter-proposals. Test with Haiku and iterate; say it if it does not work | Owner | Statements of the day, translated from Spanish and quoted in [E16](../experiments/E16-agent-pilot/README.md#who-decided-what). E12, E15 and the second stage of E11 wait; they are not discarded. The designs of E16 and [E17](../experiments/E17-brief-pilot/README.md) are the assistant's. **Open source:** Engram, SQLite, PostgreSQL, Next.js, Node and the Codex command line are; Claude Code and Haiku are not, and stand here for the agent the user brings |
| 2026-11-29 | Five decisions, approved as one package. (1) Rewrite E12 as a freedom ladder for T27, first with the 7B: four arms, `kit-bare`, `kit-rule`, `kit-frame` and `kit-params`, one call per run, 200 runs. (2) Run T25 as a new record, [E14](../experiments/E14-engine/README.md): the design of E04 with only the model changed, candidate Qwen3.5 9B in 4 bits, local, 100 runs, on the frozen instrument of E04, after a load check and an exploratory campaign. (3) Turn E11 into two stages: stage 1 is rule coverage of the gauges, with no model and no criterion; stage 2 is the replay of T26, unchanged. (4) Park E05, E06, E07, E08, E09, E10, E13 and the amendment to G1 until E12, E14 and E11 report. (5) Write a publication from data that already exists (a draft; the owner publishes). The order of work: E14 first, E11 stage 1 in parallel, E12 after the campaign of E14 | Owner, on a proposal of the assistant | The assistant read the E04 answers on 2026-11-29 and proposed the package. The owner approved it, translated from Spanish: "go, let's go with that package". The owner's words on items 1 to 3 are in the records of [E12](../experiments/E12-piece-knowledge/README.md), [E14](../experiments/E14-engine/README.md) and [E11](../experiments/E11-gauge-replay/README.md). On item 4 the owner said, translated: "Park E05 to E10, E13 and the amendment to G1 until these three report. There are nine proposed experiments that have not run and that is noise." Every design detail inside E12, E11 and E14 is still a proposal of the assistant, and no criterion is set. The owner has not confirmed the criteria of T25 or T27. Nothing has run. The load check of the model has not been done. This decision replaces the row below for where the newer model enters: it enters as E14, and it is no longer a block of E12 |
| 2026-11-29 | Try a newer local model of about the same size before a paid one. It enters as a second block of the experiment of T27 ([E12](../experiments/E12-piece-knowledge/README.md)). A cloud model is left for a second round, with its cost estimated first | Owner, on a proposal of the assistant | A reader of the article suggested Qwen3.5, which has no 7B and has a 4B and a 9B that run locally. The assistant checked those facts in public sources on 2026-11-29 and asked whether to try that model first, inside the experiment of the second thesis. The owner answered, translated: "double check and go on with today's work". Nothing has run. Whether the 9B loads on the machine and whether it writes better code than the model of E04 are not checked. E12 does not test T25. Changed later the same day: the model now enters through E14, see the row above |
| 2026-11-22 | After the E04 verdicts, state three theses for what comes next, and their order: the engine (T25), the piece carries the knowledge (T27) and the full line (T28). The stations first, the line second | Owner | Stated in the article of 2026-11-22, each with its data, its test and what would refute it. The owner's words are in [`theses.md`](theses.md#the-three-theses-of-2026-11-22). T27 and T28 were registered on 2026-11-29; the design of [E12](../experiments/E12-piece-knowledge/README.md) and the outline of [E13](../experiments/E13-full-line/README.md) are proposals of the assistant that the owner has not confirmed |
| 2026-11-22 | After the E04 verdicts, name two theses for what comes next: a more capable model (T25) and one left to the assistant, which proposed T26 (a gauge written independently, tested by replaying the E04 answers, [E11](../experiments/E11-gauge-replay/README.md)) | Owner | Statement of direction, in the owner's words, translated: "1: a smarter model is needed (a bigger engine). 2: something that you propose". T25 needs the owner's decision on model and budget, see the open questions below. T26 and E11 are a proposal of the assistant that the owner has not confirmed |
| 2026-11-21 | Add a second approach around the retrieval of components or agent memory, and leave the choice of design to the assistant. The result must come from mathematics and engineering, in a deterministic way | Owner | Statement of direction, in the owner's words: "something like make a rag of components or use engram" and "this works if maths and engeneering throws a good result. you know? like deterministic". The design that follows (P6 and P7, the rule "Deterministic first") is a proposal of the assistant. See [`product.md`](product.md#deterministic-first) |
| 2026-11-17 | Research comes first. Order the thinking with the scientific method and explore several theses on several stacks | Owner | The current goal is evidence from a real benchmark. The research is the means to a real product |
| 2026-11-17 | With those results, decide what can be done. Then test another thesis, or improve along some path and some stack | Owner | Same |
| 2026-11-17 | The purpose and the three promises stand | Owner | They stay as theses under test |
| 2026-11-17 | Everything is kept on `main` | Owner | Not recorded |
| 2026-11-17 | Once the path is clear, run the tests and iterate until something useful comes out | Owner | Not recorded |
| 2026-11-16 | The product is a production line in a single stack. The catalog that is portable across stacks is dropped | Owner | See [Single stack and the three promises](#single-stack-and-the-three-promises) |
| 2026-11-16 | The developer's agent is the assembler. Integration goes through a CLI first and MCP later | Owner | The agent is the robotic arm, and the developer already has one (Claude Code, Codex, OpenCode, Pi) |
| 2026-11-16 | The gauge has two forms: the catalog gauge and the business gauge | Owner | Generic parts come with ready gauges. Business-core rules are talked through with the LLM and approved, possibly by a non-technical person |
| 2026-11-16 | T4 and T5 are replaced, and T14 to T19 are added | Record | Follows from the single-stack direction. See [`theses.md`](theses.md) |
| 2026-11-16 | Round 3 (now E04) is still valid and runs first | Record | The verification layer is the part the research found free, and it does not depend on the framework |
| 2026-11-11 | Round 2 (T8 to T10) is discarded without running | Record | The no-model controls showed that T8 cannot fail and T9 divides by zero |
| 2026-11-11 | The gauge is tested at slot level (Round 3, now E04) | Record | The 7B scored zero on the whole task in 34 runs, so it cannot serve as the instrument for the whole task. The owner approved the assistant's proposal on 2026-11-11 ([E03](../experiments/E03-exploratory-loop-fixes/README.md#7-what-changes)) |
| 2026-11-09 | Assembly is done by the tool, deterministically. Each piece carries, besides the contract and the tests, an adapter per stack (routes, migrations, registration) that is installed without going through the model. The model only fills the gaps that have a contract. The gauge is within the assembler's reach during the work, not only at the end | Record | In the pilot the model failed when asked to fabricate the whole service, and failed at mounting when the piece was installed |
| 2026-11-09 | The criteria of T1 to T4 are fixed before the pilot runs | Record | A criterion is written before the run it judges |
| By 2026-11-08 | Validate with an experiment before building | Record | If the pieces do not beat giving the agent documentation, the product has no reason to exist |
| By 2026-11-08 | The primary comparison is `of-spec` against `tests` | Record | It isolates the value of the piece from the value of having public tests as feedback |
| By 2026-11-08 | The experiment covers four stacks: Next.js (primary) plus Django, Spring Boot and Laravel | Record | To test that the contract and the tests work in legacy stacks. Replaced on 2026-11-16: Django stays in the bench as the comparison arm. Since 2026-11-17 the stack is an experimental factor again |
| By 2026-11-08 | The license is Apache 2.0 | Record | Explicit patent grant. Open for real |
| By 2026-11-08 | The repository is in English, with a README in Spanish | Record | More technical reach without ceasing to speak to Latin America |
| By 2026-11-08 | Architecture: catalog, assembler, MCP and verifier | Record | It fits the agents developers already use |

## Single stack and the three promises

### Why multi-stack was dropped on 2026-11-16

The record gives three reasons and one cost.

- **The cost was in the mounting.** The pilot failed at plugging the piece into the framework, and the decision of 2026-11-09 already required an adapter per piece and per stack.
- **The gauge did travel.** The reference passes 59 of 59 in the four stacks, and the no-model controls give identical results in Next.js and Django.
- **Without a standard stack there are no interchangeable pieces.** Each piece is filed until it fits, which is the workshop.
- **What is lost:** promise 3 (any stack, including legacy). It also takes up again, in part, a discarded idea: the single stack.

### What the owner said on 2026-11-17

Research comes first, on several stacks, and the three promises stand. That statement neither withdraws nor repeats the single-stack direction.

### How the two fit together

[`method.md`](method.md#stacks) treats the stack as an experimental factor, not a product decision, and chooses the product stack from the results. This document set follows that:

- The single-stack line is the product direction, held as a hypothesis.
- Promise 3 stays a thesis. T20 tests whether the line's advantage depends on the stack.
- T21 tests whether a purpose-built stack adds anything. It runs only if T14 is supported.

Whether the product ends up in one stack or in several is settled by the [decision map](#decision-map), not here.

### A note that is not an owner decision

The earlier record carries a note dated 2026-11-16: "promise 3 (any stack) is retired and promise 1 (fewer tokens) becomes secondary". The owner did not decide that. On 2026-11-17 the owner confirmed that the three promises stand. The evidence behind the note is kept as risk:

| Affects | Risk | Evidence |
| --- | --- | --- |
| Promise 1, fewer tokens | Aids for agents raise the success rate of weak models while spending more tokens, and almost all the evidence comes from vendors | [`../research/README.md`](../research/README.md) |
| Promise 1, fewer tokens | One published run found a copied kit spending more tokens than writing from scratch. No measurement decides it | [`../research/README.md`](../research/README.md) |
| Promise 3, any stack | The cost sat in the mounting, and every piece needs an adapter per stack. Without a standard stack each piece is filed until it fits | [E01](../experiments/E01-pilot-full-task/README.md) and the decision of 2026-11-09 |
| A purpose-built stack (T21) | Models do worse in less popular frameworks | [`../research/README.md`](../research/README.md) |
| Every result | The measured benefit of aids for agents shrinks with each model generation. A result in favour today may not hold | [`../research/README.md`](../research/README.md) |

## Recommendations not confirmed

The assistant drew these from the competitor research of 2026-11-16. The owner has not confirmed any of them. The evidence, with its sources and numbers, is in [`../research/README.md`](../research/README.md) and in the full report, [`../research/2026-11-competitors/report.es.md`](../research/2026-11-competitors/report.es.md) (in Spanish).

| Topic | What the research found | Recommendation |
| --- | --- | --- |
| Does it already exist | No product was found with a framework, a verified catalog and the developer's agent as assembler. Every pair of those three exists | The combination is free. Its parts are not |
| Closest products | GoFastr, Wasp, Laravel with Boost, and Convex, which has the only populated backend catalog | "AI-first framework" is the most crowded segment |
| What is free | Pieces with tests as a gauge and business questions, and approved examples the agent cannot edit. It does not depend on the framework | Test this first. An incumbent can add it |
| Language | Small models succeed more often in Go than in Rust. With large models there is no stable winner. Go has an official Stripe SDK and mature queues and migrations | Go for the backend |
| One language | Nothing in Go or Rust comes close to React with Tailwind and shadcn. Encore and Loco leave the frontend to JavaScript. Wasp said in May 2026 that its own language was a mistake. Mobile in Go or Rust renders in a WebView | One stack, not one language. Frontend in React with Tailwind and shadcn, with a generated typed client. Mobile consumes the same contract |
| New framework | Models do worse in less popular frameworks | The stack must be thin and use libraries the models already know |
| Copied or sealed piece | As a dependency a piece is hard to customize. Copied, it is almost never updated. Phoenix, Rails 8 and Laravel moved to code owned by the developer | Deliver the piece as copied code, with a locked gauge and a hidden suite. No measurement decides it, so it is measured in the bench |
| Tests as a gauge | Tests written by the same model after the code detect fewer faults than tests written by someone else. Read-only tests stop editing, not coding to the examples. An escalation channel reduced cheating | A gauge written by someone else, a hidden suite besides the examples, and a channel so the agent can stop the line instead of forcing the gauge |
| Business approver | In a minority of surveyed teams the business defines the examples. Nobody has measured the whole chain | The first user is a developer. The business person chooses among options with numbers |
| Tokens | See the risks to promise 1 above | The main promise is correctness and guarantees, not "fewer tokens" |
| Name | Five earlier uses of the name: Openfabric AI (crypto and AI), Open Fabric (payments, Singapore), OpenFabrics Alliance, an IETF draft and OpenFABR | Change the name before launch |
| Gap | No paired benchmark of assembling against writing from scratch was found | The project's own bench fills it and can be published by itself |

Two limits of that research apply to every row:

- The search was in English and does not see closed products. It says "not found", not "does not exist".
- Several figures come from a vendor or from a single run. The report marks which.

Three more recommendations come from the assistant on 2026-11-17 and are also unconfirmed: the revision of T15, the new theses T20 and T21, and the [decision map](#decision-map).

### Counter-proposals after E16 and E17 (2026-12-22)

**Proposed by the assistant. Not confirmed by the owner.** They come from [E16](../experiments/E16-agent-pilot/README.md), [E17](../experiments/E17-brief-pilot/README.md) and the research of December. Those runs are exploratory: they justify experiments, not verdicts.

| Today the project says | Counter-proposal | Why |
| --- | --- | --- |
| The main promise is correctness | **Promise less cost and less time first.** Correctness is a promise only for pieces that passed a hard admission | `line` cost 37 to 59% of writing from scratch in every comparison of five runs. It was not more correct until the piece was corrected |
| A piece is verified when it passes its tests | **A piece is admitted by judges that are not its author,** and the admission has a price that is published | The piece passed 61 of 61 and had five defects, one serious. The agent trusts what the catalog calls verified |
| Pieces are copied code, almost never updated | **The catalog must be able to recall.** Each install records the piece and its version, and a correction reaches the projects that have it | One serious defect was in 14 of 20 services, with E16. Copied and forgotten, it stays there |
| The catalog is the product and the gauge comes with it | **Test the gauge alone (T15) before building the catalog** | Every defect, of the piece and of the agent, was found by an independent judge. The services from scratch need it as much |
| The piece carries what the agent does not know | **The agent knows the risks and fails in the detail** | A list of risks changed nothing. Four of ten services from scratch had a serious defect, in code written on purpose against that risk |
| Engram as memory of the line | **Engram as a store, yes; as a way to be more correct, only after measuring** | It kept and returned the pieces without a failure in 27 runs of `line`. Whether memory helps the agent is not measured here, and the papers found say that it seldom does (read in search results, not at the source) |

## Discarded ideas

| Idea | Why it was discarded | Later |
| --- | --- | --- |
| A compiler in Go with its own runtime (a first spec draft). It generated an app in a single stack | Replaced by the assemblable catalog, which works inside the developer's project and in the developer's stack | Taken up again in part on 2026-11-16: the single stack returns, without a compiler or a runtime of its own |
| A product only for fintech | The pieces are generic. Fintech is one vertical among several | None |
| Promising a one-shot build of any software | It cannot be sustained. The message is that the boring and dangerous part comes out verified and the gaps stay explicit | None |
| Round 2 as written (T8 to T10) | Its criteria could not be read. See [`theses.md`](theses.md#why-t8-to-t10-were-discarded) | The slot design of E04 replaced it |

## Open questions

| Question | What is known | What it waits for |
| --- | --- | --- |
| Name | Reviewed on 2026-11-16. There are five earlier uses, two of them in AI and in payments (Openfabric AI and Open Fabric). The assistant recommends a new name before launch | The owner chooses one |
| Model or agent, and budget | The 7B does not work as the instrument for the whole task. The only machine available is a local RTX 2070 with 8 GB, which loads nothing bigger than the 7B. Runs with a real agent cost money. Since 2026-11-29 there is a local candidate that costs nothing: Qwen3.5 9B in 4 bits, listed at 6 to 6.5 GB against the 4.7 GB of the 7B. Whether it loads on this machine is not checked. [E14](../experiments/E14-engine/README.md) tests this local candidate first, after a load check; a cloud model waits for its result | The owner decides the model and the budget. It blocks the "Later" items of the [roadmap](roadmap.md#later) and the full E05 (T15 and T16 included). The E05 local variant with the 7B does not wait for it |
| Language | The owner said Go or Rust. The assistant recommends Go | T21 and the owner |
| Frontend | The owner asked for a good-looking frontend. The assistant recommends React with Tailwind and shadcn | The owner. T7 covers the gauge in the frontend |
| Piece delivery | Copied code or sealed dependency. The owner described vertical packages installed like `npx`. The record of the same day models verticals as blueprints over one catalog, not separate packages | A secondary comparison in the bench (copied against sealed) and the owner |
| First user and approver | The owner said the approver of the business gauge may be non-technical, for example a CEO. The assistant recommends a developer as the first user, with the business person choosing among options with numbers | The owner. T17 uses a simulated client and says nothing about a real business person |
| Ownership | It must be defined whose project this is before it gets traction | The owner |
| First stack with ready code | Next.js by default. To be confirmed with the real projects where it will be used | The owner, informed by T20 and T21 |
| Criteria of T6 and T7 | Each is fixed before its test is designed. T1 to T4 were fixed on 2026-11-09. T5 was replaced by T17 | The design of each experiment |
| Criteria of T11 to T21 | The criteria of T11 to T17 and T20 are proposed and unconfirmed. T18, T19 and T21 have no criterion yet | The owner confirms each one before it is preregistered |

On 2026-11-16 the confirmation of language, frontend, piece delivery, agent and budget was "phase 0", the first step of the plan. In the roadmap proposed on 2026-11-17 only the model and the budget block research work. The other three wait for verdicts.

## What E86 decides (proposed, 2026-12-30)

Proposed by the assistant on the day that the owner asked to end in something that a decision can be taken from. Written before [E86](../experiments/E86-three-ways-to-one-application/README.md) had any answer. It is a recommendation until the owner confirms it.

| What E86 says | What the assistant will recommend |
| --- | --- |
| The line beats asking directly, and the stations add to the kit | Go on with the line as it is, and take it to the owner's four applications. The next trial is a business that it has not seen |
| The kit beats asking directly, and the line does not add to the kit | **The product is the kit**: the door that takes the order, the finished pieces with their notices, and the gate, for the agent that the person already has. It is what the owner decided on 2026-11-16. The stations stop being built as product; the ones that proved something stay as checks that the gate can run |
| Neither beats asking directly | Stop building the line and the kit. What stays is what was measured by itself: the talk before building (E65) and the pieces (E45, E50). The question goes back to the owner with these numbers |
| A line of the rule is not decided | That line alone is tried again on a business that the line has not seen, and nothing is built meanwhile on what hangs from it |

**What E86 said (2026-12-30).** The kit beats asking directly (36 and 39 points, 15 asked) and so does the line (49). The line against the kit is not decided: 14 and 10 points, 10 asked, inside the band of 5. So the table gives two rows at once, and the assistant recommends, without the owner having confirmed it:

1. **The kit is the base of the product, and that part is not waiting for anything.** The door that takes the order, the finished pieces with their notices and the gate, for the agent that the person already has: 0.45 dollars and an hour for 75 to 78 of 100, against 39 without them. It is the owner's decision of 2026-11-16, now with a number on a large application.
2. **The stations from the server to the finish stop being built as product.** One agent with the kit came out above them for half the money.
3. **The table of what can go wrong and the second pass are the stations that earned something**, seven of the eleven looks of the advantage, and above all in money: 1 cause and 1 serious thing against 3 and 5. They are tried next inside the kit, run by the person's agent, on a business that the line has not seen. The owner asked on the same day for a form between the two, "a kit with stations"; this is the assistant's reading of it.
4. **Nothing is ready to hand to a business.** The best version has 7 causes in the list and 7 serious things apart. The gate that the product needs is that number at zero for money and for who may do what.

**What E87 said (2026-12-31).** [E87](../experiments/E87-the-table-inside-the-kit/README.md) tried point 3 on a business that nothing here had seen, with a rule and two tables of recommendations written beforehand. The tables give "the product is the kit with a conductor" (the dealt-out table beats the kit by 15 points; the table handed whole to the person's agent does not, 2 and 3; nor does it with a gate that does not let go, 3 and 5), and the rule's last clause takes that win away: the dealt-out version has more serious things outside the list than the kit, six of its own. So nothing won, and the assistant recommends, without the owner having confirmed it:

1. **Point 1 stands with a smaller number.** The kit is still the base, and on a new business it gives 48 of 100, not 75. What it does not carry to a new business is ordinary use (40 of 100) and screens for what the server already does.
2. **Point 3 is answered: no.** The table and the second pass do not work inside the kit when the person's agent runs them, with or without a gate that insists. Nothing is built as product on them.
3. **The conductor is not the product either, as it is.** It adds 15 points for 1.71 dollars and eight and a half hours, and what it adds comes with faults of money and of who may do what.
4. **What the product lacks is a judge that the builder does not write.** Every gate since E82 ran proofs written by the session that built the thing, and those proofs say little of what a person sees (24 of 54 when they try less than asked, against 19 of 56 with no proof at all). The only judge here that no version could satisfy with less is the list of looks written from the order by somebody who sees no application. The next trial puts that inside the kit.
5. **Point 4 stands, further away**: the best version is 27 points and 13 serious things of money or of who may do what from something that can be handed to a business.

**What E88 said (2026-12-31).** [E88](../experiments/E88-who-proves-is-not-who-builds/README.md) tried point 4 above, with its rule and its table of recommendations written before anything was built. The table gives "a judge that is not the builder is worth what the proofs were worth; they are chosen by hours, dollars and serious things" and "the table alone is dealt out; ordinary use needs something else". Proposed by the assistant, not confirmed by the owner:

1. **Point 4 above was wrong about what was lacking.** A judge that the builder does not write gives 63 and 62 of 100, and the builder's proofs gave 63. It replaces them in the line, because it takes a third of the time and leaves fewer faults of its own. It is not what closes the distance.
2. **What the line adds to the kit is known now, and it is the same by three roads**: 15 to 18 points for about 1.6 dollars. Insisting, proving and judging do not change it.
3. **The distance to 90 is 27 points, and it has three parts** by the looks of E88: twelve looks of things that the money did not reach, eight of things that were reached and are not right (most of them there with a part missing), and two or three that no thing of the table asks for. The first part is money, and the sum gives 70 to 75 with it. The second is the operator and the list.
4. **So the question left for the factory, as it was thought, is one: whether a stronger operator on the same line gets near 90.** If it does, the factory is the kit, the conductor, the judge and a mix of operators, at tens of dollars an application. If it does not, what can be handed over is two thirds of an application with a true list of what is missing, and a person or their agent finishes it. That trial costs more than the owner has allowed.

**What E89 said (2026-12-31).** [E89](../experiments/E89-the-whole-table-once/README.md) tried the first part of point 3 above, with its rule and its table of recommendations written before anything was built. The table gives "the correction stays" (the version with a judge and no correction has three serious things of its own against two, and is 5 and 8 points under) and "the judge only tells". Proposed by the assistant, not confirmed by the owner:

1. **Point 3 above was wrong in its first part.** The twelve looks put down to money were not money: the whole table was built twice and one of them turned. The distance to 90 is 23 to 33 points and it is in fifteen looks that no built version gets, thirteen of which no version of three trials has ever got.
2. **What the rule did not foresee decides more than the rule**: the version with no judge and no correction got 67 and 67, the judged version of E88 65 and 65. The plain conductor is the cheapest way to what this operator gives, and the judge and the correction are not what gives it.
3. **The line with Haiku is measured**: about 65 of 100 on a list that it has not seen, for about 2 dollars and three and a half hours from nothing, with two or three serious things of money of its own that nothing inside sees. More arrangements of the same operator on the same table are not worth trying.
4. **Three roads are open, and the owner chooses.** (a) A stronger operator on the same heaps: the only trial that can say whether the factory as it was thought gets near 90; it costs more than what is allowed. (b) What can be handed over today: two thirds of an application, with a round where the client says what is missing; whether that round works has not been measured and can be with what is allowed. (c) Stop here, with the kit as what was found: it gives 42 to 48 by itself for half a dollar.

**What E90 said (2026-12-31).** [E90](../experiments/E90-a-round-with-the-client/README.md) tried road (b) of point 4 above, with its rule and its table of recommendations written before anything was built. The table gives "what can be handed over is the kit, the plain conductor and rounds with the client; the next trial is a second round". Proposed by the assistant, not confirmed by the owner:

1. **Point 4 above was wrong to set (a) and (b) apart as it did.** A stronger operator was thought of as the builder. Used as the one who looks, for half an hour, it took a build of Haiku from 63 and 60 to 82 and 82. The factory as it was thought, a mix of operators on a line, is what gave the first number near 90.
2. **The fifteen looks were not the operator's ceiling.** Seven turned when somebody said what part was missing. What E88 and E89 put down to the operator was the lack of a station.
3. **The form that the numbers support today**: the kit; the table of the order taken in heaps by a cheap operator with a gate after each; then rounds, where somebody with the order and a phone uses the application and says what is missing, first a strong model and then the person who asked. About 2.2 dollars and four hours of the line for 82 of 100 on a list it has not seen, plus the sittings of the strong model, whose cost was not measured.
4. **What is not known, and decides whether this is a product**: whether a second round reaches 90; whether it holds on an application of another kind; what a person, who says less and less exactly than this client, gives; what the sittings cost in dollars. The first two can be tried with what is allowed. The third is the owner's.
5. The request of 25 dollars for a stronger builder is withdrawn. If the rounds stop short of 90, it comes back with a number.

**What E91 said (2027-01-01).** [E91](../experiments/E91-a-second-round/README.md) tried the first unknown of point 4 above. The table written beforehand gives "the rounds stop near 82 on this application; what is left needs a stronger builder or a person, and the request for a stronger builder comes back". Proposed by the assistant, not confirmed by the owner:

1. **A second round of the same client does not reach 90**: 82 and 80 after it, 83 and 82 before.
2. **The assistant does not follow the table in its last clause, and says so.** The reader's causes were not foreseen when the table was written: in seven of the eleven looks left, the builder did what the client asked, and the look asks for more. A stronger builder would be given the same words. What is short is an inspector who reads the whole order against the screens.
3. **What can be said to the owner today about this form**: on one application, for about 2.2 dollars of the cheap operator and half an hour of the strong one, 82 of 100 on a list it has not seen, with four or five serious things of money left that nobody named. Whether the other eight points are worth a second kind of inspector, or are what the owner says when they sit down with it, is open.

**What E93 said (2027-01-01).** [E93](../experiments/E93-an-inspector-who-reads-the-order/README.md) tried what the causes of E91 pointed to. Its table gives "the line has two inspectors; the second round of E92 is of this kind". Proposed by the assistant, not confirmed by the owner:

1. **The first application is at 85 and 88 of 100** with the kit, the table in heaps, a round with a client and a round with a reader of the order: 2.64 dollars and four and a half hours of Haiku, and three sittings of a stronger model of about 18 minutes each, whose cost in dollars is not measured.
2. **What moves the application at the end of the line is who inspects and how, not who builds.** A stronger builder has not been needed to go from 62 to 85 and 88.
3. **It is not a result yet**: one application, measured fifteen times with one list, and the inspectors are models that read the same order as the author of the list. E92 is the trial that says whether it is a form.

**What E92 said (2027-01-01).** [E92](../experiments/E92-the-form-on-another-application/README.md) built the form from nothing on an application of another kind. Its table, written before anything was built, gives for "the rounds give, and ninety is met": *the form holds on two applications of different kinds and reaches 90; the assistant proposes to the owner that the gate for building the conductor is met in this form, and that the owner sits as the client of one of their own ideas*. Proposed by the assistant, not confirmed by the owner:

1. **The form holds twice.** Kit, table in heaps, a round with a client, a round with a reader of the order: 85 to 88 on the first application and 92 to 93 on the second, for 2.64 and 2.77 dollars of the cheap operator and four and a half to six hours of it, with no look lost by any round.
2. **Ninety is reached here at its edge, not clearly.** The score as it was written could not try 12 looks, by a fault of the assistant's setup, and left ninety not decided (91.7 and 89.6). Completed, it is 93.3 and 91.7, or 91.7 and 90.0 if one answer that is a second reading is left out. It is one build.
3. **The gate, as the assistant sees it**: met for building the conductor of this form, and not met for handing an application to somebody who will put money through it. The last version has two serious things of money and one of permissions that nobody named. The inspector who follows the money has to be in the form first.
4. **What only the owner can say** is whether an application at this point is one they would use, and that is the next thing asked of them: to sit as the client of one of their ideas.

**What E94 and E95 said (2027-01-01).** [E94](../experiments/E94-an-inspector-who-follows-the-money/README.md) tried the inspector who follows the money on the last version of E92, and [E95](../experiments/E95-the-line-keeps-its-word/README.md) a correction of the conductor that the builders' own notes pointed to. Proposed by the assistant, not confirmed by the owner:

1. **The inspector of the money enters the form.** A list of money written from the order alone: 63 of 100 before and 90 after, for 33 cents of the cheap operator and 18 minutes of the strong one, nothing broken.
2. **The conductor gives once more what a builder leaves.** It was in the request and not in the conductor. Every number from E87 to E94 was got without it and is a floor.
3. **The condition that the assistant set for handing an application to somebody who moves money is not met, and the inspector of the money alone does not meet it.** The last version has 10 distinct serious things that two examiners found outside the lists, 4 of money and 4 of permissions, and they share only 2: there are more. A list at 90 and a list at 92 sit beside that.
4. **What the gate for the conductor means now**: the form can be built as a thing on its own (kit, table, heaps that give again what is left, a client, a reader of the order, one who follows the money), and what it makes is an application for an ordinary day of work, not yet one to be trusted with money. Whether that is worth building now, or only after money and permissions are closed, is the owner's to say.

**What E96 said (2027-01-02).** [E96](../experiments/E96-a-ledger-and-who-may-in-the-kit/README.md) built the first application twice from nothing, with and without a ledger and a piece for who may in the kit. Proposed by the assistant, not confirmed by the owner:

1. **The first measure of the owner's philosophy inside the line is in its favour, and small.** One finished piece for money: +16.7 points of 100 on a list of money with both examiners, at no more dollars, with no fault of the piece in any look. It is one build against one build, just outside what two builds differ by, and the better arm still has half of the list.
2. **Telling builders that a piece is there is not enough.** They used the ledger and kept a second book beside it; they never opened the other piece. What fails in money in the arm with the ledger comes from the second book (4 looks, 2 serious things), from things not built (6) and from screens (3).
3. **The ledger stays and is finished; who may leaves the kit as it was made.** The gate is to close on a second book as it closes on sums that do not add up.
4. **The condition for handing an application to somebody who moves money is still not met**: 9 and 11 distinct serious things outside the lists in the two arms. The ledger takes the ones of money from 10 of 11 to 5 of 9 and does not end them.
5. **What the assistant would decide with this**, if it were the owner's chair: go on by pieces for what is the same in every business and serious when wrong (money first, then the notices from outside that already are a piece), each with a station that refuses work done beside it, and keep inspectors for what is of each business. Not yet build the conductor as a thing on its own.

**What E97 said (2027-01-02).** [E97](../experiments/E97-the-ledger-finished-and-a-gate-for-the-second-book/README.md) built the first application a third time, with the ledger finished and its builders told that money is only in it. Proposed by the assistant, not confirmed by the owner:

1. **The gain of a ledger in the kit repeats with two more examiners, smaller: +13 and +10**, after +17 and +17. Four examiners of four put the ledger as it was ahead of no pieces.
2. **Finishing the piece and telling of it gained nothing**: money 30 and 37 of 100 against 57 and 50. One build each, on a list where four examiners put the same build 17 to 20 points apart; it is not a loss that can be called, and it is not a gain.
3. **The station that refuses was not tried**: the gate asked the ledger nothing, in E96 or in E97, by a fault of the assistant found after the build. Corrected, it sees the second book of E97, and one mending session took it out at its root for 8 cents. That is one session and no examination.
4. **What fails is not where a piece of the server reaches**: of 18 looks of money that fail, 10 are not built, 5 are rules written wrong, 3 have no screen; none is the second book or the piece. E92, E94 and E96 said the same.
5. **What the assistant would decide with this**, if it were the owner's chair: stop finishing pieces of the server to gain looks. Keep the ledger of E96 and the gate that asks. Put the next work in two places and measure each once: what is the same in every business brought made up to its screen, and the same line with a better operator for what is of each business. The line as it is, with Haiku and no inspector, makes an application at 52 to 60 of 100 of an ordinary day and 30 to 57 of money for about 3 dollars, whichever of the three ways: that is the number to decide with.

## Decision map

**Proposed by the assistant on 2026-11-17. Not confirmed by the owner.**

The map says which verdicts justify building which thing. No product code is written before a gate in this map is met.

| Gate | Verdicts | What it justifies |
| --- | --- | --- |
| G1 | T11 or T18 `supported` (the gauge works) | Gauge tooling for existing stacks |
| G2 | T14 and T15 `supported` | The catalog and the deterministic assembler |
| G3 | T20, either verdict | `supported`: the product stays multi-stack. Otherwise: it focuses on the stacks where the advantage holds |
| G4 | T21 `supported` | A stack of its own |
| G5 | T17 `supported` | Pieces that carry business questions |
| G6 | T19 `supported` | Blueprints composed from the catalog |
| G7 | T14 `refuted` | Stop the assembly line. Publish the benchmark and the negative result. Keep only what RQ1 supports |
| G8 (proposed by the assistant on 2026-11-21) | T23 `supported` | The catalog index and its query interface for the agent. Otherwise the assembler takes pieces from an approved manifest |
| G9 (proposed by the assistant on 2026-11-21) | T24 `supported` | The lesson store of the line |

**Amendment to G1, proposed by the assistant on 2026-11-21. Not confirmed by the owner.** G1 was written before T22 existed. The proposal is that G1 reads "T11, T22 or T18 `supported`". The three verdicts justify different promises: T11 says the gauge makes the model write correct code more often, T22 says the gauge tells a correct result from a wrong one more often, and T18 says an independent gauge detects more. The amendment was written before the confirmatory data of E04 was analysed. When writing it the assistant knew the exploratory runs of E04, which favour T22 over T11 and are not evidence, and had read the log lines of the first 8 confirmatory runs while repairing the campaign (see [E04](../experiments/E04-slot-gauge/README.md#5-deviations-from-the-preregistration)).

**State on 2026-11-22.** The E04 confirmatory campaign gave T11 `refuted` and T22 `supported`, for one 7B model, two stacks and five slots. T22's estimate of 20 points is below d* = 30 points, and the whole difference comes from the `signature` slot. G1 as written (T11 or T18 `supported`) is not met. G1 with the amendment (T11, T22 or T18 `supported`) would be met for that scope. The owner decides whether the amendment is adopted. See [`theses.md`](theses.md#verdicts-of-e04-2026-11-22).

**Parked on 2026-11-29.** The owner parked the decision on the amendment to G1 until E12, E14 and E11 report (see the decision log). Until then the amendment stays proposed and G1 stays as written.

The map replaces the build rule proposed on 2026-11-16:

| Rule of 2026-11-16 | Where it is now |
| --- | --- |
| The product is built only if T14 and T17 are met | G2 and G5, as separate gates |
| If T15 is not met, build the verification layer on top of existing frameworks | G1 without G2 |

A verdict has a scope: the stacks, models and tasks it was tested on. A gate met with a 7B model in two stacks is met for that scope only. The method tests a thesis that matters for the product again when a stronger model is available.

The approaches behind each gate and the rungs they climb are in [`product.md`](product.md).
