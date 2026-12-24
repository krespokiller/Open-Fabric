1. How long is a parcel free after a courier leaves it, and does that period depend on the parcel size or the locker?
Answer: 72 hours from the moment the parcel was left, so `free_until` is `left_at` plus 72 hours. It is the same for every size and locker.

2. How many days of free storage does a parcel get after it is left in its door, and does that period differ by parcel size?
Answer: 72 hours from the moment the parcel was left, so `free_until` is `left_at` plus 72 hours. It is the same for every size.

3. When a parcel is left in its door, how long is it free before late fees start, and does that length depend on the parcel size or on the town?
Answer: 72 hours from the moment the parcel was left, so `free_until` is `left_at` plus 72 hours. It is the same for every size and town.

4. Is the late fee charged only when the neighbour picks up the parcel, or does it build up on their balance every day the parcel waits?
Answer: We charge it, and take it from the balance, at the moment of the pickup. While the parcel is `waiting`, `late_fee_minor` shows 0, however late it is.

5. Is a late fee charged once, when the parcel is picked up, or does it build up each day while the parcel waits? If it builds up, does an unpaid late fee count toward the 1000-cent limit on new parcels for that neighbour?
Answer: We charge it, and take it from the balance, at the moment of the pickup. While the parcel is `waiting`, `late_fee_minor` shows 0, however late it is. So until the pickup it does not count toward the 1000 cents.

6. When a courier takes a returned parcel back, is the price they paid at announcement refunded to them, or do they keep it?
Answer: They get nothing back. The parcel used the door, so we keep the whole price.

7. Is there a maximum late fee per parcel, or can it keep growing for as long as the parcel waits?
Answer: Yes, 500 cents for each parcel, however late it is.

8. Are the closed hours (23:00 to 06:00) in UTC or in the local time of each town?
Answer: In UTC, like all our times.

9. In the monthly report, which moment decides the month of a parcel: announced, left, or closed (picked up, returned or cancelled)? If a parcel is announced in May and picked up in June, is it counted in both months or only one? Do `prices_minor` and `late_fees_minor` include parcels that are still waiting?
Answer: In the month of its `announced_at`, for all the fields of the report, the late fee included, also when it is picked up in another month. Parcels still waiting are in the sums too, as they stand now; only cancelled ones are left out.

10. Does a parcel go back to the courier automatically 7 days after its free time, or only when the courier takes it back? If nobody collects it and the courier never takes it back, does its door stay taken?
Answer: Only when the courier takes it back, and they can do it when at least 7 days have passed since `free_until`. As long as the courier has not taken it, the neighbour can still pick it up and the door stays taken.

11. Besides leave, pickup and return, are announce, extend, cancel and payments also refused during the closed hours?
Answer: No. Only leaving, picking up and taking back are refused in those hours.

12. Are the closed hours (23:00 to 06:00) and the Sunday rule for `free_until` measured in UTC or in the towns' local time? Is 23:00 itself closed, and is 06:00 itself open?
Answer: Both in UTC, like all our times. 23:00 is already closed and 06:00 is already open.

13. Do announcing, extending and cancelling also stop between 23:00 and 06:00, or only leaving, picking up and taking back?
Answer: Only leaving, picking up and taking back are refused in those hours.

14. When the courier takes back an unclaimed parcel, is the price they paid refunded to their balance?
Answer: No, they get nothing back. The parcel used the door, so we keep the whole price.

15. During closed hours, may couriers still announce, cancel or extend a parcel, and may the office still type payments?
Answer: Yes to all of that. Only leaving, picking up and taking back are refused in those hours.

16. Is a time of exactly 23:00:00 already closed, and is exactly 06:00:00 already open?
Answer: Yes, we are closed from 23:00 until 06:00, so 23:00:00 is closed and 06:00:00 is open.

17. If a neighbour owes 1000 cents or more, can a courier still leave a parcel that was already announced for that neighbour, or is only a new announcement refused?
Answer: Only a new announcement is refused. What the neighbour owes does not stop the courier from leaving one that was already announced.

18. When is a late fee added to the neighbour's balance: when the parcel is picked up, or as it accrues while the parcel waits?
Answer: We charge it, and take it from the balance, at the moment of the pickup. While the parcel is `waiting`, `late_fee_minor` shows 0, however late it is.

19. Can an `at` be later than the real current time? How far in the past can an `at` be and still be accepted?
Answer: We always count with `at` and never with the clock of the server, because lockers report late. About a limit, I do not mind. Do what is usual.

20. Is there a limit on how far a neighbour's balance can go negative through late fees, or can it keep going down?
Answer: It can keep going down, because what a neighbour owes us never stops them from picking up a parcel. We only stop taking new parcels for them when they owe 1000 cents or more.
