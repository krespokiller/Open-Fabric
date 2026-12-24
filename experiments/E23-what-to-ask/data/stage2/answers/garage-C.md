1. A rejected job can never be finished or handed back, yet a rejection charges 3000. When and how is that 3000 paid, and does the customer's car leave on rejection?
Answer: A customer who rejects is charged 3000 on the job when they reject. How it is paid and how the car leaves, I do not mind. Do what is usual.

2. Besides Sundays, which days is the workshop closed (public holidays, Christmas, a summer break), and should closures follow your local calendar even though the app works in UTC?
Answer: Besides Sundays, nothing that I can think of now. Days are always in UTC.

3. When a car is sold, scrapped or changes owner, may its plate be registered again, and by whom, given that there is no endpoint to remove a car?
Answer: No, the same plate cannot be registered twice, not even by another customer.

4. What should happen to a booked job whose day has passed without an estimate, such as a car that never came in: stay booked for ever, be cancelled, or be charged anything?
Answer: I do not mind. Do what is usual.

5. When the real finish costs more or less than the approved estimate, does the customer pay the finished price even if it is higher than what they approved, or must they agree to the extra first?
Answer: The customer pays the price of the finished work without being asked again, but it can be at most 10% above the price of the approved estimate. Above that, finishing the job is refused.

6. For jobs the back office writes down after the fact, which rules still apply: the Sunday closure, the cap of 6 cars per day, `valid_until` in the future and within 14 days, the stock limits, and the estimate and answer steps?
Answer: I made no exception for those jobs in any of the things you list: no Sundays, at most 6 cars a day whoever books them, `valid_until` in the future and at most 14 days away, stock never below zero, and the same estimate and answer steps.

7. For the `Idempotency-Key` on bookings: is the key scoped to each caller or shared by all; what happens if the same key comes with a different car or day; does a repeat return a job that has since been cancelled; and does a booking that was refused still use up the key?
Answer: A caller who repeats a key of theirs gets the first job back, not another, also if it has been cancelled since. For a different car or day, or a booking that was refused, I do not mind. Do what is usual.

8. Can the same mechanic send a second estimate on a job to revise it? If the first mechanic cannot finish, can the back office move the job to another mechanic?
Answer: Yes, the mechanic can send a new one while the job is `estimated` or `approved`: it replaces the old one, the job goes back to `estimated` and the customer has to answer again. The job cannot move to another mechanic: once one has sent an estimate, no other can estimate or finish it.

9. A customer cancellation charges 2000, but a cancelled job can never be handed back. When and how is that 2000 paid, and is the car collected?
Answer: The 2000 is charged on the job when the customer cancels on the day of the job or later. How it is paid and how the car is collected, I do not mind. Do what is usual.

10. When a customer does not answer an estimate before `valid_until`, should the job stay `estimated` for good, be cancelled automatically, keep its place among the 6 cars of its day, and can the back office answer on the customer's behalf?
Answer: From the moment of `valid_until` it is too late to answer, but only the customer can answer, not the back office, and only a `cancelled` job frees its place in the day. Whether it stays `estimated` or is cancelled automatically, I do not mind. Do what is usual.

11. After valid_until, should a customer who sends the decision they already gave get the job back unchanged, or a "too late" refusal? And what if they send the opposite decision after answering?
Answer: If they send the same decision again, they get the job as it is and nothing changes. The opposite decision is refused, because only an `estimated` job can be answered.

12. Should the back office be able to register a car for a customer, since only customers can register cars today and the back office writes down past jobs?
Answer: No, customers register their own cars.

13. How far ahead can a customer book a car in, can they book for the same day, and until what time of day?
Answer: A customer can book from tomorrow on, and at most 60 days ahead; this limit is only for customers. So they cannot book for the same day, at any hour.

14. Can one car have more than one open job (booked, estimated or approved) at the same time?
Answer: No. A new job is refused until the previous one of that car is `rejected`, `cancelled` or `handed_back`.

15. Should plates be compared ignoring case, spaces and dashes, so that "ab 123 cd" and "AB-123-CD" count as the same plate?
Answer: Small letters and spaces do not matter: we keep and return plates in capital letters and without spaces, however they are typed. About the dashes, I do not mind. Do what is usual.

16. If the parts used on finishing differ from the approved estimate, should extra parts be taken from stock, refused when stock is short, and should parts dropped from the list go back into stock?
Answer: On finishing, the extra parts leave the stock and the parts that were not used go back to it. If there is not enough stock for the extra ones, the finish is refused and nothing changes.

17. What does `price_minor` in an answer mean: must it equal the estimate's price exactly (otherwise refused), and what should it be when the customer rejects, since rejection is charged 3000?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

18. Is the price of an estimate set when the mechanic sends it, or recalculated when the customer answers? If a delivery changes a part's price in between, which price does the customer approve?
Answer: The customer approves the price of the estimate, and the finished work uses the part prices of the approved estimate. When exactly those prices are fixed, I do not mind. Do what is usual.

19. Is stock checked when the mechanic sends the estimate, or only when the customer approves it?
Answer: When the customer approves it: that is when the parts leave the stock, and if there are not enough the call is refused and nothing changes.

20. Is there a maximum labour time for an estimate or finished work, or should any length of 30 minutes or more be accepted?
Answer: Labour is never less than 30 minutes. For a maximum, I do not mind. Do what is usual.
