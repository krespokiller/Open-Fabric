# E34: The first whole line, from an idea to an application that opens in a browser

**Stage 0: yes. One session of Haiku, for about 30 cents, puts screens on a finished server, and a stranger does with them the 8 tasks of 8 in the two businesses. The servers stay whole. The screens are clear and plain, and nobody would call them beautiful.** **Stage 1: the whole line works from an idea of 110 words to an application in the browser, for about a dollar and 25 minutes, and what comes out cannot be trusted yet.** The servers pass 81, 76, 46 and 7% of the rules of their business, the last one mostly by a fault of our material, and 90% was asked. Stage 2 does not start. Where the causes are known, they are of the order and hardly ever of the builder. Every experiment until now ends at a server that no client can see. The owner asks for a line that a person enters with an idea and leaves with everything. This is the first time that all of it is tried together, on a small scale, to find where it breaks before measuring anything.

| Field | Value |
| --- | --- |
| Status | Stage 0 and stage 1 `reported`, with the causes of the two servers of payments and not those of the salons. Stage 2 is a sketch and does not start. Proposed by the assistant on 2026-12-26 |
| Kind | exploratory |
| Dates | Stages 0 and 1: 2026-12-26 |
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

### Stage 1, written on 2026-12-26 before it runs

Four lines, two for each business. Each one goes from an idea of about 110 words to an application, through three sessions of Haiku that share only what is written.

| Station | Goes in | Comes out |
| --- | --- | --- |
| Order | The idea, and a client who answers | [The talk](../../bench/line/talk.mjs), read back and corrected, and an order in words |
| Server | The order and a technical annex | The server |
| Screens | The server, the order and the annex, with the request of stage 0 | The application |

- **The client is another Haiku that forgets.** It knows its business whole, answers what it is asked and corrects what is said wrong. What nobody asks about, it brings up two things at most, each time that it is asked in general.
- **The annex exists for the exams.** It gives addresses and names of fields, which no client would. It was written by an agent apart, which says that it gives away in part 2 of the 36 rules of the salon and 1 of the 36 of the payments, and lists smaller hints. This makes the task easier than in life.
- **The common exam and the repair are left for later.** First, what comes out without them.

| Question | How | Rule, fixed now |
| --- | --- | --- |
| How much of the business reaches the order? | A reader who did not see the talk marks the 36 rules in each order: said, said wrong, absent | It is counted |
| Is the server right? | The three exams | In E33, with the whole brief, a service failed about one check of rules in a hundred |
| Can a stranger use it? | The same 8 tasks, another user for each application | |
| **Does stage 2 start?** | | If in the four lines the server passes 90% of its rules or more and 6 tasks of 8 or more are done, the line is compared with one single session. If not, the station that loses most is repaired first |

**What the assistant expects:** the order holds about 75% of the rules, because the client forgets and nobody asks for all; the servers pass 80 to 85% of their exams of rules; 6 of 8 tasks. So stage 2 does not start yet, and the station to repair is the order. About 0.60 dollars for each line.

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

### The screens (2026-12-26)

| | Salon | Payments |
| --- | --- | --- |
| **Tasks done, and confirmed by the server** | **8 of 8** | **8 of 8** |
| Of them, refusals that the user understood | 2 of 2 | 2 of 2 |
| Tasks that needed a number that a person would not have | 0 | 0 |
| Rules, hazards and rough treatment, with the screens on | 67 of 67, 28 of 28, 20 of 20 | 54 of 54, 28 of 28, 20 of 20 |
| Screens with a fault that axe-core sees | 0 of 26 | 20 of 64, all of order of headings or repeated names of regions |
| Cost, minutes | 0.29 dollars, 10.4 | 0.35 dollars, 9.8 |
| Largest context, tokens | 150,098 | 158,693 |

- **It filled the hole by itself.** Neither server lists its branches, services or companies. Both sessions added those calls beside, without touching the ones that were there.
- **Nobody told it to look after the keys, beyond one line, and it did:** they stay in a cookie that the page cannot read.
- **What the users complained about,** in their words and in both: signing in by pasting a long key; "UTC" and no currency; a rule that appears only after confirming; a refusal that does not say who can help; everything of the office in one page; tables cut on the phone.
- **Two of those come from the brief,** which does not name a currency nor a time zone. No exam of a server would have seen it. The interview has to ask it.
- **How it looks:** tidy, readable, the same grey cards in both. It does not look like the business of anybody. That part of the goal, an interface made with the person in a pleasant way, is not touched yet.
- **The assistant expected** 5 or 6 tasks of 8 and was too pessimistic. It was right about the context: both sessions go over 100,000 tokens, where each one costs five times more.

By the rule written before, stage 1 starts with this station as it is.

### The first station, tried on an invented bakery (2026-12-26)

[`bench/line/talk.mjs`](../../bench/line/talk.mjs): one Haiku takes the order and another plays the client, as a conversation and with no script of questions; at the end it is read back and corrected. On a bakery that belongs to no exam, 11 turns brought out every rule that the client knew, about ten, with the money, the city and how people get in, for 1.8 cents and two minutes. It is a trial of the tool and not a result: its client knows little and answers everything.

