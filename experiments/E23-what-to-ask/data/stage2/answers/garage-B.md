1. A customer who rejects is charged 3000, but a rejected job can never be handed back. How is that 3000 paid, and does the customer's car ever get collected?
Answer: A customer who rejects is charged 3000 on the job when they reject. How it is paid and how the car leaves, I do not mind. Do what is usual.

2. When an estimate passes its valid_until without an answer, should the job stay open indefinitely, be cancelled, or be handled some other way, and does the customer owe anything?
Answer: It is too late to answer from that moment, and the customer owes nothing for not answering. What you do with the job, I do not mind. Do what is usual.

3. Is the 3000 charged on a rejection plus 21% tax, or is 3000 the full amount with no tax? Do the 1000 late fees and the 2000 cancellation fee carry tax too?
Answer: No tax on those: the 21% goes only on top of labour and parts. The 3000, the 2000 and the 1000 a day are the full amounts.

4. For a car finished on 1 June, how much is added to the bill if it is handed back on 3 June, 4 June, 5 June and 6 June?
Answer: On 3 June and 4 June nothing, because the car stays free for 3 days after it is finished. On 5 June it is 1000, and on 6 June it is 2000.

5. When a customer rejects, what must `price_minor` be (the estimate's price?), and is the 3000 written into the job's `charged_minor` straight away?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes. And yes, the 3000 goes into `charged_minor` when they reject.

6. Should the back office be able to register a car for a customer, for example at the desk? The brief only lets customers register cars.
Answer: No, customers register their own cars.

7. How far ahead can a customer book, and besides Sundays, are any days closed (public holidays, for instance)?
Answer: A customer can book from tomorrow on, and at most 60 days ahead; this limit is only for customers. About other closed days: nothing that I can think of now.

8. Is the 2000 cancellation charge recorded in `charged_minor` of a cancelled job, and what is `charged_minor` of a cancelled job otherwise?
Answer: Yes, a customer who cancels on the `day` of the job or later has 2000 in `charged_minor`. Any other cancelled job has 0.

9. On finishing, the real parts may differ from the approved estimate. Do extra parts leave the stock, do estimate parts that were not used go back to the stock, and is the finish refused if the stock for the extra parts is short?
Answer: On finishing, the extra parts leave the stock and the parts that were not used go back to it. If there is not enough stock for the extra ones, the finish is refused and nothing changes.

10. Should plates be compared ignoring case, spaces and dashes, so that "ab 12 cd" and "AB12CD" count as the same plate?
Answer: Small letters and spaces do not matter: we keep and return plates in capital letters and without spaces, however they are typed. About the dashes, I do not mind. Do what is usual.

11. Can a mechanic send a new estimate for a job that is already `estimated`, or for a `rejected` job, and what happens to the earlier estimate?
Answer: Yes, the mechanic can send a new one while the job is `estimated` or `approved`: it replaces the old one, the job goes back to `estimated` and the customer has to answer again. Not for a `rejected` job.

12. Must the stock cover an estimate when the mechanic sends it, or only when the customer approves it?
Answer: When the customer approves it: that is when the parts leave the stock, and if there are not enough the call is refused and nothing changes.

13. If an approved job is never finished, should its parts stay reserved indefinitely, or should the job be cancelled after some time?
Answer: The parts stay out of the stock while the job is `approved`, and go back if it stops being `approved` before it is finished. Whether to cancel it after some time, I do not mind. Do what is usual.

14. How far back may the back office write jobs, and do the Sunday rule and the limit of 6 cars a day apply to those backdated jobs too?
Answer: We do not take cars in on Sundays and we take at most 6 on the same day, whoever books them, so yes to both. How far back they can write jobs, I do not mind. Do what is usual.

15. Can a car have more than one job open at the same time (booked, estimated or approved)?
Answer: No. A new job is refused until the previous one of that car is `rejected`, `cancelled` or `handed_back`.

16. When are the part prices of an estimate fixed: when the mechanic sends it, or when the customer approves it?
Answer: The customer approves the price of the estimate, and the finished work uses the part prices of the approved estimate. When exactly those prices are fixed, I do not mind. Do what is usual.

17. If the finished work costs more than the approved estimate, should the customer pay the higher amount without being asked again, or is there a limit or a new approval step?
Answer: The customer pays the price of the finished work without being asked again, but it can be at most 10% above the price of the approved estimate. Above that, finishing the job is refused.

18. When a customer answers and `price_minor` is not the estimate's price, should the call be refused or the value ignored?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

19. Is an `Idempotency-Key` scoped to one caller, and what happens if the same key comes with a different body, or if the first attempt was refused (for example, because the day was full)?
Answer: A caller who repeats a key of theirs gets the first job back, not another. For a different body or a first attempt that was refused, I do not mind. Do what is usual.

20. Is there a maximum for `labour_minutes`, and a maximum or minimum for a part's `quantity` (can it be zero)?
Answer: Labour is never less than 30 minutes. For a maximum, and for the quantities, I do not mind. Do what is usual.
