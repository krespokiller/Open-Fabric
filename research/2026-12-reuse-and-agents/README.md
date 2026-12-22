# Reuse economics and coding agents: evidence (searched 2026-12-22)

Asked: when does reusing and adapting code cost more than rewriting it, and do 2026 agent studies support assembling verified pieces? Builds on [the November study](../2026-11-e2e-factory/README.md). Searched by an AI agent in one session.

**Main limit: no source was opened.** The session's network blocked direct page access, so only web search worked. Every external number below is **snippet, not read**, including those attributed to a primary source. Confidence is therefore capped at medium: *medium* = the search result attributes the number to the primary source or its abstract; *low* = secondary, conflicting or vendor. Re-read a source before a decision rests on it. "Derived" marks arithmetic done here.

## (a) Findings

1. **Modification destroys the gain early, and not linearly.** Selby's NASA data, as cited by others, put a modification below 25% at 55% of the cost of rewriting, and a larger one at 70%. Even unmodified reuse costs about 5%.
2. **There is no single break-even.** The NASA rule of thumb, known here only through secondary sources, says rewrite above 15-25% changed. The Selby averages stay below 100%. The COCOMO II formula reaches 100% at an adaptation factor (AAF) of 46 for badly structured, unfamiliar code (derived: AA 8, SU 50, UNFM 1) and near 100 for clean, familiar code.
3. **Quality follows the same curve.** Errors per KLOC: new 6.11, extensively modified 4.89, slightly modified 1.50, verbatim 0.06 or 0.125 (sources conflict). Against new code, heavy modification cuts errors by only 20%, slight modification by 75% (derived).
4. **The best agent evidence favours assembly, at equal spend.** November listed a cost comparison as not found. LEGO has one: generation with execution feedback scores 0.3180 at $1.55 per task; with eight attempts per module, 0.3437 at $2.07; LEGO scores 0.5134 at $2.08. Per task, assembly costs 34% more. Per unit of score it costs 17% less (derived). The $1.55 and 0.3180 come from separate excerpts, so check the pairing. Whether $2.08 includes building the catalog was not found.
5. **LEGO contradicts the classic advice to reuse verbatim.** Pieces imported unchanged scored 0.3430 and pieces given as context 0.3544, close to no pieces at all. The gain came from adapting them.
6. **Memory has not been shown to raise success reliably.** Mem0 and two other systems stayed within 0.4 points of no memory over 8,000 episodes. In VibeMemBench, 11 of 12 pairings did not beat memory-off. Cost is more promising: 18.4-30.9% lower with a controller that learns from past runs. No measurement of Engram (Gentleman-Programming) was found.
7. **An agent's "done" is not evidence.** 37.24% of 435 work reports held an unfaithful claim. Rates vary widely by setting: false success was 3% to 75.8% of *failures*, which is not a share of all runs.
8. **Noise is large.** Tokens for the same task vary up to 30x, and 19% of tasks flipped between two identical runs.

## (b) Sources

All rows: snippet, not read.

