1. Is the 3000 charged on a rejection plus 21% tax, or is 3000 the full amount with no tax? Do the 1000 late fees and the 2000 cancellation fee carry tax too?
2. A customer who rejects is charged 3000, but a rejected job can never be handed back. How is that 3000 paid, and does the customer's car ever get collected?
3. For a car finished on 1 June, how much is added to the bill if it is handed back on 3 June, 4 June, 5 June and 6 June?
4. When a customer rejects, what must `price_minor` be (the estimate's price?), and is the 3000 written into the job's `charged_minor` straight away?
5. When the customer approves, must their price_minor equal the estimate price exactly? If it differs, should the call be refused, or should the estimate price be used?
6. When an estimate passes its valid_until without an answer, should the job stay open indefinitely, be cancelled, or be handled some other way, and does the customer owe anything?
7. When a customer answers and `price_minor` is not the estimate's price, should the call be refused or the value ignored?
8. On finishing, the real parts may differ from the approved estimate. Do extra parts leave the stock, do estimate parts that were not used go back to the stock, and is the finish refused if the stock for the extra parts is short?
9. A customer who rejects is charged 3000, but a rejected car cannot be handed back in this service. Should the 3000 be paid at rejection, and how is the car released?
10. Is the 2000 cancellation charge recorded in `charged_minor` of a cancelled job, and what is `charged_minor` of a cancelled job otherwise?
11. Is the storage charge free through finished_on + 3 days, with each day from finished_on + 4 through the hand-back day charged 1000? Please confirm the exact boundary.
12. When a customer approves, should the parts be priced at the prices from when the estimate was sent, or at the prices on the day of approval?
13. When the back office cancels a job on or after its day, is any charge made, or is the 2000 only for customer cancellations?
14. How is the 2000 cancellation charge collected, given that a cancelled job is never handed back? Should the job's charged_minor show 2000 after the cancellation?
15. The customer's answer includes a price_minor. If it differs from the price we calculated, should the call be refused, or should we accept the customer's price?
16. For a finished car, is `finished_on` + 3 days the last free day, so the first 1000 is due on `finished_on` + 4? Please confirm with an example.
17. Do the 21% tax apply only to labour and parts, or also to the 3000 rejection charge, the 2000 cancellation charge and the 1000 storage charges?
18. If a customer has already approved or rejected a job and then sends the other decision, should we refuse it, or change the decision?
19. A rejected car never reaches the hand-back step, which is for finished jobs only. How does a rejected car leave the workshop, and does it owe anything for storage?
20. If the customer does not answer before valid_until, what happens to the job? May the mechanic send a new estimate, may the back office cancel it, and is any charge made? (A customer can no longer cancel an estimated job.)
21. Does the 21% tax apply to the 3000 rejection fee, the 2000 cancellation fee and the daily storage fees, or only to labour and parts?
22. What happens to an `estimated` job whose `valid_until` passes unanswered: does it stay `estimated`, get cancelled, or something else, and does it keep its place on its day?
23. Can a rejected job be estimated again later, if the customer changes their mind?
24. A customer who cancels on or after the job's day owes 2000, but a cancelled job is never handed back. How is that 2000 collected, and should it be stored as the job's charged amount?
25. Should an estimate be refused when its parts are short in stock, or only when the customer approves?
26. When a delivery changes a part's price, does the estimate keep the price from when the mechanic sent it, or does the customer's approval use the current price?
27. When a mechanic finishes with parts different from the approved estimate, should extra parts be taken from stock, and should estimated parts that were not used go back to stock?
28. When are the part prices of an estimate fixed: when the mechanic sends it, or when the customer approves it?
29. Must the stock cover an estimate when the mechanic sends it, or only when the customer approves it?
30. If the finished work costs more than the approved estimate, should the customer pay the higher amount without being asked again, or is there a limit or a new approval step?
31. On finishing, if the work lists fewer parts than were approved, do the unused parts go back to stock? If it lists extra parts, do they come out of stock, and is the call refused when there are not enough?
32. If a hand-back is refused because paid_minor is wrong, should the storage charge already be written into charged_minor? Also, may the back office enter an earlier day for the hand-back than today?
33. If the customer pays a different amount than the charged amount at hand-back, what should happen: should the car stay in the workshop, and should a partial payment be recorded?
34. Can a mechanic send a new estimate for a job that is already `estimated`, or for a `rejected` job, and what happens to the earlier estimate?
35. May the mechanic who sent an estimate send a new one for the same job while it is still estimated?
36. Should an estimate be refused when its parts are out of stock at that moment, or only when the customer approves?
37. If a customer repeats an approve or reject after `valid_until`, do they get the job as it is, or is the call refused?
38. How far in advance may customers book a car in, and may they book for today? Is there a last day?
39. If an approved job is never finished, should its parts stay reserved indefinitely, or should the job be cancelled after some time?
40. Is an `Idempotency-Key` scoped to one caller, and what happens if the same key comes with a different body, or if the first attempt was refused (for example, because the day was full)?
41. How far back may the back office write jobs, and do the Sunday rule and the limit of 6 cars a day apply to those backdated jobs too?
42. Should a mechanic be able to send a corrected estimate before the customer answers the first one?
43. Does a back-office job written for a past day count toward the 6-car limit, is there a limit on how far back the back office can write one, and does the Sunday rule apply to these?
44. If a repeated Idempotency-Key arrives with a different car or day, should we return the first job or refuse the new request?
45. Can a car have more than one open job at the same time, for example one booked and one approved?
46. How far ahead can a customer book, and besides Sundays, are any days closed (public holidays, for instance)?
47. Should plates be compared ignoring case, spaces and dashes, so that "ab 12 cd" and "AB12CD" count as the same plate?
48. Can customers book a car in for today, and can they book days that have already passed?
49. Can a customer book a car that already has an open job (booked, estimated or approved)?
50. Can a car have more than one job open at the same time (booked, estimated or approved)?
51. Should the back office be stopped from writing down a job for a past Sunday?
52. Should plates be compared ignoring case, spaces and dashes, so that "ab-123" and "AB 123" count as the same car?
53. Should the back office be able to register a car for a customer, for example at the desk? The brief only lets customers register cars.
54. For the Idempotency-Key: if the same key comes with different details, what should happen, and is a key shared by all callers or only used by one caller?
55. Is there a maximum for `labour_minutes`, and a maximum or minimum for a part's `quantity` (can it be zero)?
56. Is there a maximum labour time for an estimate or a finished job, beyond the 30-minute minimum?
57. Should plates that differ only in capital letters or spaces count as the same plate?
58. Can a customer book for a day that has already passed, or only the back office?
59. For a rejection, what should price_minor be sent as, given that the charge is fixed at 3000?
