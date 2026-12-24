1. How long is a parcel free after a courier leaves it, and does that period depend on the parcel size or the locker?
2. How many days of free storage does a parcel get after it is left in its door, and does that period differ by parcel size?
3. When a parcel is left in its door, how long is it free before late fees start, and does that length depend on the parcel size or on the town?
4. Is the late fee charged only when the neighbour picks up the parcel, or does it build up on their balance every day the parcel waits?
5. Is a late fee charged once, when the parcel is picked up, or does it build up each day while the parcel waits? If it builds up, does an unpaid late fee count toward the 1000-cent limit on new parcels for that neighbour?
6. When a courier takes a returned parcel back, is the price they paid at announcement refunded to them, or do they keep it?
7. Is there a maximum late fee per parcel, or can it keep growing for as long as the parcel waits?
8. Are the closed hours (23:00 to 06:00) in UTC or in the local time of each town?
9. In the monthly report, which moment decides the month of a parcel: announced, left, or closed (picked up, returned or cancelled)? If a parcel is announced in May and picked up in June, is it counted in both months or only one? Do `prices_minor` and `late_fees_minor` include parcels that are still waiting?
10. Does a parcel go back to the courier automatically 7 days after its free time, or only when the courier takes it back? If nobody collects it and the courier never takes it back, does its door stay taken?
11. Besides leave, pickup and return, are announce, extend, cancel and payments also refused during the closed hours?
12. Are the closed hours (23:00 to 06:00) and the Sunday rule for `free_until` measured in UTC or in the towns' local time? Is 23:00 itself closed, and is 06:00 itself open?
13. Do announcing, extending and cancelling also stop between 23:00 and 06:00, or only leaving, picking up and taking back?
14. When the courier takes back an unclaimed parcel, is the price they paid refunded to their balance?
15. During closed hours, may couriers still announce, cancel or extend a parcel, and may the office still type payments?
16. Is a time of exactly 23:00:00 already closed, and is exactly 06:00:00 already open?
17. If a neighbour owes 1000 cents or more, can a courier still leave a parcel that was already announced for that neighbour, or is only a new announcement refused?
18. When is a late fee added to the neighbour's balance: when the parcel is picked up, or as it accrues while the parcel waits?
19. Can an `at` be later than the real current time? How far in the past can an `at` be and still be accepted?
20. Is there a limit on how far a neighbour's balance can go negative through late fees, or can it keep going down?
