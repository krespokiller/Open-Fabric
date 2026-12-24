1. When a paid order is later cancelled, or its performance is cancelled, should its tickets still count in tickets_sold in the sales report, or only orders that are still paid?
2. From what time before the start may ushers admit people, and does "from 20 minutes after the start, no ticket is accepted" mean the last admission is at 20 minutes after the start?
3. Can the box office place an order or pay for seats on a customer's behalf, for example a cash sale at the counter, or must every order and payment be made with the customer's own key?
4. Should a cancelled performance show its seats as free, held or sold on the seat plan, and what should its seats_free be?
5. Once a ticket has been admitted, may the same ticket be admitted again (for example, someone steps out and comes back), or is it one entry only?
6. Should the back office be able to cancel or refund an order outside the 24-hour and 72-hour rules, for example after a complaint, an illness, or a counter mistake? If so, how much goes back, and is it to the balance or in cash?
7. For the rule against leaving a lone free seat, what counts as "right beside": only the next seat in the same row, or also seats across an aisle or in other rows?
8. If we cancel a performance after it has started, or after some of its tickets have been used, should every paid order still get its whole total back?
9. Should a paid order that the customer later cancels still count in tickets_sold, or only orders that are still paid? And should its payment still count in income_minor?
10. For that same rule, does a seat at the end of a row count as alone when its only neighbour is taken?
11. Should the theatre ever cancel a single paid order itself (for example, a customer who cannot come and is within 24 hours, or a complaint), and if so, how much is refunded?
12. Should a ticket that has already been used be refused if it is scanned again, and what should the usher be told?
13. If a cancelled or expired order leaves a free seat alone, is that allowed, and may a later order that does not change that seat still be made?
14. Are any seats never sold to customers (for example, seats kept for staff, companions or wheelchair users), and if so, how should they appear on the seat plan?
15. From what time before the start may tickets be scanned at the door, such as a doors-open time, or is there no earliest time?
16. For the rule that orders of more than 4 seats pay full price, is the count only the seats in that one order, or does it include the customer's other seats for the same performance?
17. Does an aisle break "right beside", and are seat numbers continuous across a whole row? Can a seat in one row ever count as beside a seat in another row?
18. If a ticket was used before the start, should the customer still be able to cancel the paid order for a refund under the 24-hour and 72-hour rules?
19. If a ticket of a paid order has already been scanned at the door, may the customer still cancel that order for a refund, and should the refund depend only on the time left before the start?
20. If a customer pays an order that is already paid, should we return it unchanged (as we do for cancels) or refuse it, and with which result?
21. Should ushers see the ticket codes in GET /orders/{id}, or only the seats and whether each ticket has been used?
22. May a customer cancel a held order after the performance has started?
23. If a second order call uses the same Idempotency-Key but different seats, what do we return? And if the first call was refused, is that key used up?
24. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should the balance be raised only up to 100000?
25. If a repeated order request has the same Idempotency-Key but different seats or a different performance, should we return the first order or refuse the request? If the first order has since been cancelled or expired, should the repeat return it as it is?
26. If a second top-up call uses the same Idempotency-Key but a different amount, what do we return?
27. Should the box office ever be able to take money off a balance, for example to correct a mistake? If so, who may do it, and is there a limit?
28. If a customer pays at exactly held_until, is the order still payable, or is it already expired?
29. Are zero or negative top-ups allowed (for example, to correct a mistake)? When a top-up would take the balance over 100000 cents, is the whole top-up refused, or is only the part above the cap refused?
30. Are customers' balances ever paid out in cash, and should top-up money that is never spent appear anywhere in the report?
31. Should a customer be refused an order when the performance starts in less than 10 minutes, since the hold would run past the start?
32. Does a paid order that is cancelled later (by the customer or by a performance cancellation) leave tickets_sold and tickets_used, with only its net money staying in income_minor? Or should its tickets still be counted?
33. Is a seat "beside" another only when the seat numbers are next to each other in the same row, or do aisles or gaps split a row into blocks?
34. From what time before the start may tickets be scanned at the door: as soon as they are paid for, or from a set time before the start?
35. At the exact moment of held_until, can the order still be paid? Does a held order keep its seats and the customer's one-held-order slot until its status changes to expired?
36. When an expired or cancelled order frees seats, should a later order treat those freed seats the same as any other free seat under the rule against leaving a free seat alone?
37. When a ticket is scanned a second time, or a ticket for another performance is scanned at this door, what should the usher be told?
38. May the title, start time, on-sale time, rows or prices of a performance be changed after it is created, including after tickets are sold? Can a cancelled performance be reinstated, and what should a second cancel of the same performance return?
39. Can a customer cancel a held order after the performance has started, or does it simply expire?
40. Should a top-up be allowed to be zero or negative, for example to correct a mistake, or only positive amounts?
41. Must on_sale_at be before starts_at? May on_sale_at already be in the past when a performance is created?
42. Can a customer cancel only some seats of an order, or only the whole order?
43. May on_sale_at be later than starts_at when a performance is entered, or earlier than the moment it is entered?
44. May ushers see the ticket codes and used flags in GET /orders/{id}, or only the seats and the customer's name?
45. Must on_sale_at come before starts_at, and may it be earlier than the moment the performance is created?
46. Should the back office be refused when a row has no seats, a seat price of 0 or less, or a performance has no rows at all?
47. When a ticket is refused at the door, what may the usher see? In particular, may the customer's name be shown when the ticket is refused?
48. Can the back office cancel a performance after it has started, and should the refunds still be the full total?
49. Can a performance be cancelled after it has started, and if so, should entries still be accepted for it?
50. Can a customer cancel a held order after the performance has started?
51. If the same Idempotency-Key comes back with different seats or a different amount, should the earlier result be returned, or should the call be refused?
52. Can a customer stop being a friend, and if so, what happens to their held or paid orders that were priced with the friend discount?
53. Should the back office be able to change a performance's title, times, or prices after it is created or after tickets go on sale?
54. Are there limits on the number of rows, seats per row, or seats per performance, and must every row have the same number of seats?
55. After a performance is cancelled, should its seats show as sold, and should seats_free show zero?
56. Should customers be able to buy seats less than 24 hours before the start, knowing that a paid order cannot be cancelled for a refund at that point?