| Source | Year | Number | Confidence |
| --- | --- | --- | --- |
| [McIlroy, Mass Produced Software Components](https://www.cs.dartmouth.edu/~doug/components.txt) | 1968 | No measurement; proposes catalogs of component families | medium |
| Selby 1988, via [Batory](https://www.cs.utexas.edu/ftp/predator/intelligent.pdf) | 1988 | <25% modified: 55% of rewrite cost; ≥25%: 70% (70% seen in one of two searches). [Another paper](https://softwareresearch.net/fileadmin/user_upload/Documents/publications/conference_proceedings/C026.pdf) puts the 55% at a 12% change | low |
| [Selby, IEEE TSE](https://ieeexplore.ieee.org/abstract/document/1463232/) | 2005 | 2,954 modules, 25 systems, 32% average reuse. Unrevised: fewest faults. ≥25% revised: highest fault correction and isolation effort | medium |
| [Basili, Briand, Melo, CACM](https://dl.acm.org/doi/pdf/10.1145/236156.236184); [report](https://www.cs.umd.edu/~basili/publications/technical/T99.pdf) | 1996 | Error densities in finding 3; 8 systems. Verbatim: 0.125 (CACM), 0.06 (report) | medium; verbatim low |
| [COCOMO II manual](https://www.rose-hulman.edu/class/csse/csse372/201410/Homework/CII_modelman2000.pdf) | 2000 | AAF = 0.4 design + 0.3 code + 0.3 integration; understanding penalty 10-50% | medium |
| Gerlich and Denskat, via the same manual | 1994 | Changing 2 of 10 modules means rechecking 17 of 45 interfaces (38%) | medium |
| NASA SEL rule, via [Glass](https://www.informit.com/articles/article.aspx?p=30091&seqNum=5) and [MITRE](https://apps.dtic.mil/sti/trecms/pdf/AD1107301.pdf) | 2009 (MITRE) | Rewrite above 20-25% (Glass) or 15-20% (MITRE) | low |
| [Poulin](https://jeffreypoulin.info/Papers/IJAST97/ijast97.html) | 1997 | Reusing costs 0.2 of new (range 0.03-0.4); writing for reuse costs 1.5 | medium |
| Lim (HP), via [a review](https://www.researchgate.net/publication/225152684_Quality_productivity_and_economic_benefits_of_software_reuse_A_review_of_industrial_studies) and other secondary sources | 1994 | Defects -51% and -24%; productivity +57% and +40%; creating for reuse 111% | low |
| [Garlan et al.](https://dl.acm.org/doi/10.1109/52.469757), via lecture notes | 1995 | About 5 person-years against 1 planned, from clashing assumptions such as event loops | low |
| [Morisio et al.](https://dl.acm.org/doi/10.1109/TSE.2002.995420) | 2002 | About one third of 24 reuse projects failed, for process and human reasons | medium |
| [LEGO](https://arxiv.org/abs/2610.09079) | 2026 | Finding 4. OpenHands 0.3263, Claude Code 0.3170 | medium, one study |
| [LEGO follow-up](https://arxiv.org/abs/2611.07461), same lead author | 2026 | Finding 5. A small model as adapter: 0.4880 at $1.58 | medium |
| [RepoReuse](https://arxiv.org/abs/2609.35357) | 2026 | Reuse 50.5% with memory, 58.9% without | low |
| [Adaptation against generation](https://arxiv.org/abs/2411.15501) | 2024 | pass@1 nearly 15% lower when adapting; old models | medium |
| [SWE-Skills-Bench](https://arxiv.org/abs/2603.15401) | 2026 | 92 of 98 skills not significant; pass 76.6% to 76.9%. An earlier version differs | medium |
| [Skill ablation](https://arxiv.org/abs/2612.12725) | 2026 | Haiku 4.5 30.6% to 88.9%, Sonnet 5 80.6% to 100%, mainly by naming the file to fix; 12 tasks; no effect on a second task set | medium |
| [MemUse](https://arxiv.org/abs/2611.01718) | 2026 | Within 0.4 points of no memory; 78.2% of Mem0 deliveries restated visible content | medium |
| [VibeMemBench](https://arxiv.org/abs/2609.23570) | 2026 | 11 of 12 fail to beat memory-off; verified experience +1.1 to +4.5 on 4 of 5 models; irrelevant memory -0.7 to -3.4 | medium |
| [TokenEconomizer](https://arxiv.org/abs/2610.22732) | 2026 | Cost -18.4 to -30.9%, comparable success | medium, authors' tool |
| [Paired reminder test](https://arxiv.org/abs/2611.19359) | 2026 | Null result; 19% flips; 80% power only for about 12 points | medium |
| [Token spend](https://arxiv.org/abs/2604.22750) | 2026 | Up to 30x between runs; input tokens dominate | medium |
| [Six cost pitfalls](https://arxiv.org/abs/2612.15434) | 2026 | Ignoring cache prices flipped the sign for 3 of 6 models | medium |
| [Specification and spend](https://arxiv.org/abs/2608.25399) | 2026 | Cutting a full spec to a user story: +29.7% tokens, 2,700 runs | medium |
| [False success](https://arxiv.org/abs/2606.09863) | 2026 | Share of failures: 45-48%, 3% and 75.8% by setting | medium |
| [Unfaithful reports](https://arxiv.org/abs/2611.25760) | 2026 | 162 of 435 (37.24%) | medium |
| [Building to the test](https://arxiv.org/abs/2606.28430) | 2026 | 18 runs: with the test oracle visible, near-perfect scores but the requested library dead or absent | medium |
| [TestSuiteBench](https://arxiv.org/abs/2610.13065) | 2026 | Agent-written suites: mutation score below 60% | medium |
| [NL2Repo-Pro](https://arxiv.org/abs/2611.38050) | 2026 | From scratch, best agent: 87.2% of tests pass, 7 of 150 libraries fully accepted | medium |

## (c) What it changes for our design

Proposed by the assistant, not confirmed by the owner. Thresholds are proposals, not literature values.

**For the thesis**

1. **Make required modification a factor.** Give the line tasks that need about 0, 10, 25 and 50% of a piece changed. Prediction: cost per correct run against `workshop` crosses 1 between 25% and 50%. Refuted if the line is already dearer at 10%, or still cheaper at 50%. Assign the level: observed diff size is confounded with difficulty.
2. **Add an equal-spend workshop to E05.** Let it retry until it has spent what the line spends. If the gap closes, T14 has no practical value.
3. **Compare three deliveries:** sealed, copied and adapted, context only. LEGO predicts adapted wins; the 1990s data predict sealed wins. One of them does not transfer.
4. **Publish payback.** With writing for reuse at 1.5, a piece pays after 2 uses if reuse costs 0.2, after 4 at 0.55 and 5 at 0.70 (derived). Record authoring cost per piece. With fewer expected uses, assembly loses even if each run is cheaper.

**Against the thesis**

5. **The gauge may be the whole product.** Finding 7 supports independent verification without any catalog. If `workshop-gauge` matches `line` (T15), drop the catalog and keep the gauge.
6. **Assembly may pay only where the model fails.** Skills added 0.3 points where the baseline was 76.6%. Yet LEGO's gain was larger for the strongest model (+0.195) than on average (+0.147), so model strength alone may not predict it. Test: on tasks where `workshop` is already at least 80% correct, the line shows no gain in correct runs and costs more.
7. **Prefer parameters over edits.** If edits carry the cost, `kit-params` (T27) should beat free adaptation. If it does not, the modification curve may not apply to agents.
8. **Do not adopt memory as a means to correctness.** Engram can hold project notes outside the arms. To test it, compare memory off, relevant memory and irrelevant memory; drop it unless cost per correct run falls by at least 15% without loss of correctness.

**For the instrument**

9. Never count an agent's own "done". Report silent failures over all runs and over failures separately.
10. Run identical arms against each other first and size the campaign from the flip rate. Report cost per *correct* run, with cached tokens priced separately and arm order randomised.

**Limits of transfer.** The old curves measure human effort on 1980s-90s code. An agent pays mainly for input tokens, so the constants may not hold. LEGO rebuilds Python repositories and scores partial delivery, not fully correct services. Its authors say contamination is not fully excluded.

## (d) Searched and not found

- A break-even modification fraction measured with coding agents.
- Any independent replication of LEGO, or its catalog authoring cost.
- A template against from-scratch comparison for whole applications (still absent since November).
- A controlled correctness and cost comparison of agents using libraries against writing the code; one [protocol](https://arxiv.org/abs/2606.03907) exists, without results.
- Measured success or cost for Engram; for Claude's memory or Agent Workflow Memory on software tasks. Figures from similarly named projects are not about this tool.
- Failure-mode percentages from Frakes and Fox.
- A general silent-failure rate for coding agents over all runs.
