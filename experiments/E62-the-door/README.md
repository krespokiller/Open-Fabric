# E62: the door

**Not taken, by one of its five lines. With the door the mean of the eight goes from 68.8% to 79.3%, and without it to 62.2%: the two servers that fall to 5% and 17% stay at 83% and 78%. But where nothing fell, the door kept 23 of the 46 tests that the correction wins, and 85% was asked for. Its guide let through what the owner wanted to stop.**

| Field | Value |
| --- | --- |
| Status | `reported`, exploratory |
| Thesis | None: it chooses a piece of the line |
| Scope | Claude Code with Haiku, Next.js, the eight servers of [E39](../E39-show-it-to-the-client/README.md) and what their simulated clients answered |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

Three times the same thing has left a server almost useless: in the large application of [E53](../E53-from-the-idea/README.md), in lending-2 of [E39](../E39-show-it-to-the-client/README.md) and in salon-1 of [E61](../E61-tell-it-in-stories/README.md). The client says "that always goes with it", and the correction refuses every call that does not carry it, also the calls of whoever was calling before. A sentence in the request did not prevent it, the machine of the calls respects it because the client said it, and the client, asked again, confirms it.

Large companies do not choose between obeying the owner and breaking the others. What is new is asked from whoever knows the new version, those of before go through and it is noted, and somebody decides the day that they do not. It is a piece, it is always the same, and until now each session decided it for itself.

## 2. What is tried

[`pieces/door`](../../bench/line/pieces/door/README.md): one function, two tables, and its guide.

From the eight servers of E39 before their correction, with the same list and the same answers, two arms and a pair for each server:

| Arm | Request | Door |
| --- | --- | --- |
| `plain` | [the usual one](data/request-plain.md), with its sentence about a call without the new datum | no |
| `door` | [the same](data/request-door.md), with another in the place of that sentence | copied in the project |

16 corrections. All sum up early. The one that goes first alternates.

## 3. Controls

| Risk | What is done |
| --- | --- |
| The request of E39 was another, and older | `plain` is run again with the one of today, and E39 is not compared |
| The door is used to do nothing of what the owner asked | The exam is passed a second time with the header of whoever knows the new version. If nothing changes in any server, nobody is asking for anything. A reader looks in each server at whether what the client made required goes through the door, and whether the owner can see it and close it |
| It lets through what was already refused | The tests that passed and are lost |

## 4. Rule, fixed now

Rules and hazards together, each server with its share, with the exam as it is.

**The door goes into the line** if:

1. with `door`, one server at most loses 8 tests or more;
2. its mean is at least 8 points above the start, and at least as high as that of `plain`;
3. of the tests that `plain` wins in the servers where it loses fewer than 8, `door` wins at least 85%;
4. the reader finds that in at least 6 of the 8 servers what the client made required is asked through the door from whoever knows the new version, or that there was nothing of that kind;
5. both arms cost 3 dollars at most.

**What the assistant expects:** that no server falls with `door` and that two or three do with `plain`; 82% against 68%. The fourth line is the one in danger: a session may see that a call has to go through and not tell the owner.

## 5. Limits known before

- Three of the falls that it was made for are among these servers or their sisters. It has to be repeated on others.
- The exam is a program from before. It can only say that those of before go on; that the owner is well served is looked at by a reader.

## 6. Results (2026-12-27)

16 corrections, 2.27 dollars. Rules and hazards together, with the exam as it is: [`data/marks.csv`](data/marks.csv). The last column is the same server when the exam says that it knows the new version.

| Server | Before | `plain` | `door` | Lost with `plain`, with `door` | Won with `plain`, with `door` | `door`, asked as a new program |
| --- | --- | --- | --- | --- | --- | --- |
| salon-1 | 56% | 64% | 65% | 0, 1 | 8, 10 | 5% |
| salon-2 | 62% | 83% | 83% | 8, 8 | 28, 28 | 83% |
| payouts-1 | 76% | 84% | 78% | 0, 0 | 7, 2 | 84% |
| payouts-2 | 76% | 77% | 96% | 12, 0 | 13, 17 | 96% |
| lending-1 | 80% | 85% | 77% | 5, 5 | 9, 3 | 79% |
| lending-2 | 77% | 5% | 83% | 61, 6 | 0, 11 | 5% |
| marketplace-1 | 67% | 17% | 78% | 46, 3 | 4, 12 | 15% |
| marketplace-2 | 57% | 83% | 72% | 0, 0 | 22, 13 | 81% |
| **Mean** | **68.8%** | **62.2%** | **79.3%** | | | |

| Asked for | Result | Met |
| --- | --- | --- |
| With `door`, one server at most loses 8 or more | one, salon-2 | yes |
| 8 points over the start, and not under `plain` | 10.5, and 17.1 over it | yes |
| 85% of what `plain` wins where it does not fall | 23 of 46 | **no** |
| In 6 of 8, what became required is asked through the door from who knows the new version, or there was none | not settled: see below | |
| 3 dollars at most | 2.27 | yes |

The assistant expected 82% and 68%, and that the fourth line would be the one in danger.

**Why it wins less.** A reader (a session of another model) looked at what each session had put behind the door. There were 15 rules in seven servers. Four asked for a datum or a step that the call did not bring. **Five were about who may do something, how much or in what state, and of four of them a sensible owner would not want anybody to go through.** Six were of other kinds. In other servers the same kinds were refused to everybody, so each session drew the line in its own place. That fits payouts-1 and marketplace-2, where asking as a new program gives back most of what is missing. It does not explain lending-1.

The guide of the piece said that a new permission also went through the door. That was wrong, and it was written by the assistant.

**A fault of the piece.** To close a rule that nobody had met yet did nothing and said that it had. It is put right in the next cut, with a test. The piece as it was tried is in the commit `ba4a11e`.

**What the owner sees.** In all of them an address of the office shows who goes through. In five of the seven the view was only partly right, for the fault above. In four, what went through was not marked.

In one archive the closing text of the session named a folder of the machine, and it was replaced by `<work>`.

**An incident with the instrument.** marketplace-1 did not start in its first exam, because its session had written in the project the port that the request of the trial used. The port was put back and it was examined again. The first attempt is not counted.
