1. If a member owes money, should they be stopped from borrowing, reserving, or renewing until they pay? If not, is there any limit on how much a member may owe?
Answer: From 1000 cents owed, that amount included, a member cannot borrow, renew or reserve. They can again when they owe less than 1000.

2. Can a member with money owed (owed_minor above 0) borrow, reserve, renew, or collect a held copy until they pay? If some amount is fine, what is it?
Answer: From 1000 cents owed, that amount included, a member cannot borrow, renew or reserve. They can again when they owe less than 1000. Collecting a held copy is borrowing, so it is the same.

3. If a member owes money (`owed_minor` above 0), should they be refused new loans, new reservations, renewals, and collecting a held copy? If so, from what amount, or is any debt enough?
Answer: From 1000 cents owed, that amount included, a member cannot borrow, renew or reserve. They can again when they owe less than 1000. Collecting a held copy is borrowing, so it is the same.

4. When a loan is renewed, is its new due date 21 days after the day of the renewal, or 21 days after the current due date?
Answer: It moves 14 days, counted from the due_on that the loan had, not from the day of the renewal.

5. When a loan is renewed, is the new due date 21 days after the day of the renewal, or 21 days after the current due date?
Answer: It moves 14 days, counted from the due_on that the loan had, not from the day of the renewal.

6. If a member has a late open loan, can they still borrow, reserve, or renew any other loan?
Answer: A member with a late loan cannot borrow anything else until that loan is closed, but they can still reserve. A loan that is itself late cannot be renewed; their other loans follow the renewal rules in the brief.

7. When a reserved copy is being held for a member and that reservation expires or is cancelled, does the copy go to the next waiting reservation for that title, or does it become available?
Answer: A held copy that the member does not take in the end, because the reservation expires or is cancelled, is treated like one that has just come back. It is held for the next waiting reservation from that day, or becomes available if there is none.

8. When a member does not collect a ready copy by collect_by, what happens to that copy: does it go to the next waiting reservation for the title, or does it become available?
Answer: A held copy that the member does not take in the end, because the reservation expires or is cancelled, is treated like one that has just come back. It is held for the next waiting reservation from that day, or becomes available if there is none.

9. When a loan is renewed, how many days does it gain: 21 days after the old `due_on`, or 21 days after the day of renewal when that is later?
Answer: It moves 14 days, counted from the due_on that the loan had, not from the day of the renewal.

10. Can the back office open a day that is earlier than the latest day already opened, or open the same day twice? If so, what happens to loans, returns, and reservation expiries already recorded for the later days?
Answer: No. Only a day later than the one that is open now can be opened; the same day or an earlier one is refused. So nothing already recorded on later days is touched.

11. When a member cancels a ready reservation, what happens to the copy held for them: does it go to the next waiting reservation, or does it become available?
Answer: A held copy that the member does not take in the end, because the reservation expires or is cancelled, is treated like one that has just come back. It is held for the next waiting reservation from that day, or becomes available if there is none.

12. When a `ready` reservation expires or the member cancels it, does the held copy go to the next `waiting` reservation for that title, or does it become `available`?
Answer: A held copy that the member does not take in the end, because the reservation expires or is cancelled, is treated like one that has just come back. It is held for the next waiting reservation from that day, or becomes available if there is none.

13. When a lost copy turns up and its loan is closed as returned, should it go to waiting reservations the same way a returned copy does? Should the loan's closing day change to the day it turned up?
Answer: Yes, it is a copy that comes back like any other. And yes, the loan is closed again on the day it turned up, with the charge calculated as for a return on that day.

14. Can a payment be larger than what the member owes, leaving a credit? If so, is the credit used against later charges or paid back in cash? Must a payment be more than zero?
Answer: They can pay a part of what they owe, but a payment for more than they owe is refused, so there is never a credit from it. For zero or negative payments, I do not mind. Do what is usual.

15. Do closed days ever get opened in the system? If a `due_on` or `collect_by` falls on a day with nothing opened, is the loan late or the reservation expired on the next day that is opened?
Answer: No, we skip the days when we are closed, but they count as days like any other. So yes, on the next day that is opened after that date the loan is late, or the reservation has expired.

16. When a child loses a copy, do they pay the full price of the title, or half of it like their late charges?
Answer: The child pays the full price of the title. The half is only for late charges.

17. Can a member with a late open loan still borrow or reserve other titles, or does lateness block only renewals?
Answer: A member with a late loan cannot borrow anything else until that loan is closed, but they can still reserve. And a loan that is itself late cannot be renewed.

18. Can the back office open a day earlier than the latest day already opened, such as yesterday's papers after today is open? Can a day that is already open be opened again, and does that move the entries made on it?
Answer: No. Only a day later than the one that is open now can be opened; the same day or an earlier one is refused. So nothing already recorded on later days is touched.

19. Can a payment be more than what the member owes, leaving them with a credit? Are zero or negative payments refused?
Answer: They can pay a part of what they owe, but a payment for more than they owe is refused, so there is never a credit from it. For zero or negative payments, I do not mind. Do what is usual.

20. Can the back office open a day earlier than the last day opened, or open the same day twice? If it can, do the loans, charges, and expiries already recorded on the later days stay as they are?
Answer: No. Only a day later than the one that is open now can be opened; the same day or an earlier one is refused. So nothing already recorded on later days is touched.
