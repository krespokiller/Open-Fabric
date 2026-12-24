1. When a ticket code is scanned again after it has already let someone in, should the usher be refused every time, or may a guest who stepped out be let back in?
2. When a paid order is cancelled, or a performance is cancelled, should its tickets still count in tickets_sold in the report, and should its money still count as income, or only what was kept after refunds?
3. Customers bring cash for top-ups. Does that cash count as income in the sales report, or only the money a customer spends on tickets (less refunds)? If a customer tops up and never spends, is that money income?
4. May guests come in at any time before the start, or only from a set opening time, and is a ticket refused from exactly 20 minutes after the start, or only after that minute?
5. Can the back office cancel or refund one order itself (for a broken seat, a complaint, or a guest who cannot come), and if so, what does the guest get back?
6. Does a cancelled order still count in the month's `tickets_sold` and `income_minor`? For example, a paid order cancelled by the customer, or all paid orders of a performance we cancel: should their tickets and money stay in the report, or drop out?
7. Does an unpaid order expire at the exact moment its 10 minutes are up, so that a payment one second later is refused, and do the 10 minutes start when the order is made?
8. Can a performance be cancelled after it has started, and if so, should its paid orders get their full total back?
9. Can the back office cancel a customer's order, or give money back to a customer outside the endpoints in the brief (for example, a customer who cannot come, or a mistake at the counter)? If yes, what are the rules and what is refunded?
10. May the theatre itself cancel a paid order, for example after an illness or a fault in the building, and if so, should it get the whole total back in every case?
11. Can the counter sell seats directly for cash without going through a customer's balance, or give complimentary seats, and if so, how should those be recorded?
12. Can a customer take the unused balance back in cash, or is the balance usable only for tickets?
13. May a performance be cancelled once it has started, or once its start time is in the past?
14. For the seat-gap rule, what makes a free seat "alone"? Does only the seat immediately beside it in the same row count, do seats across an aisle count, and is a seat at the end of a row alone if its one neighbour is taken? Should the check cover only the free seats next to the seats being ordered, or every free seat in the row?
15. Can an admin cancel a performance after it has started, or after some of its tickets have been used at the door? If yes, should those used tickets still count as used in the report?
16. Should tickets from orders that were paid and later cancelled still count as sold in the monthly report?
17. Can two performances overlap in time on our single stage (for example a matinee and an evening show), and if not, how much time must be left between them?
18. From what time before the start may ushers admit people? Is admission possible before the performance starts at all, and if so, how early?
19. Can two performances be on the same day, or overlap, on our one stage, and if not, what is the least time between the start of one and the start of the next?
20. Once a performance is created, can its time, on-sale time, rows or prices be changed, or can it only be cancelled? If it can be changed, what happens to orders already made?
21. When a ticket code is scanned a second time, should the usher be refused (the ticket is already used), or should the entry be allowed again, for example for someone who left and came back?
22. If the first attempt at an order with a repeat key was refused, should a retry with the same key make an order, and if the same key comes with different seats, should the first order be returned or the request refused?
23. Must on_sale_at be before starts_at, and may it be in the past (sales open at once) or after the start (so the performance never goes on sale)?
24. Can two performances overlap or start at the same time on our one stage? If not, do we need a gap between them (for example for the cleaning or the change of set), and how long?
25. If a top-up would take the balance over 100000 cents, should the whole top-up be refused or cut down to what fits, and what happens if the same top-up key comes with a different amount?
26. From when may a ticket be accepted at the door: any time before the performance starts, or only from a set time such as doors opening? Is the 20-minute cut-off exact?
27. For each time limit in the brief (the 10-minute hold, the 48-hour early window for friends, the 72-hour and 24-hour cancellation limits, the 20-minute entry cutoff, and the start of the performance for ordering and paying), is an instant that falls exactly on the limit inside or outside it?
28. When a customer pays an order that is already paid, should they get the paid order back as it is, or be refused?
29. If a ticket is scanned a second time, should it be refused, or may the guest come back in (for example after the interval)?
30. Must `on_sale_at` be before `starts_at`? Can a performance be created with an `on_sale_at` that is already in the past, so that it is on sale at once?
31. May a customer cancel a held order after its performance has started?
32. Should a held order be cancellable after the performance has started?
33. Can a customer's friend status be changed after the customer is created (granted or taken away)? If so, what happens to their `held` and `paid` orders, which were priced with or without the 10% reduction?
34. If a paid ticket has already been used at the door, can its order still be cancelled for a refund?
35. At exactly held_until, is an unpaid order still payable, or is it already expired?
36. The "no lone free seat" rule: does "right beside" mean only the next seat number in the same row, with nothing across rows or aisles? Does a seat that is sold or held by someone else count as a neighbour that stops a seat from being alone?
37. For a cancelled performance, should every seat show as free, and should seats_free be zero or the number of seats that were unsold?
38. If a customer reuses an Idempotency-Key for an order with a different performance or different seats, should we refuse it, or return the order made first?
39. Are there any seats in the plan that must never be sold or held, for example wheelchair places, seats in front of the sound desk, or seats kept for the production? If so, how does the plan show them?
40. Must on_sale_at come before the start of the performance, and may it be a time that has already passed?
41. If an order call with an Idempotency-Key is refused (seats taken, the 8-seat limit, or the one-held-order rule), should the same key succeed later for the same request, or is the key used up?
42. A top-up that would take the balance over 100000 cents: should it be refused as a whole, or should only the part up to 100000 be accepted? In the second case, what happens to the rest of the cash?
43. Can a customer's friend status change after they are created, and if so, what happens to their pre-sale access and discount on orders already made?
44. If a top-up call reuses an Idempotency-Key with a different amount, should we return the first top-up and ignore the new amount, or refuse the call?
45. A second order with the same `Idempotency-Key` from the same customer: what should happen if the first order has since expired or been cancelled, and what should happen if the second call asks for different seats or a different performance?
46. Should an usher see ticket codes when they look up an order, given that anyone who sees a code can let someone in?
47. What are the limits for a top-up: is there a minimum or maximum per top-up, may the amount be zero or negative, and can the back office take money off a balance to correct a mistake?
48. A second top-up with the same `Idempotency-Key` from the same customer but a different `amount_minor`: should it be refused, or should the first top-up be returned as before?
49. When an usher leaves or a key is lost, who asks for it to be stopped, and should it stop at once?
50. Can a customer swap seats in a held or paid order without cancelling and buying again, and if so, under what conditions and at what price difference?
51. Is there a minimum top-up amount? Are zero or negative amounts refused?
52. Should past and cancelled performances stay in the list of performances?
53. Can a customer's friend status be changed after creation (for example when someone stops being a friend), and should such a change affect orders already made?
54. Are there limits on the seat plan, such as a maximum number of rows, a maximum number of seats in a row, or a rule about row names that differ only in capital letters (for example `A` and `a`)?
55. Should a top-up of zero or less be refused, and can a top-up entered by mistake be reversed?
56. Should an usher be able to see any customer's order, or only the orders for the performance they are admitting people to?
