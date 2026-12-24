1. A rejected job can never be finished or handed back, yet a rejection charges 3000. When and how is that 3000 paid, and does the customer's car leave on rejection?
Answer: A customer who rejects is charged 3000 on the job when they reject. How it is paid and how the car leaves, I do not mind. Do what is usual.

2. When a customer rejects an estimate, what should `price_minor` be sent as, and should the job's `charged_minor` show the 3000 fee?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes. And yes, the 3000 goes into `charged_minor` when they reject.

3. When a customer does not answer an estimate before `valid_until`, should the job stay `estimated` for good, be cancelled automatically, keep its place among the 6 cars of its day, and can the back office answer on the customer's behalf?
Answer: From the moment of `valid_until` it is too late to answer, but only the customer can answer, not the back office, and only a `cancelled` job frees its place in the day. Whether it stays `estimated` or is cancelled automatically, I do not mind. Do what is usual.

4. A customer cancellation charges 2000, but a cancelled job can never be handed back. When and how is that 2000 paid, and is the car collected?
Answer: The 2000 is charged on the job when the customer cancels on the day of the job or later. How it is paid and how the car is collected, I do not mind. Do what is usual.

5. A rejected job is never finished, so no car is handed back: how does a rejected car leave the workshop, and when and how is the 3000 collected?
Answer: A customer who rejects is charged 3000 on the job when they reject. How it is paid and how the car leaves, I do not mind. Do what is usual.

6. When the real finish costs more or less than the approved estimate, does the customer pay the finished price even if it is higher than what they approved, or must they agree to the extra first?
Answer: The customer pays the price of the finished work without being asked again, but it can be at most 10% above the price of the approved estimate. Above that, finishing the job is refused.

7. An estimate can pass its valid_until with no answer, and no status covers that. Should the job then stay estimated, let the mechanic send a new estimate, and can the back office cancel it for free?
Answer: Yes, the mechanic can send a new one while the job is `estimated` or `approved`: it replaces the old one, the job goes back to `estimated` and the customer has to answer again. The back office can also cancel it, for free; whether it stays `estimated` meanwhile, I do not mind. Do what is usual.

8. When a customer approves, what happens if their `price_minor` differs from the estimate's price: is the call refused, or is the estimate's price used?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

9. If the parts used on finishing differ from the approved estimate, should extra parts be taken from stock, refused when stock is short, and should parts dropped from the list go back into stock?
Answer: On finishing, the extra parts leave the stock and the parts that were not used go back to it. If there is not enough stock for the extra ones, the finish is refused and nothing changes.

10. Is the price of an estimate set when the mechanic sends it, or recalculated when the customer answers? If a delivery changes a part's price in between, which price does the customer approve?
Answer: The customer approves the price of the estimate, and the finished work uses the part prices of the approved estimate. When exactly those prices are fixed, I do not mind. Do what is usual.

11. When are the part prices of an estimate fixed: when the mechanic sends the estimate, or when the customer approves it? If a delivery changes a price in between, which price counts?
Answer: The customer approves the price of the estimate, and the finished work uses the part prices of the approved estimate. When exactly those prices are fixed, I do not mind. Do what is usual.

12. What does `price_minor` in an answer mean: must it equal the estimate's price exactly (otherwise refused), and what should it be when the customer rejects, since rejection is charged 3000?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

13. What is price_minor in the customer's answer supposed to be? Must it equal the estimate's price exactly, and what should happen if the customer sends a different amount?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

14. Is stock checked when the mechanic sends the estimate, or only when the customer approves it?
Answer: When the customer approves it: that is when the parts leave the stock, and if there are not enough the call is refused and nothing changes.

15. Should the 3000 rejection charge be written into `charged_minor` straight away, is it subject to the 21% tax, and how is it collected, given that rejected jobs have no hand-back step?
Answer: Yes, the 3000 goes into `charged_minor` when they reject, with no tax, because tax is only for labour and parts. How it is collected, I do not mind. Do what is usual.

16. Please confirm the storage days exactly. If a car is finished on day F, is it free through F+3 and charged 1000 from F+4? What does a hand-back on F+3, F+4 and F+7 cost?
Answer: Yes, free through F+3 and charged from F+4. A hand-back on F+3 adds nothing, on F+4 it adds 1000 and on F+7 it adds 4000.

17. If the mechanic finishes with fewer of an approved part than the estimate, should the difference go back to stock?
Answer: Yes. On finishing, the parts that were not used go back to the stock, and any extra ones leave it.

18. Should the 2000 cancellation charge be written into `charged_minor` of the cancelled job, and is it subject to the 21% tax?
Answer: Yes, the 2000 goes into its `charged_minor`, with no tax, because tax is only for labour and parts.

19. At hand-back, is paid_minor checked against the charged_minor including the storage fee just added? If the amount is wrong and the car is refused, should the fee still be recorded?
Answer: Yes, it is checked against the amount with the late days included. Those days are only added when we hand the car back, so if it is refused nothing is recorded.

20. If the finished work uses a part that was not in the estimate, must stock cover it, and is it taken from stock at that point?
Answer: Yes to both. On finishing, the extra parts leave the stock and the ones that were not used go back to it, and if there is not enough stock the finish is refused.
