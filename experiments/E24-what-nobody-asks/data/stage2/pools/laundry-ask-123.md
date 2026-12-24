1. When an order is ready after its `ready_by` day, what sets `ready_by`: the `drop_off` day plus a fixed number of days, a different number for express orders, or something else? If that day falls on a Sunday, does it move to Monday?
2. How is `ready_by` set for each order: how many days after `drop_off`, does express change it, and are Sundays skipped when counting?
3. For the monthly sales report, which orders count: those with a drop-off day in that month, those collected in that month, or those whose last step fell in that month? Do cancelled orders count, given that a customer cancellation can keep 50% of the price in revenue?
4. Counting from the day an order is ready, is the free storage period the 30 days after that day, and do Sundays count as storage days or are only the days we are open counted?
5. When a booked order is never brought in, should it stay `booked` forever, or be cancelled or refunded automatically at some point?
6. How is each order's `ready_by` day set: how many days after the drop-off day, and do express orders get a shorter time? Do Sundays count toward it?
7. Does the storage charge change `total_minor`, or only `charged_minor`?
8. When `offered` is false for a service, what does that stop: new bookings only, or also receiving lines of that service on orders already booked?
9. When a counter step would take a customer's balance below zero (a changed load at receiving, marking ready, or collecting with the storage fee) and the customer has no collected order yet, should staff be refused, or should the step go through and leave the customer owing money?
10. What happens to a `ready` order that the customer never collects: does the storage charge keep growing, and after how long do we give the clothes up or dispose of them?
11. When staff receive an order with a service that is not on the price list, should we refuse it, or create the service at the price of that day? If created, who sets its name and price later?
12. For the 30 free days after an order is ready, is the first charged day the 31st day after the ready day or the 30th? Do Sundays and other days we are closed count as days?
13. What happens to a `booked` order whose `drop_off` day has passed without it being received: does it stay booked, get cancelled automatically, or something else? Who gets money back in that case?
14. When a receive keeps a service that was on the booking, does that line keep the price from the booking, or take the price of the day it is received?
15. Does the 50000 balance limit include the 10% gift on a top-up? For example, does a top-up of 10000 count as 11000 toward the limit?
16. If a receive (extra charge) or a collection (storage charge) would take a balance below the -2000 floor, should the whole step be refused until the customer tops up, or should we take only what the balance allows?
17. Can a receive set a line's quantity to 0 to remove it, and can an order end up with no lines at all?
18. For the 100-piece limit on a drop-off day, do we count the pieces as booked, or the pieces as they stand after receiving, which can be more or fewer?
19. When checking the 50000 limit on a top-up, is the balance compared before or after the 10% gift is added? Do the gift, the 500 loyalty credit and refunds also count toward the limit, or can they take a balance over 50000?
20. Do the pieces that staff receive count toward the 100-piece limit for that `drop_off` day, and if a receive pushes the day over 100, is that allowed?
21. Can an order be received on a day before its drop-off day? For the rule that each step is never earlier than the one before, what day does the booking count as: the day it was booked or the drop-off day?
22. When a customer cancels before the `drop_off` day and gets 50% back, is the 50% calculated on `total_minor` or on `charged_minor`, which can differ after a receive? What happens to the 50% we keep?
23. Apart from Sundays, are there public holidays or other closed days when no `drop_off` or step `day` may fall?
24. Besides spaces, what makes two phone numbers the same: dashes, brackets, a leading 0 versus the country code, or anything else?
25. Is the 20% late refund calculated on the total after the receive recalculation, and does it apply to express orders in the same way?
26. Can a customer book for today until any hour of the day, or is there a cut-off time after which same-day drop-off is refused?
27. When staff create a customer with a phone number that is already in use, should the counter get the existing customer back, or should it be refused?
28. At receive, can staff add a service that is not offered, or remove a line by sending a quantity of 0? Which price applies to a line added at receive: the price on the day of receiving?
29. Does the rule that the member of staff who marks `ready` cannot be the one who received the order also apply to `collected`, so that the one who marked it ready cannot collect it?
30. When a repeated Idempotency-Key comes with a different body, should the first answer be returned anyway, or should the call be refused? Should the same key used for a top-up and for an order count as one key?
31. Can an order's express flag change at receive, from express to normal or back, or does it stay as it was booked?
32. Counting the 30 free days: is the `ready` day day 0 and collection on day 30 free? And if the storage fee at collection would take the balance below its floor, should the collection be refused or part of the fee be taken?
33. Should the rule that the member of staff who received an order cannot mark it ready also apply to marking it collected? What should happen when only one member of staff is on shift?
34. Which days may staff give as the `day` of a step: may it be before the `drop_off` day, before the booking day, or in the future? Is there an earliest or latest day?
35. When an order was changed at receive, which amount is the base for a customer's cancellation refund: the total at booking, or the current `charged_minor` after the receive adjustment?
36. At the counter, can staff record a service that is not on the current price list, or a line with quantity 0 to remove it?
37. Besides Sundays, are there any days the shop is closed, such as public holidays, that we must refuse as `drop_off` or step days?
38. For the sales report, which date puts an order in its month: `drop_off`, the day it was received, `ready`, or `collected`?
39. Can a customer book an order that includes a service that is not currently offered?
40. Must the member of staff who records `collected` be someone other than the one who received the order, or does the separation rule apply only to the `ready` step?
41. Should cancelled orders count in the sales report, and if they do, is their `charged_minor` after the refund (the part kept as a fee) counted as revenue?
42. Does the first collection itself count as a collected order, so that a customer whose first collection takes their balance below zero may go down to -2000, or does that allowance start only after that collection?
43. For the `Idempotency-Key`: what should happen when the same key comes with a different amount or different lines; when the first call was refused, should a repeat with the same key be refused again or run now; and how long is a key remembered?
44. Is the 50000 limit on a top-up checked against the balance after the 10% gift is added, and does the limit also apply to the back office's top-ups over 20000?
45. Are there days we close during the week, such as public holidays that fall Monday to Saturday, and should bookings and counter steps be refused on those days?
46. Are idempotency keys kept separately for each kind of call (top-up and new order), or does one key used for a top-up count as used for an order too?
47. Besides spaces, which differences in the phone number should count as the same phone: dashes, brackets, a leading `+` or country code, a leading `0`?
48. For the monthly sales report, which date decides the month: the `drop_off` day, the booking day, or the day of collection? Do cancelled orders count in `orders`, `pieces` and `revenue_minor`?
49. When staff create a customer with a phone that already exists, should we refuse the request, or return the existing customer?
50. Does the 100-piece limit for a `drop_off` day count the pieces as booked, or the pieces on the order after receive? Do express orders count the same as normal ones?
51. Does the every-fifth-order bonus count only `collected` orders of the customer in the order of their collection, and if two are collected on the same day, which one is the fifth?
52. Besides spaces, which differences in a phone number count as the same phone, for example `+44` against `0`, or dashes? When the counter enters a phone that is already in use, should it get the existing customer or an error?
53. Can a customer change a booked order (its lines or its `drop_off` day) other than by cancelling it and booking again?
54. Does a customer's own order list leave out cancelled orders too, or does only the staff's day list leave them out?
55. If a request reuses an `Idempotency-Key` with a different body, should we return the first answer as if it were a retry, or refuse the request?
