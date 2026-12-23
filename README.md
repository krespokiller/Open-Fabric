<p align="center"><img src="docs/img/logo.svg" width="200" alt="OpenFabric logo: a kitten with a robotic arm holding a piece"></p>

# OpenFabric

**An open-source factory of verified software pieces that AI coding agents assemble instead of writing from scratch.**

[Español](README.es.md)

> Status: research. We are testing the thesis with a public, reproducible experiment before building the product. Nothing here is production software yet.

## The idea: from workshop to factory

Today an AI agent writes every system from scratch, made to measure. That is an electric motor bolted into a steam-era workshop: faster, but the workshop has not changed. OpenFabric is the factory: software assembled from parts that are already known to work.

![From workshop to factory: three plates](docs/img/from-workshop-to-factory.svg)

- **1. Made to measure (steam, 1800s).** One boiler drives the whole workshop through a single shaft. A craftsman files every part until it fits, and no part fits another machine. *Software before AI: every team writes its own checkout, webhook and login by hand.*
- **2. Faster, same workshop (dynamo, 1900s; AI, today).** The first electric factories swapped the boiler for a motor and changed nothing else. Productivity barely moved for decades: the productivity paradox of the dynamo. *Software today: the agent rewrites everything from scratch in every project and spends tokens reinventing the same webhook.*
- **3. Parts and a gauge (OpenFabric).** Standard parts sit on shelves. Before entering the line, a go/no-go gauge says whether they fit. The assembler builds the whole product, layer by layer, in your stack. *Your software is assembled from proven parts, and only what is truly yours is made to measure.*

### What each thing is

| In the factory | In OpenFabric |
| --- | --- |
| Interchangeable part | A piece of software that is known to work: a payment, a login, a cart, a whole app |
| Go/no-go gauge | The guarantee that the piece does what it promises, in any language or framework |
| Shelves | The catalog, from small pieces to complete systems for an industry |
| Assembler on the line | Your AI assistant, assembling instead of reinventing |
| Hand fitting that remains | What makes your product unique. That is where the effort goes |
| Electric motor | The AI. It is the power, not the factory |

The gauge is what makes parts interchangeable: without it you are still in the steam workshop. The historical analogy follows Paul David, "The Dynamo and the Computer" (1990).

## First step: does it actually help?

The idea makes three promises: fewer tokens to reach correct software, vague prompts that still work, and any stack. Each one is a thesis to test, not a fact. The research is the means; the end is a decision about what to build.

**How it is tested.** Every claim is a numbered thesis with a success criterion written before the experiment runs. Controls that need no model show the experiment can fail, an exploratory run looks for floors and ceilings, and the result is published whether it helps the idea or not. The full protocol is in [docs/method.md](docs/method.md).

**The instrument.** [`bench/`](bench) builds the same checkout service in Next.js, Django, Spring Boot and Laravel under different treatments, and two hidden suites judge every result: 21 HTTP tests, plus 26 written independently from the task alone. A stack is an experimental factor here; the product stack is chosen from the results. See [bench/README.md](bench/README.md).

**Where it stands (December 2026).** With a real coding agent (Claude Code with Haiku), what makes the difference is an independent set of checks that the agent can run while it works, the gauge. In 132 runs over three services described as a client would, 62 of 66 services built with a gauge passed every test of an independent judge, against 13 of 66 without it and 0 of 33 written from scratch. The gauge alone cost 16% less than working from scratch. The catalog of verified pieces helped when there was no gauge, but it cost 1.8 times as much where it had a piece for the service, and next to a gauge it added nothing visible. Those gauges were made by hand with a larger model. The open question is whether a cheap agent can write one from the brief alone. See [E18](experiments/E18-cost-and-serious-defects/README.md) and [E19](experiments/E19-who-writes-the-gauge/README.md).

Two earlier exploratory runs, with one service that the catalog covered almost whole, had put the cost of the pieces at 37 to 59% of working from scratch ([E16](experiments/E16-agent-pilot/README.md), [E17](experiments/E17-brief-pilot/README.md)). That did not hold with other services.

Before that, every full-task run with a 7B local model scored zero on the hidden suites, in every arm, so the first theses are undecidable. The verdicts are in [docs/theses.md](docs/theses.md) and the records in [experiments/](experiments).

## Repository layout

```
docs/          vision, method, thesis registry, decisions, roadmap, instrument architecture
experiments/   one record per experiment: design, criteria, data, verdict
research/      literature and competitor studies
bench/         the instrument: task, arms, judge, harness and reference implementations
analysis/      the statistics: decision rule, simulator and analysis of runs.csv
LICENSE        Apache 2.0
```

Start with [docs/README.md](docs/README.md).

## License

Apache 2.0. See [LICENSE](LICENSE).
