# E34: The first whole line, from an idea to an application that opens in a browser

**Not decided yet. Stage 0 is running: can a cheap agent put screens on a finished server, and does a stranger manage to use them?** Every experiment until now ends at a server that no client can see. The owner asks for a line that a person enters with an idea and leaves with everything. This is the first time that all of it is tried together, on a small scale, to find where it breaks before measuring anything.

| Field | Value |
| --- | --- |
| Status | `designed` for stage 0. Stages 1 and 2 are a sketch. Proposed by the assistant on 2026-12-26 |
| Kind | exploratory |
| Dates | Stage 0 starts on 2026-12-26 |
| Theses | None yet |
| Research questions | RQ2 Assembly |
| Scope | Claude Code with Haiku, Next.js, businesses already used in [E33](../E33-chassis-or-sentence/README.md) |
| Tag and hash | None |
| Data | The request for screens: [`data/request-screens.md`](data/request-screens.md) |

## 1. Verdict per thesis

None. This experiment looks for what breaks; it confirms nothing.

## 2. Design

| Stage | What | Asks |
| --- | --- | --- |
| **0. Screens** | Two servers of E33 that passed everything, a salon and a payments business, built from scratch with one sentence. One session of Haiku for each puts screens on them, with one free request and no component library | Do the screens work for a stranger, and does the server stay whole? |
| 1. The line (sketch) | From a short idea: what was said is read back and what is missing is asked, server, common exam and repair, screens, a walk in the browser and repair, start with one command. Each station under 100,000 tokens of context | Where does it break, and what does each station cost? |
| 2. The comparison (sketch) | The line against one session that gets the same idea and the same answers | Is a line worth more than one good session? Its size and rule are written before it runs |

**Stage 0, what is measured,** each one written before anybody sees a screen:

| Question | How |
| --- | --- |
| Does the server stay as it was? | The three exams of E33 again: rules, hazards and rough treatment |
| Can a stranger do what they came for? | Eight tasks for each business in everyday words, written by an agent that reads only the brief. Another agent, which has not read the brief nor the code, does them in a real browser, the clients' tasks in the size of a phone. A task counts only if the server says afterwards that it happened |
| Is it accessible? | axe-core, an open-source checker, on each screen. It sees perhaps a third of the problems, and that is said |
| What does it cost? | Dollars, minutes and the largest context |

**What the assistant expects:** the server stays whole in both; 5 or 6 of 8 tasks are done; the screens look correct and plain; and each session goes over 100,000 tokens.

**What follows:** if a stranger does 6 of 8 tasks or more in both, stage 1 starts with this station as it is. If not, the failures are read, and the next try is with finished and accessible components in place of screens drawn from nothing.

## 3. Controls

| Control | How |
| --- | --- |
| The tasks are possible | Their author does each one through the calls of the server, before the screens are used |
| The one who uses the screens does not know the business | It gets the address, who it is and the task. Nothing else |
| The builder sees neither the exams nor the tasks | The sandbox of the harness |
| Nothing is claimed from two services | It is said in the verdict |

## 4. Results

### The tasks (2026-12-26)

Written from the briefs alone, before any screen was finished: [`bench/line/tasks/`](../../bench/line/tasks/). Eight for each business, five for clients on a phone, and two where the right end is that the business refuses. Proved through the calls of the two servers: 68 of 68 and 75 of 75 expectations hold, with wrong ways of doing each task among them.

- **Neither server can list its companies, branches or services by name.** The tasks use only names. If a screen asks for a number, the user is given it, and the task is counted apart.
- Not covered: what is only read, such as reports and balances, the first set-up, and some less common actions.

### The screens

Running.

## 5. Deviations

None yet.

## 6. Limits

- Two services, one session each. It is a look, not a measure.
- The one who uses the screens is a model. It does not tire, does not get annoyed and reads everything. A person has to do it before anything is believed about pleasant.

## 7. What changes

Nothing yet.
