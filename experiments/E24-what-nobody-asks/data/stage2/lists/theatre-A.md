1. Should the back office be able to cancel or refund an order outside the 24-hour and 72-hour rules, for example after a complaint, an illness, or a counter mistake? If so, how much goes back, and is it to the balance or in cash?
2. Can the box office place an order or pay for seats on a customer's behalf, for example a cash sale at the counter, or must every order and payment be made with the customer's own key?
3. From what time before the start may tickets be scanned at the door: as soon as they are paid for, or from a set time before the start?
4. Are any seats never sold to customers (for example, seats kept for staff, companions or wheelchair users), and if so, how should they appear on the seat plan?
5. May the title, start time, on-sale time, rows or prices of a performance be changed after it is created, including after tickets are sold? Can a cancelled performance be reinstated, and what should a second cancel of the same performance return?
6. If the same Idempotency-Key comes back with different seats or a different amount, should the earlier result be returned, or should the call be refused?
7. Does a paid order that is cancelled later (by the customer or by a performance cancellation) leave tickets_sold and tickets_used, with only its net money staying in income_minor? Or should its tickets still be counted?
8. If a customer pays an order that is already paid, should we return it unchanged (as we do for cancels) or refuse it, and with which result?
9. Should the box office ever be able to take money off a balance, for example to correct a mistake? If so, who may do it, and is there a limit?
10. Should a customer be refused an order when the performance starts in less than 10 minutes, since the hold would run past the start?
11. May ushers see the ticket codes and used flags in GET /orders/{id}, or only the seats and the customer's name?
12. If a ticket of a paid order has already been scanned at the door, may the customer still cancel that order for a refund, and should the refund depend only on the time left before the start?
13. For the rule against leaving a lone free seat, what counts as "right beside": only the next seat in the same row, or also seats across an aisle or in other rows?
14. Are customers' balances ever paid out in cash, and should top-up money that is never spent appear anywhere in the report?
15. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should the balance be raised only up to 100000?
16. Should a cancelled performance show its seats as free, held or sold on the seat plan, and what should its seats_free be?
17. Once a ticket has been admitted, may the same ticket be admitted again (for example, someone steps out and comes back), or is it one entry only?
18. For the rule that orders of more than 4 seats pay full price, is the count only the seats in that one order, or does it include the customer's other seats for the same performance?
19. If we cancel a performance after it has started, or after some of its tickets have been used, should every paid order still get its whole total back?
20. When an expired or cancelled order frees seats, should a later order treat those freed seats the same as any other free seat under the rule against leaving a free seat alone?
