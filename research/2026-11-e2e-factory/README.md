# End-to-end factory: prior art and evidence (searched 2026-11-30)

Asked: evidence that could support or kill widening the factory to end-to-end software inside existing repositories, with UI as a verified piece. Searched by an AI agent, web search, one session.
Caveats: English-only sources. Vendor figures are marked. "Not found" does not mean "does not exist". Figures taken from search snippets are marked "snippet, not read".

Confidence tags: high = primary source with numbers. medium = vendor claim or single study. low = commentary.

## 1. Who already does this, and how close

Only the items below were read or seen in results. Others are listed in the last section.

Claimed by the vendor or by comparison sites:

- shadcn/ui registry and MCP server. Piece: a copied-in component or block, installed by name through an MCP server. Tests travel with the piece: not stated in the docs. Works in an existing repo through `components.json`. Stack: React. Source: https://ui.shadcn.com/docs/mcp (2025-2026, medium).
- Convex components. Piece: a sandboxed backend component with its own schema and functions. It cannot read the app tables unless they are passed in. The docs say the authoring APIs are still changing. Tests travel with the piece: not verified. Source: https://docs.convex.dev/components (medium).
- v0. It can import an existing repo. Its output is code the user must still integrate. Source: comparison sites, e.g. https://vercel.com/i/v0-vs-lovable (low). A newer Vercel source was not checked.
- Lovable. It generates the whole app on a fixed stack (Supabase backend). It generates no tests by default (one blog post). Importing existing code rebuilds it on that stack. Source: https://www.lowcode.agency/blog/lovable-limitations (low).
- GitHub Spec Kit. A spec workflow, not a library of pieces. Thoughtworks Radar (Apr 2026) reports instruction bloat and context rot in brownfield use. Source: https://www.thoughtworks.com/en-au/radar/languages-and-frameworks/github-spec-kit (medium). EPAM found it needs heavy human oversight. Source: https://www.epam.com/insights/ai/blogs/using-spec-kit-for-brownfield-codebase (low).
- Tessl registry. A "tile" is versioned context about a library, published with evals. Tessl claims 1.17x better correct API use on average and up to 3.3x, across about 300 libraries. Vendor figure, not independently verified. Source: https://tessl.io/blog/fixing-api-misuse-how-tessl-improves-agent-accuracy-by-up-to-33x/ (medium). Its pieces document existing libraries. They are not executable assembled modules.

Measured (research, not a product):

- Code Primitives / LEGO, arXiv 2610.09079, "Large-scale Repository Engineering via Agent-Native Reusable Code Primitives", submitted 6 Oct 2026. Abstract re-read on 2026-11-30.
  - 1,424 validated primitives, each with an interface contract, dependency closure, validation tests and provenance.
  - An LLM adapts each primitive to the target repository.
  - Benchmark: 522 reconstruction tasks, 13 backbones.
  - Strongest backbone: delivery score 0.318, with 41.0% of tasks at zero.
  - LEGO raises the 13 backbones by 0.1474 on average. The strongest goes from 0.3180 to 0.5134.
  - Comparisons in the abstract are against retrieved code given as context and against code vendored unchanged. The abstract names no pure from-scratch baseline.
  - Source: https://arxiv.org/abs/2610.09079 (high for the numbers, single study).

Is there a product whose core is "verified pieces + a gauge per piece + the model writes only gaps"? None found. The nearest is LEGO, which is research.

## 2. Measured evidence: assembling vs writing from scratch

Reuse and skills:

