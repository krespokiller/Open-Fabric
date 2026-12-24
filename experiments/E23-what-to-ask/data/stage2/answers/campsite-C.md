1. A guest is still on the pitch after the day `to`. Should the stay stay `arrived` and keep the pitch blocked, should the extra nights be charged, and at what price?
Answer: It stays `arrived` until reception records the departure, and until then nobody else can arrive on that pitch. The bill is only for the nights from `from` to `to`.

2. A guest's booked stay has passed its `from` day and the guest never arrives or cancels: should it keep blocking the pitch and counting as sleeping, with the full bill, or should reception be able to mark it as a no-show, release the pitch, and charge a fee?
Answer: While it is `booked` it keeps the pitch, counts as sleeping and has the full bill. Reception can cancel it, which frees the pitch, and then the bill is the `night_minor` of the pitch, once.

3. When a stay is cancelled after the free period, should any money the guest has already paid above the fee be refunded automatically at the moment of cancelling, or should reception record that refund at the desk?
Answer: Nothing is automatic: reception gives it back at the desk and writes down the refund. Until then `due_minor` is negative, because we owe that money to the guest.

4. A booked guest does not arrive and the day `from` has passed. Does the stay keep the pitch blocked, is it cancelled automatically, and what does it cost?
Answer: It is not cancelled automatically: it keeps the pitch and costs all its nights until the guest or reception cancels it. If it is cancelled then, it costs the `night_minor` of the pitch, once.

5. If an arrived guest is still on the pitch after the day `to`, should reception be able to record the departure on a later day, should those extra nights be charged, and how should the stay be corrected?
Answer: Yes, reception can record it on a later day when `due_minor` is `0`, and the bill is only for the nights from `from` to `to`. If the stay has to be longer, reception can change its `to`.

6. Can reception or the back office waive or reduce the late-cancellation fee, for example when we caused the cancellation or the guest has an emergency? If so, who may do it and how should it be recorded?
Answer: No. The charge is the same whoever cancels, and I have no exceptions.

7. When a cancellation or a changed stay leaves the amount paid above the new total, should the excess be refunded automatically, or stay as money owed for reception to refund at the desk?
Answer: Nothing is automatic: reception gives it back at the desk and writes down the refund. Until then `due_minor` is negative, because we owe that money to the guest.

8. When a stay is cancelled after the guest has already paid more than the cancellation charge, should the excess be refunded automatically, or kept as credit that reception refunds at the desk?
Answer: Nothing is automatic: reception gives it back at the desk and writes down the refund. Until then `due_minor` is negative, because we owe that money to the guest.

9. What happens to a booked stay whose guest never arrives: should it be closed automatically at some point (and with which status), should the full stay be charged, and should it keep blocking its pitch, counting toward the dog limit and counting in the sleeping numbers?
Answer: It stays `booked` until the guest or reception cancels it: until then it keeps its pitch, counts for the dogs and for `sleeping`, and has the full bill for all its nights. If it is cancelled then, the bill is the `night_minor` of the pitch, once.

10. For the limit of 4 dogs a night, do the nights a dog stayed before the guest left early still count toward the limit?
Answer: A stay that has left does not count for the dog limit at all, for any of its nights.

11. When a change to a booked or arrived stay makes the bill smaller than what has already been paid, should the difference be refunded automatically, or kept as money owed to the guest for reception to refund at the desk?
Answer: Nothing is automatic: reception gives it back at the desk and writes down the refund. Until then `due_minor` is negative, because we owe that money to the guest.

12. If a guest is still on the pitch after the day `to`, may reception record the departure? Are the extra nights charged, at what price, and does the pitch stay blocked until they leave?
Answer: Yes, when `due_minor` is `0`, and the bill is only for the nights from `from` to `to`. Others can book the pitch from the day `to`, but nobody can arrive there until reception records the departure.

13. Can reception or the back office ever go over the limit of 4 dogs on a night? If so, who must approve it?
Answer: No, never more than 4 stays with a dog on any night.

14. When a guest leaves before `to`, should the stay keep its original `to` in its record and in the bill, or should `to` move to the day they left?
Answer: It keeps its original `to`, and the guest pays all the nights up to it, also if they leave early. The pitch can be booked again from the day they left.

15. Should a cancel on an arrived stay be refused or allowed? If a guest has arrived and then wants to go, what should reception do?
Answer: Refuse it, only a `booked` stay can be cancelled. Reception records the departure when `due_minor` is `0`, and the guest pays all the nights up to `to`.

16. If a change adds a dog to an arrived stay, should the limit be checked for the nights already passed, and what happens if it is full on those nights?
Answer: A changed stay follows the same rules as a new one, so the limit is for every night of the stay. If any of them already has 4 stays with a dog, refuse the change.

17. For a late cancellation, the charge is one `night_minor`: if the stay starts in July or August, should the 30% surcharge apply to that charge?
Answer: No, the charge is the plain `night_minor`, once, and nothing else.

18. May guests change their own stays at any time, or are there deadlines or fees for changing dates or extras, for example no changes within 7 days of arrival?
Answer: A guest can change their stay up to and including the third day before `from`. Later only reception can change it.

19. Is changing `to` on an arrived stay how an early departure is recorded? If so, is the guest still billed for the nights as originally booked?
Answer: No, reception records the departure with the leave call. The guest still pays all the nights up to `to`.

20. When 30% is added to a `night_minor` that does not come out in whole cents, should the result be rounded down, rounded to the nearest cent, or rounded up?
Answer: To the nearest cent, with half a cent up. Round each amount of the bill only once, at the end, not night by night.
