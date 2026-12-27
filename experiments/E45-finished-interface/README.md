# E45: do finished pieces make a better interface than a designer that starts from nothing?

**Not decided yet: designed on 2026-12-27, before it runs.**

| Field | Value |
| --- | --- |
| Status | `designed`, exploratory |
| Thesis | None. It is about putting together in place of writing |
| Scope | Claude Code with Haiku, one finished application with 13 screens, Next.js |
| Proposed by | The assistant, on 2026-12-27. The owner has not confirmed it |
| Dates | 2026-12-27 |

## 1. Question

The line had no pieces for screens. Each session wrote its own style, and a session of design that only received good advice (`design.md`) changed the colours, tidied the forms and left on a computer a menu that takes a quarter of the screen. Does the same model do better when it puts together finished pieces?

## 2. Design

The same application, with the same server, whose screens are correct:

| Arm | What the session gets |
| --- | --- |
| `advice` | [`design.md`](../../bench/line/requests/design.md): how a good designer looks. Already built, 0.31 dollars |
| `pieces` | [`interface.md`](../../bench/line/requests/interface.md) and the folder [`pieces/interface`](../../bench/line/pieces/interface/README.md): the frame, lists, forms, money, what waits, what happened. They are made on Mantine (MIT) |

`pieces` begins from what `advice` left, after its last repair, because that is the application whose server is complete. So it begins from a better point than `advice` did.

**How they are judged.** The same program puts the same people and movements in both and takes the same pictures, on a computer and on a phone. Two readers who do not know what each one is, and do not see the code, choose in each pair with which one they would rather work, and why. The order of each pair is by lot. The assistant wrote the pieces, and does not judge. Apart, by program: accessibility failures of axe, screens wider than the phone, and the exam of the server.

## 3. Rule, fixed now

The pieces stay in the line if all of these hold:

- both readers prefer `pieces` in at least 70% of the pairs;
- it has no more serious or critical failures of axe than `advice`, and no screen wider than the phone;
- the exam of the server does not lose anything that passed (89 of 92);
- it costs less than 1.50 dollars.

**What the assistant expects:** they are preferred in 85% of the pairs, and they cost 0.80.

## 4. Limits known before

- One application and one session for each arm.
- The readers are models that look at pictures. They do not use the application, and they are not its people. The owner is, and what they say is worth more than this.
- The pieces were made after seeing what was wrong with `advice` in this same application.
