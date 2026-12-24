1. How is `ready_by` worked out for each order: how many days after the `drop_off` day, is it a different number for express orders, and does it change when staff receive the order with different lines or a different day?
2. For the monthly sales report, does an order belong to the month of its `drop_off` day, of its booking, or of its collection? Are cancelled orders left out, and what about orders still booked or received when the report runs?
3. Can a member of staff or a customer be deactivated, for example when someone leaves, and what happens to their open orders and their key?
4. When a customer is created with a phone number that is already in use, should the counter get back the existing customer or a refusal? Besides spaces, which differences count as the same number (dashes, a leading `+`, a country code instead of a leading `0`)?
5. Are the prepaid balances in the notebook to be entered as top-ups when we start, and who may enter them?
6. Besides Sundays, are there days the shop is closed, such as public holidays like Christmas or New Year's Day, when no order may be booked and no step may be recorded?
7. If a customer cannot pay the storage fee at collection, is the collection refused, or is the fee left owing and taken from their overdraft?
8. Are the 30 free days after the ready day counted as calendar days, including Sundays and the other days we are closed, and is the first chargeable day the 31st day or the 30th?
9. At receiving, can staff add a service that is not on the order, a service marked not offered, or a code that is not on the price list at all? If so, which price applies?
10. Does a customer's own `GET /orders` also leave out cancelled orders, or do they see them? The brief's sentence on leaving out cancelled orders sits under the staff list, so please confirm both lists.
11. For `Idempotency-Key`: if the same key arrives with a different amount or different lines, what should happen? Is a refused first attempt remembered, so that a retry gets the same refusal? How long are keys kept?
12. Can staff type a step `day` in the future, and how far back can they backdate one? Does a backdated or future day change storage fees or the report?
13. Is the storage fee added to the order's `total_minor` and `charged_minor`, and does it count in the sales report for the month it is charged?
14. Must the member of staff who collects an order be different from the one who received it or the one who marked it `ready`, or is the separation rule only for `ready`?
15. Can staff remove a line at receive (for example by sending quantity 0), and can an order be received with no pieces at all?
16. For the 100-piece daily limit, do we count the pieces booked or the pieces actually received, and do pieces received above the limit count against later bookings for that day?
17. When a customer with a negative balance tops up, does the 10% gift apply to the whole amount, or only to the part that goes above zero?
18. When staff change the lines at receive, is the 10-piece discount worked out again on the new count, and does an express order stay express?
19. Is a cancellation refund calculated from `charged_minor` (what was actually taken from the balance, including any earlier give-backs)?
20. Does the bonus of 500 for every fifth `collected` order count all collected orders since the customer was created, including express orders and orders with a storage fee?
