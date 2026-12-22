# From craft to automated assembly: what other industries measured

Searched 2026-12-22 by an AI agent in one session. It extends [`2026-11-abstractions`](../2026-11-abstractions/manufacturing.md).

**Read this first: no source was opened.** The session's network allows only package registries (the two papers tried were blocked), so every figure comes from search-result excerpts. All of them are "snippet, not read". Re-read a source before citing it in a design or a report.

Confidence, within that limit:

- **high:** excerpt of the primary source, or the same figure in several independent documents.
- **medium:** one study, a company's own statement, or a good secondary source.
- **low:** press, commentary or an interested party.

## (a) Summary

1. **Standard parts did not remove the verification cost.** After decades of cell and IP reuse, chip projects still report about half their time in verification, and first-silicon success fell from 14.4% (2024) to 5% (2026).
2. **Parts became interchangeable through a fixed interface plus a check in the real context.** Ariane 5 failed on software that had flown on Ariane 4.
3. **Modularity paid with steady volume and a frozen interface.** It lost money where the factory came before the orders (Katerra) or integration was delegated with the parts (Boeing 787).
4. **Automating too early failed** at GM and Tesla. At AT&T a narrow task took decades to automate because of what surrounded it.
5. **A shared part is also a shared failure:** Takata, log4j.

## (b) Evidence

