1. How is `free_until` set when a parcel is left: how many days of free storage does a neighbour get, and is it counted from the moment of leaving, from the announcement, or from something else? Is it `null` before the parcel is left?
Answer: 72 hours from the moment the parcel was left, so `free_until` is `left_at` plus 72 hours. It is `null` before that.

2. How many days of free storage does a parcel get after it is left, and does that period start at the `at` of the leave?
Answer: Yes, it starts at the `at` of the leave. It is 72 hours from the moment the parcel was left, so `free_until` is `left_at` plus 72 hours.

3. How many days is storage free after a parcel is left, and is that period counted from `left_at` or from `announced_at`?
Answer: From `left_at`. It is 72 hours from the moment the parcel was left, so `free_until` is `left_at` plus 72 hours.

4. Is the late fee charged only when the neighbour picks the parcel up, or does it build up while the parcel waits and count against the neighbour's balance right away (for the 1000-cent limit and for the report)?
Answer: We charge it, and take it from the balance, at the moment of the pickup. While the parcel is `waiting`, `late_fee_minor` shows 0, however late it is. So it does not count against the balance before the pickup.

5. When a neighbour picks up a parcel late, is the late fee charged then, and should `late_fee_minor` show a fee that is building up while the parcel is still waiting?
Answer: Yes. We charge it, and take it from the balance, at the moment of the pickup. While the parcel is `waiting`, `late_fee_minor` shows 0, however late it is.

6. When is a neighbour's late fee charged: at pickup, at return, or day by day while the parcel waits? If the courier later takes the parcel back, are late fees already charged on it refunded?
Answer: We charge it, and take it from the balance, at the moment of the pickup. While the parcel is `waiting`, `late_fee_minor` shows 0, however late it is. A returned parcel costs the neighbour no late fee, so there is nothing to refund.

7. Is there a maximum late fee, in days or in cents, for a parcel that waits a long time before the courier takes it back?
Answer: Yes, 500 cents for each parcel, however late it is. And a parcel that the courier takes back costs the neighbour no late fee.

8. An extension adds 48 hours, so what is the `at` in the extend request for: must it come before `free_until`, or is it only the time the extension happened?
Answer: It is the moment when the extension happened. Once `free_until` has passed it is too late to extend, so it cannot be after that.

9. When a courier takes a parcel back, do they get the announcement price returned, or do they keep it?
Answer: They get nothing back. The parcel used the door, so we keep the whole price.

10. When a courier takes a waiting parcel back, do they get their announcement price returned, or only when they cancel?
Answer: They get nothing back for a returned parcel: it used the door, so we keep the whole price. Only a cancellation gives money back, the whole price up to one hour after `announced_at` and half later.

11. Are announcing, extending and cancelling also refused between 23:00 and 06:00, or only leaving, picking up and returning?
Answer: Only leaving, picking up and taking back are refused in those hours.

12. Is there a maximum late fee per parcel, or does the daily fee keep growing for as long as the parcel stays waiting?
Answer: Yes, 500 cents for each parcel, however late it is.

13. In the monthly report, which timestamp decides which month a parcel belongs to: `announced_at`, `left_at` or `closed_at`?
Answer: In the month of its `announced_at`, for all the fields of the report, the late fee included, also when it is picked up in another month.

14. Are the closing hours the same in all five towns, and is exactly 23:00 closed and exactly 06:00 open?
Answer: Yes, the same in all of them. 23:00 is already closed and 06:00 is already open.

15. In the monthly report, which timestamp decides the month for each count: `announced_at`, `left_at`, or the `closed_at` of pickup and return? Do parcels that are still open (announced or waiting) count in `parcels` and in the fee sums?
Answer: In the month of its `announced_at`, for all the fields of the report, the late fee included, also when it is picked up in another month. Parcels that are still open count in `parcels` and in the sums; only cancelled ones are left out.

16. In the monthly report, do parcels still `announced` or `waiting` count in `parcels` and in the price and late-fee sums, or only parcels that were picked up or returned?
Answer: Yes, they count in `parcels` and in the sums, as they stand now. Only cancelled parcels are left out.

17. If a locker reports a step with an `at` earlier than the parcel's previous step, or later than the present, should we refuse it or accept it?
Answer: Earlier than the previous step of that parcel, we refuse it; the same `at` as the previous step is fine. As for the present, we always count with `at` and never with the clock of the server; beyond that, I do not mind. Do what is usual.

18. Which actions are blocked during the 23:00 to 06:00 closure: only leave, pickup and return, or also announce, extend and cancel? Are these hours UTC or the local time of each town, and is 23:00 itself closed and 06:00 itself open?
Answer: Only leaving, picking up and taking back are refused in those hours. The hours are in UTC, 23:00 is already closed and 06:00 is already open.

19. Between 23:00 and 06:00 the brief blocks leave, pickup and return; are announce, extend and cancel allowed in that window, and is a step whose `at` falls in it refused?
Answer: Yes, announce, extend and cancel are allowed then. A leave, a pickup or a return whose `at` falls in those hours is refused.

20. When the courier takes a parcel back, is the announcement price refunded to them, or does it stay charged?
Answer: It stays charged, they get nothing back. The parcel used the door, so we keep the whole price.
