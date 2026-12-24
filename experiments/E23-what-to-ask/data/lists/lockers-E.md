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
21. Is there a cap on late fees, such as a maximum number of days or an amount, for a parcel that nobody collects and the courier never takes back?
22. If a step's `at` is earlier than the step before it (for example a pickup before the parcel was left), should it be refused, or accepted as it happened?
23. For the monthly report, which time decides the month of each count: announced_at, left_at or closed_at?
24. Must the courier take back a parcel that nobody collects, or should it go back to the courier automatically once 7 days have passed since `free_until`?
25. Are the 48 hours of an extension added to the current free time, or counted from the time of the extension? Is an extension at exactly the free time still allowed?
26. Do parcels that are still announced or waiting count in the report's `parcels` number and in its money sums, or only the closed ones? If a parcel changes after the month ends, does that month's report change too?
27. When a parcel is announced, which doors count as free: those free at its announcement time `at`, or those free when the message arrives, given that lockers report late?
28. Can a neighbour who owes us money extend a parcel?
29. Are the three wrong codes counted per parcel across all neighbours, or per neighbour? Does a right code reset the count?
30. If a locker reports a step whose `at` is earlier than the step before it for the same parcel (for example a leave earlier than the announcement), or later than the server's time, should it be accepted, refused, or handled some other way?
31. Does a wrong code count when a neighbour who is not the parcel's neighbour sends it?
32. During the 30-minute lock, do wrong codes add to the count? When the lock ends, does the count start again from zero?
33. After 3 wrong codes, is a correct code also refused during the 30-minute lockout? Does a wrong code sent during the lockout extend it, and when the lockout ends, does the count of wrong codes start again at zero?
34. During the 30-minute lock, is a correct code also refused?
35. What makes a pickup "the same pickup" that arrives twice: the same code and neighbour, and how close in time? What happens if a second, different neighbour sends the right code to an already picked-up parcel?
36. Is the count of wrong codes kept per parcel across all neighbours, or per neighbour for each parcel?
37. After the 30-minute lock ends, does the count of wrong codes start again from zero, or does the next wrong code lock the parcel again straight away?
38. A half refund on cancellation can be a half cent (for example 62.5). Should it round up or down, and does the rounding favour the courier? Is exactly one hour after announced_at still the whole price?
39. What makes a second pickup "the same pickup": the same neighbour, the same code, or the same `at`? If a different neighbour sends the right code for a parcel that is already picked up, what should happen?
40. What makes a pickup the "same pickup" when it arrives twice: the same neighbour, the same code, the same time, or something else? If a different neighbour sends the right code for a parcel already picked up, what should happen?
41. At exactly `free_until`, is the parcel still free, and can the neighbour still extend it at that moment?
42. A half refund on a cancellation is 62.5 cents for a small parcel, 112.5 for a medium one and 187.5 for a large one. Is the courier the "customer" whose side we round to, so that these become 63, 113 and 188 cents?
43. When a courier takes a parcel back, does the courier get any of the price back?
44. Is the Sunday rule decided in UTC or in local time, and does it also move the first `free_until` that is set when the parcel is left, not only after an extension?
45. When the office types a negative payment larger than what a person has, should the whole payment be refused, or should the balance be taken down to zero with the rest left unpaid?
46. Is a cancellation at exactly one hour after `announced_at` still "up to one hour" and so a full refund? Is the hour measured to the `at` of the cancellation?
47. Can a neighbour receive parcels at any of the five towns' lockers, or only at lockers in their own town?
48. May a neighbour extend a parcel at the exact moment `free_until` arrives, or is the extension refused from that moment on?
49. A half refund of 125 or 225 cents gives a half cent. Should it be rounded up (63 and 113 cents)? Which party is "the customer" in the rounding rule?
50. How does the office take a door out of use, and what happens to a parcel that is already in that door? Can doors or lockers be added or removed after they are created?
51. May a courier announce a parcel for a neighbour who lives in a different town from the locker, and may every courier use every locker?
52. Is a courier balance of exactly -2000 cents still allowed? Is the limit checked on the balance after the price is taken?
53. If a step's `at` is earlier than the step before it (for example a leave earlier than the announce) or in the future, should it be accepted or refused?
54. If a courier never leaves an announced parcel, should it keep its door forever, or should the system release the door after some time?
55. Is a parcel for a neighbour allowed in any locker, or only in lockers in that neighbour's town? Can a courier leave parcels in any locker?
56. When the office has to fix a mistake (a wrong neighbour, a wrong price, or a parcel that is stuck), who may do it, and should the fix be recorded?
57. Can a door be taken out of use, for example when it is broken or being repaired? If so, what happens to a parcel already in that door, and how is the door brought back?
58. In the monthly report, which moment decides the month of a parcel: announcement, leaving, pickup or return? Are parcels still announced or waiting counted in `parcels` and in the sums, or only those closed in that month?
59. When a courier or a neighbour leaves us, what happens to their balance, their waiting parcels and their `api_key`, and how does the office correct a mistaken payment or announcement?