- LEGO, above (6 Oct 2026, high, single study).
- RepoReuse, arXiv 2609.35357, submitted 28 Sep 2026. 3,000 turns audited. In 50.8% of task chains, duplicated logic appears by turn 5. Agents stop reusing code that sits in the workspace. Pass rates barely change while duplication grows. Source: https://arxiv.org/abs/2609.35357 (high).
- SkillsBench, arXiv 2602.12670 (Feb 2026). 7,308 trajectories, 84 tasks. Curated skills add about 16 percentage points on average. Software engineering gains only 4.5 points. 16 of 84 tasks got worse (the NeurIPS version says 18). Self-written skills: about -1.3 points. Source: https://arxiv.org/abs/2602.12670 (medium; figures differ between versions; snippet, not read).
- SWE-Skills-Bench, arXiv 2603.15401 (Mar 2026). 39 of 49 skills gave zero improvement. Average gain 1.2%. Source: https://arxiv.org/pdf/2603.15401 (medium; snippet, not read).
- arXiv 2604.04323 argues SkillsBench is idealised. With realistic retrieval, pass rates fall toward the no-skill baseline. Source: https://arxiv.org/pdf/2604.04323 (medium; snippet, not read).

Full-application benchmarks (all from scratch, no template baseline):

- Vibe Code Bench: 16 models, 100 specs, 964 workflows. Best model 61.8% on the 50-spec held-out split. Submitted 4 Mar 2026, revised 13 May 2026. Source: https://arxiv.org/abs/2603.04601 (high).
- AppForge: 101 Android apps, 12 models. Best model (GPT-5) 18.8% functionally correct. Submitted 9 Oct 2025. Source: https://arxiv.org/abs/2510.07740 (high).
- ProjDevBench: overall acceptance 27.38%. Weak on complex system design. Source: https://arxiv.org/pdf/2602.01655v2 (Feb 2026, medium; snippet, not read).
- CLI-Tool-Bench: 94 tasks. Best of 7 systems 43.78%. More tokens did not reliably help. Source: https://arxiv.org/pdf/2604.06742 (Apr 2026, medium; snippet, not read).
- SWE-AGI: all easy tasks solved. Performance drops on medium and hard tiers. Source: https://arxiv.org/html/2602.09447 (Feb 2026, medium; snippet, not read).
- Success against app size: only the tier results above. No clean curve found.
- Direct comparison of template scaffold against scratch for whole apps: none found.

## 3. Defects and security in AI-built apps

Measured:

- Veracode: 80 tasks, over 100 models. 45% of tasks produced vulnerable code. Security did not improve with newer models, per the vendor. Jul 2025. The vendor sells security tools. Source: https://www.veracode.com/press-release/ai-generated-code-poses-major-security-risks-in-nearly-half-of-all-development-tasks-veracode-research-reveals/ (medium).
- SecureForge: models still produced verifiable weaknesses 23% of the time when asked for secure code. 2026. Source: https://arxiv.org/pdf/2605.08382 (medium; snippet, not read).

Reported by scans and news (not peer reviewed):

- Lovable: 170 of 1,645 apps exposed personal data. CVE-2025-48757. 2025. Source: https://thenextweb.com/news/lovable-vibe-coding-security-crisis-exposed (low).
- Mobb: over 40% of apps tested across five platforms had sensitive-data exposure. Jul 2025. Reported in the same search results (low; snippet, not read).
- Several single-author scans on dev.to with unclear sampling (low).

