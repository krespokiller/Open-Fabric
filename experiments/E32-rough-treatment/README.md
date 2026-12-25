# E32: Treat the finished services rough

**Designed, not run.** On the chassis of [E30](../E30-chassis/README.md) 18 of 18 services passed both exams whole, against 9 from scratch, and then the reading of the failures showed that the whole gain is one mistake: dates that do not exist. The exams do not look at a restart, a database that goes down, how secrets are kept and other things that happen to a service in use. The 54 services are kept, so they can be looked at again without paying for any build. This experiment asks if the chassis protects from anything more than a bad date.

| Field | Value |
| --- | --- |
| Status | `designed`. Proposed by the assistant on 2026-12-25 |
| Kind | exploratory, after seeing the result of E30 |
| Theses | None |
| Research questions | RQ2 Assembly |
| Scope | The 54 services of E30: Claude Code with Haiku, Next.js, six businesses |

## 1. Verdict per thesis

None: exploratory.

## 2. Design

| Item | Value |
| --- | --- |
| Services | The 18 of `scratch`, the 18 of `advice` and the 18 of `chassis` of E30, as they were left. No agent touches them |
| The new exam | One author, another agent, chooses the kinds of trouble and writes the checks for the six businesses. It reads the complete briefs and the two old exams, so as not to repeat them. **It is not told that a library or a page exists, nor any result** |
| The list of kinds | Its own. The assistant tells it only that the old exams send requests to a service that is up, and that what is wanted is what happens to a service in use |
| What a check may ask | Only what the brief says or what no owner would discuss: nothing lost, nothing doubled, nobody sees what is not theirs, no secret in clear, the service comes back by itself. Not a taste, a code of status or a format |
| Measure | Checks passed of each service, one check by kind and business. A service that does not start fails all of them |

| Question | Rule, fixed now |
| --- | --- |
| **Does the chassis protect from more than a bad date?** | Yes if its services pass at least 15 points more of the checks than those of `scratch`, and are ahead in at least 5 of the 6 businesses. No under 5 points |
| **Is it the code and not the words?** | Yes if at least 10 points above `advice`. If `advice` is level or above, the page is enough for this part |
| Where does the chassis fail? | Each kind where it fails in 3 services or more is a fault to repair before anybody builds on it again |

**What the assistant expects:** `scratch` 60%, `advice` 75%, `chassis` 75%. The page has a line for nearly each thing of this kind, and nothing went wrong with it in the hazards.

## 3. Controls

| Control | How |
| --- | --- |
| The exam can be passed | A reference service for each business passes all, twice |
| The exam sees the fault | For each kind, a reference with that fault fails that check and no other |
| The author does not favour an arm | It knows of no arm. The request is published with the results |
| No check is taken out after seeing results | If one proves to be wrong, it is said, and the count is given with it and without it |

## 4. Results

None yet.

## 5. Deviations

None yet.

## 6. Limits

- The question comes from the result of E30, on the same services. It says where to look, and proves nothing about new ones.
- The assistant knows the list of the chassis, and a reviewer had told it which things the old exams do not see. The author of the new one does not know either.
- One machine and one copy of each service.

## 7. What changes

Nothing yet.
