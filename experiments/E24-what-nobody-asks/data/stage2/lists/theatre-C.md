1. When a lost key or a leaving staff member needs access removed, who does this and how quickly must it take effect?
2. May ushers admit ticket holders before the performance starts, and if so, from what time (for example, when the doors open)?
3. Nobody has said two performances may not start at the same time or close together on the one stage, so both are created and both can be sold.
4. After a performance is created, may its title, starts_at, on_sale_at, prices or rows be changed, for example when a show moves? Or must it be cancelled and entered again?
5. Can someone buy seats at the counter without a customer account, paying cash on the spot, or must every buyer have an account with a balance loaded first?
6. Are any seats kept back and never sold (for example for the company, sponsors, or wheelchair places)? If so, which seats, and can a seat be blocked after a performance is created?
7. Nobody has said how a lost api_key is replaced, so a customer who loses it cannot place orders again.
8. Should the back office be able to cancel or refund a single order outside the rules in the brief (for example for a mistake, illness, or a lost ticket), and if so, how much goes back and to whose balance?
9. May a ticket that has already been used be scanned again (for example, a guest who steps out and comes back), or is each ticket admitted only once?
10. Nobody has said ushers may not see ticket codes, so any usher can read every code of every paid order through GET /orders/{id}.
11. May a performance be cancelled after it has started, and if so, should customers with paid orders get their whole total back?
12. Nobody has said a used ticket blocks cancelling its order, so a customer who was let in can cancel the paid order and get the refund if at least 24 hours are left.
13. A friend can order 4 seats, pay, and then order 4 more for the same performance, and both orders are at the 10% discount because each is 4 seats or fewer. Is that intended, or should the full-price rule for orders of more than 4 seats and the discount apply across all of a customer's orders for one performance?
14. Should customers see a performance in the list and seat plan before its on_sale_at, or only once sales open (friends from 48 hours before)?
15. Does the performance list include cancelled performances and performances that have already started or finished?
16. Can a customer take money out of their balance as cash, and what happens to a balance that is never used?
17. If an order is sent again with the same Idempotency-Key but different seats or a different performance, should it be refused, or should the first order be returned?
18. Nobody has said how long an Idempotency-Key is remembered, so a top-up or order sent with an old key still returns the first result months later.
19. If the same key comes back after that order was cancelled or expired, should the same order still be returned?
20. Nobody has said how a friend stops being a friend, and there is no call to change it, so a friend keeps the 10% discount forever.
21. In a row with an aisle, are the seats on either side of the aisle "right beside" each other for the rule that no free seat may be left alone?
22. Nobody has said a top-up needs an Idempotency-Key, so a top-up sent without the header is added every time it is sent.
23. When a top-up would take the balance over 100000 cents, should the whole top-up be refused, or should the part up to 100000 cents be accepted?
24. Nobody has said how many holds a customer may let expire, so a customer can hold seats again and again, ten minutes at a time, and keep them from others.
25. Nobody has said an order must be in one row, so seats A1 and B7 can be held together in one order.
26. Nobody has said there is a limit on seats in a row or in the whole house, so a row of 1000 seats is created.
27. Can a top-up be zero or negative (for example, to correct a mistake), and if so, what limits apply?
28. Should tickets of a paid order that was later cancelled (by the customer, or because the performance was cancelled) count in tickets_sold, or only orders that are still paid?
29. Can the back office issue free or complimentary tickets, and if so, do they count in tickets_sold and in income?
30. Does the cash a customer brings in as a top-up count as income in the sales report? If yes, in which month, since a top-up has no performance date?
31. Are there any other reduced prices besides friends (for example students or children)? If so, what are they, and can they be combined with the friend discount?
32. Should the tickets of a cancelled order still be shown on that order, or be removed, since they will be refused at the door?
33. Are late arrivals (after 20 minutes) ever let in, for example by a manager's override? If yes, who may approve it?
34. Should ushers be able to check tickets for any performance, or only for the performance at their door?
35. After a performance is cancelled, should it stay in the performance list and seat plan? What should its seats show as, and what should seats_free be?
36. Should an usher be able to undo an entry made by mistake? If yes, who may do it?
37. Should a customer be able to cancel some seats of a paid order, or swap seats, instead of only the whole order?
38. Nobody has said how far ahead a performance may be created, so a performance starting in 2090 is accepted.
39. If an order or top-up is refused (seats taken, not enough balance, cap reached), and the app retries with the same Idempotency-Key, should the retry be refused again or allowed to succeed?
40. What names may a row have: only single letters, or any text? Are row names case-sensitive? How should seats be named when a row name is longer than one letter, so that a row "A" seat 11 cannot be confused with a row "A1" seat 1?
41. Does an unused balance ever expire, or is it kept until the customer spends it?
42. Can a customer cancel a held order after the performance has started? The brief stops ordering and paying after the start but says nothing about cancelling a held order at that point.
43. Should the rule that no free seat may be left alone also be checked when a held order is cancelled or expires and frees seats, or does it only apply when an order is made?
44. Nobody has said the entry record must name the usher, so an entry keeps no record of which usher let the person in.
45. Nobody has said the list has a size, so GET /performances returns every performance ever created, past ones too, in one answer.
46. Can a cancelled performance be reinstated?
47. Nobody has said a row price must be above zero, so seats in a row with price_minor 0 are sold for nothing.
48. Is the friends' early window exactly 48 hours before on_sale_at, including that exact moment?
49. Nobody has said how many customers may be friends, so an admin can make every customer a friend with no check.
50. Nobody has said on_sale_at cannot be in the past, so a performance with an on_sale_at a year ago is open to customers at once.
51. Nobody has said how often or how much a customer may top up in a day, so a customer can bring cash ten times in one hour, each time adding money until the 100000 cap is reached.
52. For the rule about lone seats, should "already alone" be checked against the seats as they are now, with sold and held seats counted as taken?
53. Can a customer be created as a non-friend, and if so, how is that chosen when the customer is created?
54. At exactly held_until, can the customer still pay, or is the order already expired at that moment?
55. Nobody has said the paying customer must be the customer of the order, so one customer can pay another customer's held order from that other customer's balance.
56. Nobody has said a customer must have money to hold seats, so a customer with a balance of 0 can hold seats and sees the total.
57. Nobody has said seats from a cancelled paid order cannot be resold at once, so the seats of an order cancelled 25 hours before the show go to the next customer straight away.
58. Nobody has said there is a limit on seats across performances, so a customer can have 8 paid seats for each of any number of performances.
59. At exactly the start time, has the performance started, so that no more orders or payments are taken?
60. Is the door closed at exactly 20 minutes after the start, so that a ticket scanned at that exact minute is refused?
