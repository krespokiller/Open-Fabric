# E62: the door

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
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
