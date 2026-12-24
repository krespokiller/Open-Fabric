1. If a customer or usher loses their key, who issues a new one, and should the old one stop working at once?
2. How long must an Idempotency-Key be remembered for orders and top-ups?
3. Should customers be told by the system (by email or text) when an order is cancelled or refunded, or when a performance is cancelled? Or is that done by hand?
4. Should the back office be able to cancel or refund a single order on its own, for example after a complaint, a double charge or an illness? If so, on what terms?
5. Nobody has said an api_key expires, so an usher's key still opens the door after the usher has left.
6. How early before the start may ushers let people in? From when do the doors open?
7. Can a customer ever get cash back for money on their balance? If so, who handles it, and under what rule?
8. Nobody has said who may be a friend, so any customer the counter marks as a friend gets the 10% discount with no proof of membership.
9. Nobody has said how a friend stops being a friend, and there is no endpoint for it, so a person marked as friend keeps 10% off for good.
10. Should the rule that no free seat may be left alone ever be overridden, for example for a group the back office seats by hand, or for wheelchair spaces?
11. Nobody has said a page size, so `GET /performances` returns every performance ever made, past and cancelled, in one list.
12. Can a performance be changed after it is created (its title, times, rows, seat counts, or prices), and if so, what happens to orders already made for it?
13. Nobody has said a customer can be blocked, so a customer who has their key can keep ordering and paying for good.
14. Must every buyer have a customer account with a balance, or may the counter sell a seat to someone with no account and take cash on the spot?
15. When a customer puts cash on their balance, should that count as income in the sales report, or only the money taken when an order is paid?
16. Can two performances overlap or fall on the same day at our one stage, and must there be a gap between them for setting up or cleaning?
17. If the back office cancels a performance that has already started, or whose tickets were partly used at the door, should every paid order still get its full total back?
18. Are there seats that we never sell, such as seats kept back for disabled access or for the theatre's own staff? If so, how should they appear in the seat plan?
19. In a row, what does "right beside" mean? Are there aisles that split a row into separate blocks, and if so, which seats are on either side of them?
20. Should customers see performances that have already started, or that are cancelled, in the list of performances?
21. When money goes back to a customer's balance after a cancellation, should it count as given back in the report, even if the customer never spends it?
22. Nobody has said a top-up must record who took the cash, so the top-up is saved with only the customer and the amount.
23. Must an usher be assigned to a performance, or may any usher accept entries for any performance?
24. Nobody has said a used ticket blocks cancelling, so a paid order whose tickets were scanned is cancelled and refunded like any other paid order.
25. Before `on_sale_at`, should ordinary customers see the performance and its seat plan, and should friends see it during their 48 hours?
26. Is there a maximum number of rows, seats per row, or seats per performance?
27. How long should we keep records of customers, orders and tickets, and should a customer's data ever be deleted on request?
28. If a paid order is later cancelled, or its performance is cancelled, should its tickets still count as sold in the report for the month the performance starts?
29. Nobody has said what happens to the tickets of a cancelled order, so GET /orders/{id} still shows their codes and used flags after the cancellation.
30. If a ticket was accepted by mistake, may an usher undo that entry, and who may do it?
31. Should ushers see the ticket codes and the customers' orders when they look up an order, or only whether a seat is sold?
32. Nobody has said what a refused call answers, so every refusal answers 400 with the same message.
33. Does the theatre give complimentary seats, and should they go through the system as orders at no charge?
34. If the same top-up `Idempotency-Key` comes back with a different amount, should we return the first top-up, or refuse the call?
35. If the same order `Idempotency-Key` comes back with different seats or a different performance, should we return the first order, or refuse the call?
36. If the first attempt with a key was refused, for example because a seat was taken, should a retry with the same key be tried again when the seats are free, or refused as well?
37. Nobody has said an order must carry an Idempotency-Key, so an order sent without one is made every time it is sent.
38. If the same order `Idempotency-Key` comes back after the first order has expired or been cancelled, should we still return that order?
39. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should only the part that fits be added?
40. Should sales close before a performance starts (for example some minutes before), or stay open until it starts?
41. Can a customer cancel a held order after the performance has started?
42. Should a customer be able to cancel some seats of a paid order, or swap seats, instead of cancelling the whole order?
43. For a cancelled performance, what should `seats_free` show, and what should each seat show in the seat plan?
44. Does the rule about a free seat left alone apply only when an order is made, or also when cancelled or expired seats leave a seat alone?
45. In the report, when a customer cancels a paid order and part of the money is kept, should that order's tickets count as sold and used, or only the money?
46. Is there ever an exception to the rule that no ticket is accepted more than 20 minutes after the start, for example a manager's approval for a late arrival?
47. If a customer pays at the exact minute the hold ends, is the order still held and payable, or is it already expired?
48. Can the back office take money off a customer's balance (a correction or a negative top-up), and if so, can the balance go below zero?
49. Nobody has said a performance title may not be empty or repeated, so two performances with the same title and start time are both created.
50. Nobody has said how soon a performance may start after it is created, so one starting one minute from now is accepted and can be sold for that minute.
51. Nobody has said that on_sale_at must be in the future, so a performance with on_sale_at in the past is on sale at once.
52. If a person's friend status is removed later, should their held orders keep the discount they were given, and should future orders lose it?
53. Nobody has said a top-up needs an Idempotency-Key, so a top-up sent without one is added every time it is sent.
54. Nobody has said that a row name must be one letter, so a row named "AA" is accepted and its seats are AA1 to AA12.
55. Nobody has said a name rule, so a person can be created with an empty name, or with a name of any length.
56. Can the balance be used for any performance, and does it ever expire?
57. If an usher scans a ticket that has already been used, should the door refuse it, or allow it as a re-entry?
58. Nobody has said row names are unique regardless of case, so rows "A" and "a" are both accepted.
59. Nobody has said that two customers may not share a name, so two customers with the same name are created with two different ids.
60. Should a cancelled performance ever be reinstated?
