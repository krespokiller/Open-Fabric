1. How is `ready_by` set: by the customer, by the counter, or automatically from the booking date and the service? If automatically, how many days for an express order and how many for a normal one?
2. Besides Sunday, which days are we closed? For example, public holidays such as 25 and 26 December and 1 January, or days we close for stock or repairs?
3. Can a member of staff or a customer be deactivated (for example someone who leaves), and what happens to their open orders and their key?
4. If a customer loses their api_key, who may issue a new one, and how?
5. The notebook holds prepaid money for current customers. Should those balances be moved into the new system at go-live, and if so, at what amount per customer? Or do all balances start at 0?
6. Can staff create an order for a walk-in customer who has no booking? If so, does that order count against the 100-piece limit for its day?
7. Is there a point after which clothes that nobody has collected are no longer ours to keep (for example 90 days), and what happens to the money on such an order?
8. Besides spaces, what counts as the same phone number: dashes, brackets, a leading 0 instead of +44, and so on?
9. When a customer cancels after the drop-off day, is the 50% worked out on what they paid (`charged_minor`), or on the total?
10. What happens to a booked order that is never received after its drop-off day has passed: does it stay booked, get cancelled automatically, or get refunded? Does it still count toward the 100-piece limit?
11. Can a step day (receive, ready, collected) be earlier than the drop-off day, or later than today?
12. Does the rule that the member of staff who receives an order cannot mark it ready also apply to marking it collected? May one member of staff record every step?
13. Nobody has said the service must keep a history of balance changes, so a balance of 4300 is stored as one number, with no list of the top-ups, orders and gifts that made it.
14. Nobody has said a name or phone can be corrected, so a typo stays for good and no call changes it.
15. In the sales report, which date decides the month of an order: the drop-off day, the receive day, the ready day, or the collection day?
16. For the sales report, are cancelled orders counted? Are booked orders that are not yet collected counted?
17. Nobody has said the report counts only collected orders, so a booked order adds its charged_minor to the revenue.
18. How long must an Idempotency-Key be remembered?
19. If the same Idempotency-Key is sent with a different body (for example another amount or other days), should the call be refused or should the first answer be returned?
20. If the first call with an Idempotency-Key was refused (for example because the day was full), is the key used up, so that a retry with the same key gets the same refusal, or may it succeed later?
21. Should a top-up or an order sent without an Idempotency-Key be refused, or accepted as a normal request?
22. On the drop-off day itself, is there a cut-off time after which the shop no longer takes a booking for that day?
23. Does the 100-piece capacity for a drop-off day count the pieces recorded at the counter, or only the pieces booked? If the counter takes more pieces than were booked, should later bookings have less room?
24. For storage fees, is the ready day day 0, is day 30 free and day 31 the first charged day, and are Sundays and holidays counted as days?
25. Nobody has said storage fees have a cap, so a coat collected 400 days after the day it became ready is charged 37000 at collection.
26. Which charges may use the overdraft down to -2000: only the storage charge at collection, or also booking and the price change at receive?
27. If a customer's balance cannot cover the storage fee at collection, should collection be refused, or should the balance go down to -2000 (if they have a collected order)?
28. Is the 100 per day storage charge per order, or per piece in the order?
29. Does a customer qualify for the -2000 floor if their first collected order is the one being collected in the same call?
30. Nobody has said the -2000 allowance must be repaid, so a customer with a collected order can stay at -2000 for ever.
31. When `ready_by` counts days, do Sundays and closed days count? Is the `ready_by` day itself still on time?
32. Is the 20% late refund worked out on the total as it stands after the counter recalculates it at receive, or on the total when the order was booked?
33. If an order is received late, does its `ready_by` move with the receive day, or stay on the date first set?
34. Should a customer's own order list leave out cancelled orders too, and in what order should it appear?
35. Nobody has said drop_off is required on GET /orders, so a call without drop_off returns every order.
36. If a service is taken off the list while booked orders still use it, what should happen to those orders at the counter?
37. At receiving, may staff add a service code that was not on the booking, and may they add a service that is no longer offered?
38. If staff change the quantity of a line that was booked, does that line keep its booked price? If the service's price changed between booking and receive, which price applies to the extra pieces?
39. Is the 10-piece bulk discount decided by the booked pieces or by the received pieces, and does it change if staff change the lines at receiving?
40. May the express flag be changed at receiving, if the customer changes their mind at the counter?
41. At receiving, may staff remove a line (quantity 0), or may the lines be empty?
42. Nobody has said a top-up must record which member of staff took the cash, so the service keeps no record of who took it.
43. When staff create a customer with a phone already on file, should the request be refused or should the existing customer be returned?
44. If a second cancel or a second progress step is sent for the same order, should the caller get an error or the same answer as before?
45. When a customer asks staff at the counter to cancel an order, does the full refund apply, or does the 50% rule still apply after the drop-off day?
46. When an order is marked `ready` after its `ready_by`, we give back 20% of its total. Is that refund given only once per order, and does it reduce the order's charged amount?
47. When a top-up with its 10% gift would take the balance over 50000, is the gift counted in that balance? Is the 20000 limit for staff compared with the amount paid?
48. Does the gift on a top-up count toward the 50000 balance limit? Does the 20000 back-office limit apply to the cash amount or to the cash plus the gift?
49. Does the 10% gift apply to a top-up that only clears a negative balance?
50. Nobody has said top-ups are limited to opening days, so a top-up can be recorded on a Sunday.
51. Are our prices tax-inclusive (VAT included), and does any tax have to be shown on the order or the report?
52. Should customers see services that are not offered in `GET /services`?
53. Nobody has said service codes are not case-sensitive, so "Shirt" and "shirt" are two different services.
54. Nobody has said a service price must be above 0, so a service saved with price_minor -350 is accepted, and an order for it gives money back.
55. Nobody has said one customer may not take the whole day, so a single customer can book all 100 pieces of a drop_off day.
56. Is express available for every service and every drop-off day, or only for some services?
57. Should express orders have their own capacity limit, or share the 100 pieces with normal orders?
58. If a booking has two lines with the same service code (two "shirt" lines), should they be merged, refused, or kept as separate lines?
59. Nobody has said the customer is told when an order is ready, so nothing is sent to the customer.
60. Is there any case where an order should be cancelled by the shop after it has been received, for example a damaged or lost garment?