| Industry | What was standardized | Measured effect | Failure mode or limit | Source | Conf. |
| --- | --- | --- | --- | --- | --- |
| Chips: verification | Cells, IP blocks | Verification averages 49% of ASIC project time (2026 survey, 320 ASIC participants); 53% to 57% in the 2014 to 2018 editions | First-silicon success 5%, from 14.4% in 2024. The authors claim no cause | [2026 study](https://blogs.sw.siemens.com/verificationhorizons/2026/09/08/the-2026-functional-verification-study/), [2018](https://blogs.sw.siemens.com/verificationhorizons/2019/01/29/part-8-the-2018-wilson-research-group-functional-verification-study/) | high (vendor-run survey) |
| Chips: productivity | Design methods and reuse | Model: a 2013 design costs USD 45.4M; the 2028 one would cost USD 3.4B without design innovations after 2000 | A model, not a measurement | [UCSD](https://vlsicad.ucsd.edu/Publications/Conferences/345/c345.pdf) | medium |
| Chips: standard cells | Cell library | Automated designs run at about 1/2 to 1/5 of the speed of custom ones, yet became the normal method | A standard part can be worse and still win | [DAC 2001](https://websrv.cecs.uci.edu/~papers/compendium94-03/papers/2001/dac01/pdffiles/27_1.pdf) | medium |
| Chips: IP reuse | Reusable cores | Making a core reusable costs about 2x (Dataquest 1999), 3 to 5x or 10x (opinions) | Integration: at least 10% of design time (one remark) | [2x](https://us.design-reuse.com/news/2069/early-users-ip-cores-could-gain-edge-design-reuse-peter-clarke-ee-times.html), [3-5x](https://www.design-reuse.com/articles/9065/modeling-total-cost-of-ownership-for-semiconductor-ip.html), [10x](https://semiengineering.com/challenges-grow-in-ip-reuse) | low |
| Containers | Box, corner fitting (ISO committee 1961, fitting approved 1965) | About +320% trade between adopting pairs; about 700% cumulative over 20 years, rich countries only (working paper) | Much smaller effect when rail is ignored: the gain needs the whole chain | [Bernhofen et al.](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2228625), [ISO](https://www.iso.org/news/ref2215.html) | medium |
| Containers: loading | Same | USD 5.83 to 0.158 per ton, 1956 | An estimate that excludes boxes, ships, cranes and terminals | [Review of Levinson](https://pubsonline.informs.org/do/10.1287/orms.2006.04.08/full/) | medium |
| Car platforms | VW MQB, Toyota TNGA | Targets: 20% (VW); at least 20% less development resource, about 40% less initial plant investment (Toyota) | Analysts called VW's 20% over-hyped. No audited result found | [Toyota](https://global.toyota/en/detail/7225822), [VW](https://thetruthaboutcars.com/2016/11/volkswagen-figures-can-keep-car-platform-around-basically-forever/) | low |
| Car parts | Components shared across models | Reliability grows with experience, and most when the volume comes from one model | Parts designed for one product were more reliable | [Ramdas and Randall 2008](https://pubsonline.informs.org/doi/10.1287/mnsc.1070.0791) | high |
| Car parts | One airbag inflator | | About 67M units, 19 manufacturers, 28 US deaths | [NHTSA](https://www.nhtsa.gov/takata) | high |
| GM, 1980s | Robots in assembly | Spend of USD 40B to 45B (estimates vary) | Hamtramck ran at half capacity a year after opening. By one account NUMMI, in an old plant, matched GM's high-tech plants | [Tuck](https://mba.tuck.dartmouth.edu/pages/faculty/syd.finkelstein/case_studies/01.html), [UT Austin](https://www.laits.utexas.edu/~anorman/long.extra/Projects.F97/GM/Results.html) | medium |
| Tesla, 2018 | Two steps of general assembly | 2,020 cars a week against a target of 2,500 | The company says it automated "too quickly" and went back to semi-automated or manual work | [10-Q](https://www.sec.gov/Archives/edgar/data/0001318605/000156459018011086/tsla-10q_20180331.htm), [rates](https://www.cnbc.com/2018/04/03/tesla-first-quarter-production-totaled-34494-vehicles-40-percent-increase-from-previous-quarter.html) | high |
| Modular building | Factory-made modules | 20% to 50% faster, up to 20% cheaper (McKinsey); a risk of up to 10% dearer | Productivity steps near 1,000 and 5,000 units a year | [McKinsey](https://www.mckinsey.com/capabilities/operations/our-insights/modular-construction-from-projects-to-products/) | medium |
| Katerra | The whole building chain at once | About USD 2B raised; USD 1.75B revenue in 2020 | Bankrupt June 2021: several plants without steady orders | [Filing report](https://therealdeal.com/2021/06/07/katerra-files-for-bankruptcy/), [analysis](https://www.architectmagazine.com/technology/katerras-2-billion-legacy_o) | medium |
| Boeing 787 | Large sections, about 70% outsourced | | About 40 months late, at least USD 11B over. A later section-gap defect stopped deliveries: USD 5.5B | [Zhao](http://zhao.rutgers.edu/787-paper-12-02-2013.pdf), [Seattle Times](https://www.seattletimes.com/business/boeing-aerospace/boeing-reports-a-net-loss-in-2021-as-the-cost-of-the-787-delivery-halt-soars-to-5-5-billion/) | medium |
| Ariane 5 | Ariane 4 inertial software | | Lost in 1996. Equipment tests did not include Ariane 5 trajectory data | [Inquiry board](https://www-users.cse.umn.edu/%7Earnold/disasters/ariane5rep.html) | high |
| Aviation parts (PMA) | Replacements approved by identity or by test | 20% to 45% cheaper (industry figures). FAA found them equivalent | Copies can inherit the original's design flaw | [IATA](https://www.iata.org/contentassets/bf8ca67c8bcd4358b3d004b0d6d0916f/pma-der-2nd-edition.pdf), [MITRE](https://www.mitre.org/sites/default/files/2021-11/prs-20-2744-engine-sustainment-study.pdf) | medium |
| Cockpit automation | Monitoring | | Under multitasking, people caught 33% of failures with constant reliability, 82% with variable | [Review](https://www.researchgate.net/publication/47792928_Complacency_and_Bias_in_Human_Use_of_Automation_An_Attentional_Integration) | medium |
| Telephony | Mechanical switching (invented in the 1880s) | 32% of Bell telephones on dial in 1930, 60% in 1940, finished 1978 | 2 to 3 years to prepare a cutover. It paid only in larger markets | [Feigenbaum and Gross](https://www.nber.org/papers/w29580) | high |
| Textiles, banking | Power loom, ATM | 98% less labour per yard. Tellers per urban branch 20 to 13, while branches rose 43% (1988 to 2004) | Demand grew, so total labour did not fall | [Bessen, IMF](https://www.imf.org/external/pubs/ft/fandd/2015/03/bessen.htm) | high |
| Clinical labs | Automated sample lines | Payback in 4.75 years (one hospital, linked); 2.5 in another (excerpt only) | Part of the error reduction came from standardizing first | [Study](https://www.researchgate.net/publication/357485281_Economic_Evaluation_of_Total_Laboratory_Automation_in_the_Clinical_Laboratory_of_a_Tertiary_Care_Hospital) | medium |
| Pharma | Process validation | | FDA sets no minimum number of batches; validation continues in production | [Summary](https://theentourage.us/en/insights/prozessvalidierung-chargenzahl-annex-15-fda-ich-q7) | medium |
| USB-C cables | Connector, resistor value | | 3 of 10 cables recommended in one engineer's early reviews | [Engadget](https://www.engadget.com/2016-02-03-benson-leung-chromebook-pixel-usb-type-c-test.html) | low |
| Packages: depended | npm, Maven | One npm install trusts 79 packages and 39 maintainers on average | left-pad: 11 lines removed, about 2 hours to restore. log4j: 35,863 packages, over 8% of Maven Central | [USENIX](https://usenix.org/system/files/sec19-zimmermann.pdf), [Google](https://security.googleblog.com/2021/12/understanding-impact-of-apache-log4j.html?m=1) | high |
| Packages: copied | C/C++ source copies | 95% of reused components had been modified | Two detectors missed 40% and 55% of vulnerable copies | [CENTRIS](https://arxiv.org/html/2102.06182v1), [V1SCAN](https://www.usenix.org/system/files/sec23fall-prepub-537-woo.pdf) | high |
| Software reuse | Reused modules | Writing for reuse 1.5x; reusing 0.2x (IBM) | About 3,000 NASA modules: small modifications cost disproportionately much | [Poulin](https://bitsavers.trailing-edge.com/pdf/ibm/IBM_Systems_Journal/324/poulin.pdf), [COCOMO II](https://www.cs.montana.edu/courses/spring2004/352/public/cocomo/modelman.pdf) | medium |

**Popular versions to avoid**

- "Containers cut shipping cost 97%": that is loading only.
- "GM's robots painted each other": disputed.
- "Verification is 70% of a chip": the surveys average 49% to 57%. A [2011 roadmap](https://www.semiconductors.org/wp-content/uploads/2018/08/2011Design.pdf) says 75% of resources, a different measure.
- "Validation needs three batches": not an FDA rule.
- LEGO's tolerance: sources disagree (1 to 10 micrometres).

## (c) What it gives the design

All of this is the researcher's inference, not confirmed by the owner.

**Break-even.** If making a reusable piece costs `C` times a one-off, and each use costs `r` of a one-off (find, install, configure, verify), it pays after `C / (1 - r)` uses.

| C | r | Uses to pay back |
| --- | --- | --- |
| 1.5 | 0.2 | 2 |
| 3 | 0.2 | 4 |
| 10 | 0.2 | 13 |
| 3 | 0.8 | 15 |
| any | 1 or more | never |

**Rules to test**

1. **Measure `r` first.** Record tokens, time and repairs per use. If `r` is 1 or more, the piece is rejected whatever its quality.
2. **Test the piece where it lands.** Rerun its gauge in the host project with the host's data ranges (Ariane 5). Count the failures only that run catches; none in a fixed sample removes the rule.
3. **Declare the operating envelope.** A piece lists its assumptions (currency, volume, concurrency, versions) and the tool refuses to install outside them. Test: seeded violations.
4. **Give integration an owner and a gauge.** Pieces that pass alone must pass together (T19). Report integration cost separately.
5. **Configure, do not edit.** Compare parameters only, a small edit and a rewrite. Prediction from the NASA data: the small edit costs far more than its size.
6. **Stabilize by hand, then automate.** Automate a station after `n` consecutive manual passes, with `n` derived from the tolerated failure rate.
7. **Test the approver.** Seed known-wrong examples in the business-gauge approval and report the share caught.
8. **Plan the recall before the catalog.** Each install records piece, version and local changes. Test: publish a flawed piece and measure the share of installs fixed.

**Where the analogy breaks, and the counter-proposal**

- **Copies of code do not vary; contexts do.** Here the gauge should judge the fit to the host. Counter-proposal: in-place checks before more pieces.
- **Writing is already cheap for an agent.** If verification were half the cost, as in chips, removing all the writing would at most halve the total. Counter-proposal: sell reused verification, not saved tokens. This weakens promise 1.
- **The workshop with a gauge may win.** NUMMI is reported to have matched automated plants with better process. Counter-proposal: make `line` against `workshop-gauge` (T15) the deciding comparison. If the line does not win, build the gauge, not the catalog.
- **Copied code is hard to recall.** The current recommendation is copied code. Counter-proposal: a sealed, version-pinned core from an immutable store, plus a small generated adapter. Compare both on first-install success and on recall.
- **Katerra's order was wrong.** Counter-proposal: one vertical and few pieces, each admitted only with expected uses above its break-even.

## (d) Not found

- A controlled comparison of total cost, modular against made to measure, in any industry.
- Integration cost as an audited share of a project. The 10% for chip IP is a remark.
- Audited results for MQB or TNGA.
- Hours per car, GM against NUMMI, and the market size at which AT&T switching paid back.
- Fix delay of copied against depended code, compared directly.
- A reliable share of validation cost in pharma. Surgery was not researched.

Re-read first: the 2026 verification study, Feigenbaum and Gross, Ramdas and Randall, and the COCOMO II manual.
