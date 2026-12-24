1. How is `ready_by` worked out for each order: how many days after the `drop_off` day, is it a different number for express orders, and does it change when staff receive the order with different lines or a different day?
2. How is `ready_by` set for each order: how many days after the drop-off day for each service, do express orders have a shorter time, and are Sundays skipped when counting?
3. How is an order's `ready_by` set (from the drop-off day, from express or not, a number of days, or a time of day), and is an order that becomes `ready` on its `ready_by` day on time? Is the 20% late give-back paid only once per order?
4. When an order is `ready` later than its `ready_by`, is the 20% given back from the current `total_minor` or from `charged_minor`, and can it happen only once even if the order's lines change afterwards?
5. For the monthly sales report, which date puts an order in a month (drop-off, booking, ready or collection), and does the report count cancelled orders and the 50% we keep on late cancellations?
6. For the monthly sales report, does an order belong to the month of its `drop_off` day, of its booking, or of its collection? Are cancelled orders left out, and what about orders still booked or received when the report runs?
7. Are the 30 free days after the ready day counted as calendar days, including Sundays and the other days we are closed, and is the first chargeable day the 31st day or the 30th?
8. When staff record a received order with more pieces than booked and the customer's balance cannot pay the extra, do we refuse the receive or let the balance go down to the limit?
9. When staff change the lines at receiving and the pieces move across 10, does the 10% bulk discount follow the received pieces, or does it stay with the booked pieces?
10. Is the storage fee added to the order's `total_minor` and `charged_minor`, and does it count in the sales report for the month it is charged?
11. When staff change the lines at receive, is the 10-piece discount worked out again on the new count, and does an express order stay express?
12. For storage fees, is the first free collection day the ready day plus 30 or plus 31? If a customer cannot pay the storage fee at collection, should collection be refused, or may the balance go to -2000 as for other charges?
13. If a customer cannot pay the storage fee at collection, is the collection refused, or is the fee left owing and taken from their overdraft?
14. For the 100-piece daily limit, do we count the pieces booked or the pieces actually received, and do pieces received above the limit count against later bookings for that day?
15. Can staff type a step `day` in the future, and how far back can they backdate one? Does a backdated or future day change storage fees or the report?
16. When staff add a service or change the quantity at receive, which price applies: the price the service had when the order was booked, or the price on the day of receiving?
17. For storage, does a Sunday count as one of the 30 free days, which day is the first one charged, and what happens if the customer's balance cannot pay the storage fee at collection?
18. At receiving, can staff add a service that is not on the order, a service marked not offered, or a code that is not on the price list at all? If so, which price applies?
19. Can a service that is no longer offered stay on an order that is received, or be added to one at the counter?
20. When a top-up would take the balance over 50000, is the 10% gift counted toward that 50000 limit, or only the cash?
21. When receiving raises an order's pieces above what was booked, do the extra pieces count against the 100-piece limit for later bookings that day? Do pieces removed at receiving free up room again?
22. Can staff remove a line at receive (for example by sending quantity 0), and can an order be received with no pieces at all?
23. When a customer with a negative balance tops up, does the 10% gift apply to the whole amount, or only to the part that goes above zero?
24. For a customer cancelling before the `drop_off` day, which day counts: the UTC day of the request? And is the 50% refund taken from `charged_minor` or from `total_minor`?
25. Does the pieces count of an order that changes at receive move the 100-piece limit of its `drop_off` day, both up and down?
26. When a customer cancels after the drop-off day but we have not yet received the order, do they get 50% back, and does the date of the cancellation or the drop-off day decide it?
27. Does a customer's own `GET /orders` also leave out cancelled orders, or do they see them? The brief's sentence on leaving out cancelled orders sits under the staff list, so please confirm both lists.
28. For the sales report, which date sets the month of an order: the `drop_off` day, the day it was received, the ready day, or the collection day?
29. When staff add a service at the counter that is not on the price list, who may do it, and who sets its price?
30. Does the 500 loyalty credit appear anywhere on the order (for example in `charged_minor`) or in the report's revenue, or is it only added to the balance?
31. Does the report's `orders` count include cancelled orders, and for a cancelled order is `charged_minor` the amount kept after the refund or zero?
32. When a service is no longer offered, can it stay on orders already booked, and can staff still add it at receive?
33. Does the 10% gift on a top-up count toward the 50000 balance limit, so that a top-up is refused if the balance with the gift would be over 50000?
34. Is a cancellation refund calculated from `charged_minor` (what was actually taken from the balance, including any earlier give-backs)?
35. May the member of staff who received an order also mark it as collected, or must it be someone else as with ready?
36. For `Idempotency-Key`: if the same key arrives with a different amount or different lines, what should happen? Is a refused first attempt remembered, so that a retry gets the same refusal? How long are keys kept?
37. Is the 50000 limit on a top-up checked against the balance after the 10% gift is added?
38. Besides spaces, which differences in a phone number count as the same phone (for example a leading country code, a leading zero, dashes or brackets)?
39. When a customer is created with a phone number that is already in use, should the counter get back the existing customer or a refusal? Besides spaces, which differences count as the same number (dashes, a leading `+`, a country code instead of a leading `0`)?
40. If the same `Idempotency-Key` comes with a different body, should the call be refused or should it return the first answer?
41. Should a customer's list of orders for a day show their own cancelled orders, or leave them out as the staff list does?
42. Besides Sundays, are there days the shop is closed, such as public holidays like Christmas or New Year's Day, when no order may be booked and no step may be recorded?
43. If the first call with an `Idempotency-Key` was refused (for example it went over a limit), is that refusal stored so the retry gets the same refusal, and for how long are keys remembered?
44. Can staff record a receive, ready or collection step with a day in the future, or with a day before the drop-off day, and is there a limit on how far from today it can be?
45. Can an order be received before its `drop_off` day? Can staff receive an order with no pieces left, or remove a line completely at receiving?
46. When staff create a customer with a phone that already exists, should the system return the existing customer or refuse; and which differences count as the same phone (for example a `+` country code or a leading zero)?
47. For the fifth-collection bonus of 500, should collections from before the new service started count, and do we have the history to know them?
48. If receiving would take a customer who has no collected order below 0, should the counter be refused outright, or can a manager override it?
49. Which day is the `booked` step for the rule that a step's day is never earlier than the step before, can a step's day be later than today, and can a receive day be before the `drop_off` day?
50. Are the prepaid balances in the notebook to be entered as top-ups when we start, and who may enter them?
51. Can a member of staff or a customer be deactivated, for example when someone leaves, and what happens to their open orders and their key?
52. Must the member of staff who collects an order be different from the one who received it or the one who marked it `ready`, or is the separation rule only for `ready`?
53. When a member of staff leaves or a customer loses their key, how do we disable that key, and may a disabled key still be used on orders it already touched?
54. When a customer cancels a booked order on or after its `drop_off` day, is the 50% refund the same whenever in that day the request is made, and is the 50% kept as revenue in the report?
55. Does the bonus of 500 for every fifth `collected` order count all collected orders since the customer was created, including express orders and orders with a storage fee?
56. Can an order line have a quantity of 0 or be removed at receive, and what happens to its price?
57. Can a customer book a service that is not offered, and should `GET /services` list services that are not offered?