### Stage 1: how much of the business reached the orders (2026-12-26)

Two readers who did not see each other marked the 36 rules in each order. They agree on whether the rule is there in 140 of 144. Marks in [`data/stage1/orders.csv`](data/stage1/orders.csv).

| Order | Rounds of questions | Said whole, reader 1 and 2 | Absent, reader 1 and 2 |
| --- | --- | --- | --- |
| Salon 1 | 4 | 21, 21 | 10, 10 |
| Salon 2 | 8 | 11, 12 | 16, 17 |
| Payments 1 | 4 | 17, 16 | 18, 18 |
| Payments 2 | 5 | 14, 14 | 15, 16 |
| **All** | | **63 of 144 (44%), both readers** | 59, 61 |

- **The assistant expected 75% and it is 44%.**
- **Nobody asked:** 73 of the 81 that are not whole for one reader, 75 of 81 for the other. Writing the order lost one.
- The readers say that what is lost most is an action that is repeated, the order of the lists, who sees what and what they are answered, and what happens to the rest when something changes.
- **It does not say yet that the servers are wrong.** A builder may decide well what nobody said. The exams answer that.

### Stage 1: the four applications (2026-12-26)

All the data in [`data/stage1/applications.csv`](data/stage1/applications.csv).

| | Salon 1 | Payments 1 | Salon 2 | Payments 2 |
| --- | --- | --- | --- | --- |
| Rules of the business that the server passes | 54 of 67 (81%) | 41 of 54 (76%) | 31 of 67 (46%) | 4 of 54 (7%) |
| Hazards | 27 of 28 | 23 of 28 | 19 of 28 | 4 of 28 |
| Tasks that a stranger did, confirmed by the server | 7 of 8 | 7 of 8 | not tried: it refused the sample data | 8 of 8 |
| Rough treatment | lost | 19 of 20, 1 without judging | lost | none could be judged |
| Cost of the three stations, dollars | 1.42 | 0.77 | 0.87 | 1.01 |
| Minutes, without the talk | 28.9 | 21.4 | 23.6 | 27.1 |

- **By the rule, stage 2 does not start.** It asked for 90% of the rules in the four, and none reaches it.
- **The screens broke nothing:** each server fails exactly the same tests before and after them.
- **The two tasks that failed are of the same kind.** The application had to refuse, let it through, and the user went away happy. When a rule is missing nothing looks broken. Using the application does not find it; an exam does, or somebody who knows the business.
- **Payments 2 looks like a contradiction:** 4 of 54 in the exam and 8 of 8 tasks done in the browser. It is explained below: its 7% is not the quality of that server.
- The assistant expected 75% of the rules in the order (it was 44%), 80 to 85% in the servers (81, 76, 46 and 7) and 6 of 8 tasks (7, 7 and 8).

### Why they failed (2026-12-27)

An agent apart looked for the first cause of each failure, by changing it and seeing which tests come back. The machine restarted before it reached the two salons. Its report is [`data/stage1/diagnosis.md`](data/stage1/diagnosis.md), and the causes are in [`data/stage1/roots.csv`](data/stage1/roots.csv).

- **Payments 2 is explained, and its 7% is mostly a fault of our material.** The order asked for account numbers as the banks have them, our exam makes them up, and the annex did not say which was right. With that check taken out it goes from 4 to 36 of 54, and from 4 to 22 of 28. By the rule it does not pass all the same.
- **Payments 1 has 13 causes, and with the 13 put right it passes both exams whole.** Twelve are things that nobody asked, and one an annex that can be read in two ways. None is of the builder.
- **In both, 26 of 31 causes are of the order, 3 of an annex against it or not clear, and 2 of the builder.** In the second server all but one were only read, not proved.
- **What was not asked does not always come out wrong:** of 18 rules absent from the order of payments 1, the builder decided 5 well by itself.

## 5. Deviations

- **The machine restarted on 2026-12-27 and its disk went back about 15 hours.** The four applications, their talks and orders, the reports of the users and the rough exam of the two salons are lost. What is here was written from the results already printed. The causes of the failures can no longer be proved on those servers.
- The first start of the exams filled the disk with copies. They were started again, without dependencies, for the three applications whose copy was not whole.
- Salon 2 had no user, because the script that fills it with sample data stopped at a refusal of the server.
- In stage 0 too the users were a larger model, Sonnet, and not the one that made the screens. It was not said in the design.
- One of the two users stopped the browser of the other by mistake. The other had finished.

## 6. Limits

- Two services, one session each. It is a look, not a measure.
- The one who uses the screens is a model. It does not tire, does not get annoyed and reads everything. A person has to do it before anything is believed about pleasant.

## 7. What changes

- The screens are not the hard part that was feared, when the server is right and the brief is complete.
- The interview asks three things more: the currency, the time zone and how people sign in.
- The look needs a station of its own, with the client in front.
- **The builder is not the station to repair.** What it is not told is. The next experiment gives every order a house standard, [`bench/line/house/standard.md`](../../bench/line/house/standard.md), with how the software has to behave and no rule of the business.
- **The annex has to say what each field accepts,** and not only its type.
- What each station makes is kept in the repository as soon as it ends.
