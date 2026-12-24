1. How is `ready_by` set for each order: how many days after the drop-off, for each service, and is express shorter? Do Sundays and closed days count?
2. Is there a maximum storage charge, or a point after which unclaimed clothes are disposed of and the order is closed?
3. Today the customers, balances and open orders are in paper tickets and a notebook. Should we load them into the new service, or start empty? If we load them, what balance and what status should each open order get?
4. Can staff book an order for a customer who comes to the counter, or must the customer book through the app?
5. Which orders does the sales report count: every status, or only collected ones? Do cancelled orders count, and with what `charged_minor`?
6. When a member of staff leaves, should their key stop working at once, and who may deactivate a member of staff?
7. Services "added at the counter": who may add one, through which action, and who enters its price? Today only the back office can PUT a service.
8. Which date puts an order in a report month: drop-off, booking, ready, or collected? Is this date fixed once the order is made?
9. If we lose or damage a received order, how should the customer be compensated, given that nobody can cancel an order once it is received?
10. Does the shop close on public holidays (for example 25 December)? Should those days be refused as drop-off and step days too?
11. Nobody has said whether a customer's api_key can be replaced, so a customer who loses it cannot get a new one.
12. If staff record a wrong step (wrong lines, wrong day, wrong status), how is it corrected? Who may do it?
13. Should two phone numbers count as the same when they differ only by a `+` prefix, a leading `0`, dashes or brackets? For example, `+44 7700 900123` and `07700 900123`.
14. Can a customer's name or phone be corrected after creation? If so, who may do it?
15. Can a customer book a same-day drop-off after the shop closes? If there is a cutoff time, what is it?
16. Are Sundays counted as days in the 30 free days and in the 100-per-day storage charge? Is collection on the 31st day after ready charged 100 for that one day?
17. When staff create a customer with a phone that already exists, should they get an error or the existing customer?
18. Is the day of the `booked` step the drop-off day or the day the order was made? This decides how early a receive day may be.
19. The customer cancellation refund of 50%: is it 50% of `charged_minor` (what was actually taken) or 50% of `total_minor`?
20. Nobody has said how many open orders one customer may have, so one customer can book all 100 pieces of a day.
21. If a balance was wrong, or we want to give a goodwill credit, should the back office be able to adjust a balance by hand? If so, who records it and does it need a reason?
22. A customer's first collected order: does the -2000 allowance cover the storage fee of that same collection, or only calls made after it?
23. Which actions can the admin key perform besides those listed? In particular: receive, ready, collect, cancel, and the day list for all orders.
24. Can the member of staff who received an order also record its collection? Does the rule that the `ready` marker cannot be the receiver also apply to `collected`?
25. Every fifth collected order adds 500: is the count from the customer's first order ever, and does it include the orders in the notebook?
26. The shop may have only one member of staff on a shift. Is it intended that an order then cannot become `ready` until a second person is in, or should there be an exception?
27. Can express be added or removed after booking, or at receive? If the express flag changes, is the 40% charge recalculated?
28. At receive, can staff send a service code that is not on the price list or is not offered? If so, what price is used, and who sets it?
29. Nobody has said how long an Idempotency-Key is remembered, so a key used a year later returns the answer of the first call.
30. Nobody has said whether express orders need notice, so an express order is accepted for today's drop_off.
31. Does the 100-piece limit count pieces as booked only, or as received? If a receive has more pieces than booked, may it use up the room of later bookings that day?
32. At receive, does a line already on the booking keep its booking price? If its quantity goes up, is the extra priced at the booking price or at today's price?
33. All days are counted in UTC. Is it acceptable that "today" changes in the afternoon or evening local time, or do you want booking days to follow the shop's local time?
34. In the report, are an order's pieces the ones booked or the ones received?
35. Nobody has said a phone is required, so a customer can be created with an empty phone.
36. The 20% late-ready refund: is it 20% of the total at the moment of ready, or of the total after receive? Does it apply to express orders too? Is being ready on the `ready_by` day itself on time?
37. Nobody has said the customer is told when an order is ready, so the service sends no message.
38. Does the top-up limit of 50000 include the 10% gift? Does the 20000 limit apply to the cash amount or to cash plus gift?
39. Does the 50000 balance limit also apply to back-office top-ups?
40. Should a customer's own list of orders also leave out cancelled orders and put express orders first?
41. Is the `Idempotency-Key` required on every top-up and order, and what should happen if it is missing?
42. May staff record a step on a day in the future, or on a day far in the past? If so, what limit?
43. If the first attempt with a key was refused (for example, for insufficient balance), should a repeat with the same key get that refusal again, or be processed as a new request?
44. Nobody has said which member of staff recorded a top-up, so the top-up is stored with no member of staff.
45. Is an `Idempotency-Key` scoped per endpoint, or is one key shared across top-ups and orders for the same caller?
46. If the same key comes back with a different amount or a different order, what should happen?
47. Nobody has said whether a customer can get their balance back in cash, so the service has no way to pay it out.
48. Nobody has said whether a balance expires, so unused money stays in it forever.
49. Does a storage fee increase `total_minor`, or only `charged_minor` (and so the sales report)?
50. Does the 500 loyalty bonus count in the sales report, or only the orders' `charged_minor`?
51. When a receive changes the lines and the extra charge would take a customer below 0 (or below -2000 if they have a collected order), should the receive be refused, or should it go through?
52. If a customer's balance cannot cover the storage fee at collection, should collection be refused, or should the balance go negative?
53. Can a top-up be recorded on a Sunday, when the shop is closed?
54. Is there a maximum number of pieces in one order, or only the 100-piece limit per drop-off day?
55. Does a cancellation change `staff_id`, or only the steps do?
56. Nobody has said what GET /orders returns without a drop_off, so it returns every order of every day.
57. Nobody has said which services a customer may see, so customers get the services that are not offered in GET /services.
58. Nobody has said whether two lines with the same code are merged, so they stay two separate lines.
59. Nobody has said whether a service code is case-sensitive, so "Shirt" and "shirt" are two different services.
60. Can a service with `offered: false` still be booked by a customer, or sent at receive? Should `GET /services` show it?
