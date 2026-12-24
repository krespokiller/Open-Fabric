1. Is the 3000 charged on a rejection plus 21% tax, or is 3000 the full amount with no tax? Do the 1000 late fees and the 2000 cancellation fee carry tax too?
Answer: No tax on those: the 21% goes only on top of labour and parts. The 3000, the 2000 and the 1000 a day are the full amounts.

2. A customer who rejects is charged 3000, but a rejected job can never be handed back. How is that 3000 paid, and does the customer's car ever get collected?
Answer: A customer who rejects is charged 3000 on the job when they reject. How it is paid and how the car leaves, I do not mind. Do what is usual.

3. For a car finished on 1 June, how much is added to the bill if it is handed back on 3 June, 4 June, 5 June and 6 June?
Answer: On 3 June and 4 June nothing, because the car stays free for 3 days after it is finished. On 5 June it is 1000, and on 6 June it is 2000.

4. When a customer rejects, what must `price_minor` be (the estimate's price?), and is the 3000 written into the job's `charged_minor` straight away?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes. And yes, the 3000 goes into `charged_minor` when they reject.

5. When the customer approves, must their price_minor equal the estimate price exactly? If it differs, should the call be refused, or should the estimate price be used?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

6. When an estimate passes its valid_until without an answer, should the job stay open indefinitely, be cancelled, or be handled some other way, and does the customer owe anything?
Answer: It is too late to answer from that moment, and the customer owes nothing for not answering. What you do with the job, I do not mind. Do what is usual.

7. When a customer answers and `price_minor` is not the estimate's price, should the call be refused or the value ignored?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

8. On finishing, the real parts may differ from the approved estimate. Do extra parts leave the stock, do estimate parts that were not used go back to the stock, and is the finish refused if the stock for the extra parts is short?
Answer: On finishing, the extra parts leave the stock and the parts that were not used go back to it. If there is not enough stock for the extra ones, the finish is refused and nothing changes.

9. A customer who rejects is charged 3000, but a rejected car cannot be handed back in this service. Should the 3000 be paid at rejection, and how is the car released?
Answer: A customer who rejects is charged 3000 on the job when they reject. How it is paid and how the car leaves, I do not mind. Do what is usual.

10. Is the 2000 cancellation charge recorded in `charged_minor` of a cancelled job, and what is `charged_minor` of a cancelled job otherwise?
Answer: Yes, a customer who cancels on the `day` of the job or later has 2000 in `charged_minor`. Any other cancelled job has 0.

11. Is the storage charge free through finished_on + 3 days, with each day from finished_on + 4 through the hand-back day charged 1000? Please confirm the exact boundary.
Answer: Yes, exactly: free through `finished_on` + 3 days, and 1000 for each day from `finished_on` + 4 on, including the day of the hand-back.

12. When a customer approves, should the parts be priced at the prices from when the estimate was sent, or at the prices on the day of approval?
Answer: The customer approves the price of the estimate, and the finished work uses the part prices of the approved estimate. When exactly those prices are fixed, I do not mind. Do what is usual.

13. When the back office cancels a job on or after its day, is any charge made, or is the 2000 only for customer cancellations?
Answer: No charge: the 2000 is only for customers who cancel. When the back office cancels, it is free.

14. How is the 2000 cancellation charge collected, given that a cancelled job is never handed back? Should the job's charged_minor show 2000 after the cancellation?
Answer: Yes, `charged_minor` shows 2000 after the cancellation. How it is collected, I do not mind. Do what is usual.

15. The customer's answer includes a price_minor. If it differs from the price we calculated, should the call be refused, or should we accept the customer's price?
Answer: It is the price the customer saw, whether they approve or reject. If it is not the price of the estimate as it is now, the answer is refused and nothing changes.

16. For a finished car, is `finished_on` + 3 days the last free day, so the first 1000 is due on `finished_on` + 4? Please confirm with an example.
Answer: Yes. A car finished on 1 June is free through 4 June, and if we hand it back on 5 June it adds 1000.

17. Do the 21% tax apply only to labour and parts, or also to the 3000 rejection charge, the 2000 cancellation charge and the 1000 storage charges?
Answer: Only to labour and parts. The 3000, the 2000 and the 1000 a day carry no tax.

18. If a customer has already approved or rejected a job and then sends the other decision, should we refuse it, or change the decision?
Answer: Refuse it. Only an `estimated` job can be answered.

19. A rejected car never reaches the hand-back step, which is for finished jobs only. How does a rejected car leave the workshop, and does it owe anything for storage?
Answer: It owes the 3000 of the rejection and nothing for storage, which is only for finished cars. How it leaves the workshop, I do not mind. Do what is usual.

20. If the customer does not answer before valid_until, what happens to the job? May the mechanic send a new estimate, may the back office cancel it, and is any charge made? (A customer can no longer cancel an estimated job.)
Answer: Yes, the mechanic can send a new one while the job is `estimated` or `approved`: it replaces the old one, the job goes back to `estimated` and the customer has to answer again. The back office can also cancel it, and nothing is charged; what else happens to the job, I do not mind. Do what is usual.
