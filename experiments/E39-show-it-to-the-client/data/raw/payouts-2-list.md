# How the payments system behaves today

1. Bank details are not checked: any text of up to 200 characters is accepted as a payee's account.
2. Two payees can have exactly the same bank details.
3. Changing a payee's bank details makes that payee new again, and the old bank details are not kept.
4. A clerk can change a blocked payee's bank details, which ends the block; the payee then needs confirming again.
5. The system does not show who confirmed a payee, or when.
6. The system does not show who blocked a payee, or when.
7. Blocking a payee does not take them out of batches already made or approved.
8. A blocked payee in an approved batch is not paid: the payment waits and its money stays set aside.
9. If the bank details of a payee in an approved batch change, that payment waits until the payee is confirmed again.
10. The office can record a payment as sent on any day, including before its payment day; the system does not check the day.
11. The office cannot record a payment as sent unless its payee is confirmed at that moment.
12. The office can record an unsent payment as returned without any check on the payee.
13. A payment sent and later returned gives back its full amount and its fee.
14. A payment returned before it was sent releases its set-aside money, and nothing else moves.
15. A payment recorded as returned can never be recorded as sent.
16. The same payee can appear several times in one batch, and each line is paid on its own.
17. A payee can be put into a batch before being confirmed; the batch then cannot be approved until the payee is confirmed.
18. A blocked payee cannot be put into a new batch.
19. A batch can be made for more than the company's daily limit or more than the money it holds; the system refuses only when someone tries to approve it.
20. Approval is refused when the company's money, less the money already set aside, is smaller than the batch plus its fees.
21. A batch refused for lack of money waits, and can still be approved after a deposit, as long as its payment day has not passed.
22. Approving a batch moves no money; it only sets aside the amounts and fees of its payments.
23. The company's balance goes down only when a payment is recorded as sent.
24. The company pays the amount of each payment plus its fee.
25. The 20-cent minimum fee applies to each payment, so a 10-euro supplier payment costs 20 cents in fees.
26. A fee is taken only when a payment is recorded as sent; a payment returned before that costs nothing.
27. A payment of one cent is accepted.
28. The office can set any daily limit, including zero, and the new limit applies at once to batches not yet approved.
29. Lowering a daily limit does not cancel batches already approved.
30. The office can set any approver's limit, including zero, and the new limit applies at once to that approver's waiting batches.
31. A batch above an approver's limit can be made, but that approver cannot approve it.
32. A limit change overwrites the old limit; the old figure is not kept.
33. A batch counts against the daily limit of its payment day from the moment it is approved.
34. Returned payments and cancelled batches give back their room under the daily limit.
35. Wage payments to staff count towards the daily limit and the approver limit like any other payment.
36. The office uses one shared login, and the system does not record which office person recorded a payment or deposit.
37. Payees, batches and payments can never be deleted, and a deposit cannot be reversed.
38. A deposit's bank reference cannot be used twice in the whole system, even by two different companies.
39. Bank references are compared exactly: capitals and spaces count, so "ABC" and "abc" are different.
40. The office can note a bank reference for an outgoing payment again and again, and each note replaces the one before.
41. The same bank reference can be noted on several outgoing payments.
42. A bank reference can only be noted once the payment has been sent or returned.
43. The statement shows only money coming in, payments sent, fees and returns.
44. The statement does not show approvals, rejections, cancellations, payee changes or limit changes.
45. The statement lists each movement at the time the office recorded it, not on the payment day.
46. The statement shows the fee of each payment on its own line.
47. Approvers and the office see the company's balance, the money set aside and the daily limit in the statement.
48. A statement can be asked for any month, past or future, with no limit on how far back.
49. Clerks cannot see any money figures or any statement.
50. Clerks see every batch of their company, not only the ones they prepared.
51. Clerks and approvers see every payee's bank details.
52. A batch shows who prepared it and who approved it only as a number.
53. An approver may reject a batch they prepared themselves.
54. A batch can be rejected at any time while it waits, even after its payment day has passed.
55. A rejected batch can never be approved later.
56. A waiting batch whose payment day has passed can no longer be approved, but it can still be rejected or cancelled.
57. Cancelling a batch asks for no reason and leaves no note.
58. An approved batch cannot be cancelled once any of its payments has been sent, even if its other payments have not.
59. Once the payment day arrives, the unsent payments of an approved batch can only be closed by the office returning them.
60. The company cannot cancel one payment of a batch; only the whole batch can be cancelled.
61. The office can return one unsent payment of an approved batch, and the rest of the batch goes on.
62. An approved batch is marked finished once none of its payments is unsent, even if some of them were returned.
63. A cancelled batch stays on record with its unsent payments, and the office cannot record any of them.
64. In a batch, payments already sent come first, in the order they were sent; unsent payments follow.
65. Batches are listed in the order they were made, and payees in the order they were added.
66. If the company's tool sends the same batch twice with its repeat mark, the first batch comes back as it now is, even if the second send differs.
67. Without that repeat mark, sending the same batch twice makes two batches.
68. The same repeat mark sent by two different people makes two batches.
69. Removing an approver leaves their batches, approvals and payees as they are.
70. A waiting batch made by a removed person can still be approved by another approver.
71. The system allows the only approver of a company to be removed; then nothing in that company can be approved.
72. A removed person cannot be given a new link; they must be registered again as a new person.
73. One person can be registered twice in the same company, and then can approve their own batch under the other login.
74. A link that is never opened stops working 7 days after it was issued.
75. An opened link does not expire by time; it lasts until the person logs out, is removed or is given a new link.
76. When a new link is given, the old one stops working at once.
77. When someone logs out, their link stops working at once, and only the office can give them a new one.
78. A person who has logged out can be given a new link and works again.
79. The system sends no emails or messages to anyone.
80. Amounts carry no currency, and payees carry no country; the system does not check either.
