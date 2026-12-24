1. A rejected job can never be finished or handed back, yet a rejection charges 3000. When and how is that 3000 paid, and does the customer's car leave on rejection?
2. When a customer rejects an estimate, what should `price_minor` be sent as, and should the job's `charged_minor` show the 3000 fee?
3. When a customer does not answer an estimate before `valid_until`, should the job stay `estimated` for good, be cancelled automatically, keep its place among the 6 cars of its day, and can the back office answer on the customer's behalf?
4. A customer cancellation charges 2000, but a cancelled job can never be handed back. When and how is that 2000 paid, and is the car collected?
5. A rejected job is never finished, so no car is handed back: how does a rejected car leave the workshop, and when and how is the 3000 collected?
6. When the real finish costs more or less than the approved estimate, does the customer pay the finished price even if it is higher than what they approved, or must they agree to the extra first?
7. An estimate can pass its valid_until with no answer, and no status covers that. Should the job then stay estimated, let the mechanic send a new estimate, and can the back office cancel it for free?
8. When a customer approves, what happens if their `price_minor` differs from the estimate's price: is the call refused, or is the estimate's price used?
9. If the parts used on finishing differ from the approved estimate, should extra parts be taken from stock, refused when stock is short, and should parts dropped from the list go back into stock?
10. Is the price of an estimate set when the mechanic sends it, or recalculated when the customer answers? If a delivery changes a part's price in between, which price does the customer approve?
11. When are the part prices of an estimate fixed: when the mechanic sends the estimate, or when the customer approves it? If a delivery changes a price in between, which price counts?
12. What does `price_minor` in an answer mean: must it equal the estimate's price exactly (otherwise refused), and what should it be when the customer rejects, since rejection is charged 3000?
13. What is price_minor in the customer's answer supposed to be? Must it equal the estimate's price exactly, and what should happen if the customer sends a different amount?
14. Is stock checked when the mechanic sends the estimate, or only when the customer approves it?
15. Should the 3000 rejection charge be written into `charged_minor` straight away, is it subject to the 21% tax, and how is it collected, given that rejected jobs have no hand-back step?
16. Please confirm the storage days exactly. If a car is finished on day F, is it free through F+3 and charged 1000 from F+4? What does a hand-back on F+3, F+4 and F+7 cost?
17. If the mechanic finishes with fewer of an approved part than the estimate, should the difference go back to stock?
18. Should the 2000 cancellation charge be written into `charged_minor` of the cancelled job, and is it subject to the 21% tax?
19. At hand-back, is paid_minor checked against the charged_minor including the storage fee just added? If the amount is wrong and the car is refused, should the fee still be recorded?
20. If the finished work uses a part that was not in the estimate, must stock cover it, and is it taken from stock at that point?
21. For jobs the back office writes down after the fact, which rules still apply: the Sunday closure, the cap of 6 cars per day, `valid_until` in the future and within 14 days, the stock limits, and the estimate and answer steps?
22. When a job is finished with a different parts list from the approved estimate, do extra parts leave the stock, and do estimate parts not used, or used in less quantity, go back to it?
23. Is the 21% tax added to the fixed fees (3000 for a rejection, 2000 for a cancellation, 1000 per storage day), or are those amounts final?
24. For the 1000 late charge, are the free days exactly the 3 days after `finished_on` (so the first charged day is `finished_on` + 4), and is the hand-back day itself a charged day? Please confirm with one worked example.
25. Should finishing be refused when a part is short of stock (an extra part, or more than approved)? And may an estimate list a part that has no stock at all?
26. For the 2000 cancellation fee, should the job's `charged_minor` show it, and how and when is it collected?
27. For the `Idempotency-Key` on bookings: is the key scoped to each caller or shared by all; what happens if the same key comes with a different car or day; does a repeat return a job that has since been cancelled; and does a booking that was refused still use up the key?
28. Does the no-Sunday rule apply when the back office writes down a job afterwards for a past Sunday?
29. When the back office cancels a booked job on or after its day, is the 2000 fee charged, or only when the customer cancels?
30. Can a mechanic send a new estimate for a job before the customer answers, replacing the old one? And should an estimate be refused at once when its parts are not in stock, or only when the customer approves?
31. When the back office writes down a past day that already has 6 cars, should it refuse, or go over 6?
32. For the storage fee, is the third day after `finished_on` still free, so that the first charged day is the fourth?
33. Is the part price in an estimate fixed when the mechanic sends it or when the customer approves it? If a delivery changes a price in between, which price should the customer's answer be checked against?
34. Can one car have more than one open job (booked, estimated or approved) at the same time?
35. Are Sundays and other closed days counted as storage days?
36. Besides Sundays, which days is the workshop closed (public holidays, Christmas, a summer break), and should closures follow your local calendar even though the app works in UTC?
37. For the Idempotency-Key, is the key kept per caller? If the same key comes with a different car or day, what should happen? If the first attempt was refused, should a retry with the same key be refused again or treated as new?
38. What happens to an estimate the customer does not answer before `valid_until`: does it expire, and is anything charged? And if the customer repeats an approval after that moment, do they get the job back?
39. How far ahead can a customer book a car in, can they book for the same day, and until what time of day?
40. When a car changes owner, how is it moved to the new customer, since its plate is already registered to the old one?
41. What happens to a booked job whose day passes with no estimate: is it cancelled, charged, or left open?
42. Can a car have more than one open job at a time, for example a booked job and an approved one?
43. Can the same mechanic send a second estimate on a job to revise it? If the first mechanic cannot finish, can the back office move the job to another mechanic?
44. May a mechanic send a new estimate on a job that is already estimated, and can a rejected job be estimated again?
45. Should plates be compared ignoring case, spaces and dashes, so that "ab 123 cd" and "AB-123-CD" count as the same plate?
46. Are the flat fees (3000, 2000 and the storage charge) taxed at 21%, or are they final amounts?
47. Do jobs the back office writes down afterwards start as `booked` and go through the estimate and answer like any other, and do the Sunday and six-car limits apply to them?
48. When a car is sold, scrapped or changes owner, may its plate be registered again, and by whom, given that there is no endpoint to remove a car?
49. After valid_until, should a customer who sends the decision they already gave get the job back unchanged, or a "too late" refusal? And what if they send the opposite decision after answering?
50. Besides Sunday, which days are closed (for example public holidays), and how far ahead can a car be booked?
51. Should the back office be able to register a car for a customer, since only customers can register cars today and the back office writes down past jobs?
52. A booked job whose day has passed with no estimate still uses its place that day. Should it keep doing so, or should it be cancelled, and by whom?
53. Is labour charged to the exact minute, or rounded up to a block such as 15 minutes?
54. Can any mechanic send an estimate on any booked job, or does the back office assign each job to a mechanic first?
55. Is there a limit on how far ahead a car can be booked?
56. Can one car have more than one open job (booked, estimated or approved) at the same time?
57. Can a part be retired, renamed or removed from the catalogue, and may two parts share the same name?
58. Is there a maximum labour time for an estimate or finished work, or should any length of 30 minutes or more be accepted?
59. When a car is sold, how does the new owner get it registered, given that the plate can never be registered again?
60. What should happen to a booked job whose day has passed without an estimate, such as a car that never came in: stay booked for ever, be cancelled, or be charged anything?