Did templates or guardrails reduce defects? Prompt guidance and retrieval reduced vulnerabilities in several papers (medium; snippet, not read; e.g. https://arxiv.org/pdf/2503.13654, 2025). No study of a secure-by-default template was found.

## 4. Brownfield

Measured:

- SWE-Bench Pro: 1,865 tasks, 41 repositories, 276 commercial tasks. Commercial set resolve rate 17.8% or less. Average patch 107.4 lines. Sep 2025. Figures differ between paper versions. Source: https://arxiv.org/abs/2509.16941 (high).
- AGENTS.md study, arXiv 2602.11988, "Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?", submitted 12 Feb 2026, revised 29 Sep 2026. Abstract re-read on 2026-11-30. Context files do not generally improve task success. This holds for LLM-generated files and for developer-committed files. Inference cost rises by over 20% on average. The abstract gives no success percentages. Source: https://arxiv.org/abs/2602.11988 (high for the direction). Correction to the earlier text: "LLM-written files slightly hurt" is not in the abstract. It came from a search snippet and is withdrawn here.
- Agent pull requests on GitHub: style revisions 23.4%, refactoring revisions 27.1% (arXiv 2509.14745, 2025, medium; snippet, not read). Failures link to repo workflow and CI misalignment, in over 33,000 agent PRs (arXiv 2601.15195, 2026, medium; snippet, not read).
- Context-file compliance: agents follow instructions "more often than not", unevenly by category and agent. Submitted 10 Nov 2026. Source: https://arxiv.org/abs/2611.13709 (medium).

Claimed or commentary:

- Spec-driven tools in brownfield: practitioner write-ups only (see section 1).
- Codemods or adapters: only LEGO measures adaptation to a target repository.

## 5. UI as a verified piece

Measured:

- A11y LLM Eval: 8 models, 32 prompt cases, 1,280 control samples. Checks: axe-core WCAG rules plus hand-written assertions. No instructions: 12% pass. Basic instruction set: 60%. A skill: 82%, or 86% with a review turn. Review turn cost 5.5x the input tokens. Single author, posted 21 May (year not stated; read as 2026). It measures only the checks that were run. Source: https://dev.to/mfairchild365/ai-generated-accessibility-an-update-frontier-models-still-fail-but-skills-change-the-game-5629 (medium).
- PACE: 58 form components, 26,100 outputs. Accessibility of LLM code varied with prompt and context. ASSETS 2026. Source: https://faculty.washington.edu/wobbrock/pubs/assets-26.04.pdf (medium; snippet, not read).
- Prompt-to-app comparison: Replit, Bolt, Firebase Studio. 96 prompts, 288 apps, 205 participants, 1,071 pairwise comparisons. Human ratings only, no defect rates. Firebase Studio rated best. Submitted 19 Dec 2025. Source: https://arxiv.org/abs/2512.18080 (medium).
- 300 generated interfaces, 541 violations, six fault types, judged by an LLM (CHI EA 2026; snippet, not read, low).

Not measured anywhere found: how well visual regression tools catch AI-made UI defects, design-token linting, and the effect of design systems on AI UI quality.

## 6. The open gap

Not found in any source: a product that ships pieces whose tests travel with them, adapted into a foreign repository, gated per station, across UI, frontend, backend and data. LEGO covers part of this in research.

Published evidence that points against the idea:

- Skills and context files gave little on real software tasks: +1.2% (SWE-Skills-Bench), no general gain (AGENTS.md study), +4.5 points in software engineering (SkillsBench).
- Agents under-reuse code that is in the workspace (RepoReuse).
- Skill gains shrink under realistic retrieval (arXiv 2604.04323).
- Veracode reports that security did not improve with model release date. That cuts both ways for "stronger models make scaffolding unnecessary".

Not found: a cost-per-piece comparison of adapting a piece against writing it from scratch. LEGO shows adapted primitives beat unchanged or context-only code. It names no pure from-scratch baseline in its abstract.

## Searched for and not found

- A head-to-head of template scaffold against scratch for whole applications.
- A study of a secure-by-default template reducing vulnerabilities.
- A study of visual regression tools catching defects in AI-made UI.
- Any measurement of design-token linting on AI output.
- A study of design systems or component libraries improving AI UI quality.
- Brownfield data on Kiro, Backstage and JHipster.
- Published limitations for Base44, Bolt, Replit and Firebase Studio beyond the one comparison paper.
- A cost comparison of adapting a piece against writing it.
- A formal brownfield study of Spec Kit.

Tools asked about and not searched individually: Wasp, Refine, Medusa modules, Backstage software templates, JHipster, Cursor rules, Base44, Bolt, Replit Agent, Firebase Studio, Kiro (searched only inside one combined query on spec-driven tools), Claude Code skills and plugins (covered only through skills benchmarks).
