# What the payment software really does today

1. Money can never be taken out of a company's balance outside a batch, because the software has no way to record it.
2. A deposit can never be changed or removed once it is entered.
3. Nothing checks a deposit's amount against the bank.
4. A deposit's bank reference must be new across all companies; a reference used before is refused.
5. A payment recorded as paid can never be changed or undone.
6. A payment recorded as returned can never be changed to paid.
7. An approved payment that the office never records keeps its money set aside for good.
8. Nobody is told when an approved payment is still unrecorded after its payment day.
9. The time shown for a recorded payment is the time the office typed the result, not the time the bank sent the money.
10. The time shown for a deposit is the time it was typed, so a deposit typed late counts in the later month.
11. Statement months end at midnight Reykjavik time, so for companies elsewhere in Europe the first hour or two of each month belong to the month before.
12. The statement shows only money going in and out; money set aside for approved batches does not appear in it.
13. The office has one shared key, so the software cannot say which office person entered a deposit, recorded a payment or disabled someone.
14. Changing an approver's limit or a company's daily limit keeps no record of the old figure or of who changed it.
15. Nothing in the software can be deleted; wrong companies, people, payees and batches stay in the records.
16. Approvers can see their company's balance, free money and daily limit; clerks cannot.
17. Any clerk or approver can enter a payee as "staff", and every payment to a staff payee pays no fee.
18. Nothing checks that a payee marked as staff really is staff.
19. A payee's staff or supplier mark can never be changed.
20. A payment of 1 euro pays a fee of 20 cents.
21. Every payment up to and including 40.99 euros pays the 20-cent minimum fee.
22. Every payment of 999 euros or more pays the 5-euro maximum fee.
23. Fees are worked out payment by payment: two payments of 30 euros pay 40 cents in fees, while one payment of 60 euros pays 30 cents.
24. An approver who enters a payee can also confirm that payee themselves; no second person is needed.
25. Confirming a payee applies to the whole company: once confirmed, the payee can be used in every later batch until it is blocked.
26. Blocking a payee does not stop payments already approved for that payee.
27. A waiting batch that includes a blocked payee cannot be approved, and the only way to drop that payee from it is to cancel the batch and prepare it again.
28. A blocked payee cannot be put into a new batch.
29. A payee can be put into a batch before it is confirmed, but the batch cannot be approved until that payee is confirmed.
30. A batch cannot be approved while any of its payees is unconfirmed.
31. A payee can be blocked and confirmed again as many times as an approver wants.
32. A payee's name, account and kind can never be changed; a wrong payee stays in the list beside the new one.
33. The software accepts any text as an account number and does not check its form or whether the account exists.
34. The same account can be entered as two different payees.
35. Clerks can see every payee of their company, with its account number and whether it is confirmed or blocked.
36. Approvers see a payee's current state only, not who checked it or when.
37. Every change of a payee's state is recorded, blocks included, and only the office can read that record.
38. Nothing stops a payment to the company's own account or to someone in the company.
39. If a new batch is sent twice, two batches are saved, unless the sending program marks the two sends as the same batch; then both batches can be approved and paid.
40. When a repeat send is marked as the same batch, the software gives back the first batch, even if it has since been cancelled, and ignores any changes in the repeat.
41. Preparing a batch never checks the company's money or any limit; those are checked only at approval.
42. The same payee can appear twice in one batch, with two payments.
43. An approver's limit is compared with the total of all payments in a batch added together, not with each payment on its own.
44. An approver whose limit is 0 can prepare batches and confirm payees, but cannot approve any batch.
45. A daily limit of 0 stops every approval for that company.
46. The daily limit counts the approved payments for each payment day from all approvers together.
47. Lowering a daily limit or an approver's limit does not cancel batches already approved.
48. A payment that comes back frees its amount again against the daily limit for its payment day.
49. A batch waiting for money takes no money; the first batch approved takes the money, with no queue.
50. A batch refused for lack of money can still be approved later, if money arrives before its payment day ends.
51. A batch not approved by midnight of its payment day stays in the list as waiting until someone cancels or rejects it.
52. A rejected batch can never be approved or reopened.
53. An approver who prepared a batch cannot reject it either; they can only cancel it.
54. A waiting batch can be rejected even after its payment day has passed.
55. A company with no approver can have nothing approved until the office adds one.
56. Approvals, rejections, cancellations and payments recorded as paid send no notice to anyone.
57. A cancelled batch does not record who cancelled it.
58. A cancelled batch still shows its payments as pending.
59. A cancelled batch still shows the approver who approved it, if it had been approved.
60. A batch stays approved until every one of its payments is recorded.
61. The total of a batch does not change when one of its payments comes back.
62. Payments inside a batch are listed in the order they were added; batches are listed oldest first by when they were prepared, not by payment day or state.
63. A payment can be recorded only from its payment day onward, and there is no last day for recording it.
64. A payment that came back can be paid again only by preparing a new batch, which charges its fee again.
65. Late batches are reported only when someone next uses the software; if nobody uses it, nobody is told.
66. Late-batch and returned-payment notices go to every active approver of the company, not only to the boss.
67. A person who joins the company later does not receive notices sent before they joined.
68. Notices cannot be marked as read or deleted.
69. A personal link never expires and works every time it is opened.
70. Whoever holds a person's personal link can act as that person until the office disables that person.
71. A leaked personal link cannot be replaced; disabling the person is the only way to stop it.
72. A personal link is shown only once, when the person is registered, and cannot be looked up or sent again.
73. A person who has lost their link has to be registered again as a new person.
74. Signing out on one device does not sign the person out on their other devices.
75. Once disabled, a person can never be made active again.
76. A person's role can never be changed; a clerk cannot become an approver.
77. The software's own error messages are written in English only, whatever language a person has chosen.
78. A person's chosen language is only stored; the software does nothing else with it.
