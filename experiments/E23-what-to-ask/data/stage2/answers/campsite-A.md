1. What happens to a booked stay whose guest never arrives: should it be closed automatically at some point (and with which status), should the full stay be charged, and should it keep blocking its pitch, counting toward the dog limit and counting in the sleeping numbers?
Answer: It stays `booked` until the guest or reception cancels it: until then it keeps its pitch, counts for the dogs and for `sleeping`, and has the full bill for all its nights. If it is cancelled then, the bill is the `night_minor` of the pitch, once.

2. If a guest is still on the pitch after the day `to`, may reception record the departure? Are the extra nights charged, at what price, and does the pitch stay blocked until they leave?
Answer: Yes, when `due_minor` is `0`, and the bill is only for the nights from `from` to `to`. Others can book the pitch from the day `to`, but nobody can arrive there until reception records the departure.

3. When a pitch cannot be used (for example after flooding or repairs), how should reception move the guests booked on it, should the move carry a cancellation charge, and how is a pitch taken out of service for new bookings?
Answer: The pitch of a stay never changes, and a cancellation costs the same whoever cancels. About taking a pitch out of service, I do not mind. Do what is usual.

4. When a receptionist leaves or a key is lost, how should their access be removed or replaced, and who may do it?
Answer: I do not mind. Do what is usual.

5. If the price of a pitch changes after guests have booked, should their existing stays keep the old `night_minor`, or should their bills use the new price?
Answer: I do not mind. Do what is usual.

6. Can reception or the back office waive or reduce the late-cancellation fee, for example when we caused the cancellation or the guest has an emergency? If so, who may do it and how should it be recorded?
Answer: No. The charge is the same whoever cancels, and I have no exceptions.

7. Are any periods other than July and August priced differently, such as Christmas, Easter or public holidays?
Answer: No, only the nights that start in July or August have a different price.

8. Is there an age limit for a child? Do infants pay anything, and do they count towards `max_people`?
Answer: A child pays 300 a night, and each child counts as one person for `max_people`, just like an adult. About an age limit, I do not mind. Do what is usual.

9. When a returning guest comes back, should reception create a new person record each time, or reuse the earlier record so the guest's stays stay together?
Answer: I do not mind. Do what is usual.

10. When a guest leaves before `to`, should the stay keep its original `to` in its record and in the bill, or should `to` move to the day they left?
Answer: It keeps its original `to`, and the guest pays all the nights up to it, also if they leave early. The pitch can be booked again from the day they left.

11. When counting dogs against the limit of 4 on a past night, should a left stay count for the nights it actually had a dog there, or should it be ignored completely as the brief reads?
Answer: A stay that has left does not count for the dog limit at all, for any of its nights.

12. For the sleeping count on a past day, should guests whose stay has since ended by leaving early still count for the nights they actually slept there, so that old day pages are correct?
Answer: No. `sleeping` only counts the stays that are `booked` or `arrived`, so a guest who has left is not in it.

13. Can reception or the back office ever go over the limit of 4 dogs on a night? If so, who must approve it?
Answer: No, never more than 4 stays with a dog on any night.

14. Which pitch kinds may take electricity and which may take a dog? For example, may dogs stay in cabins, and do all tent and caravan pitches have electricity?
Answer: The only extra that depends on the kind is the second tent, which is just for tent pitches. In a cabin the electricity is included, so it costs nothing.

15. Does a second tent add to the number of people a tent pitch can hold, or does it take up a place of its own?
Answer: No, the people still have to fit in the `max_people` of the pitch. The second tent only adds the 700 a night.

16. May guests change their own stays at any time, or are there deadlines or fees for changing dates or extras, for example no changes within 7 days of arrival?
Answer: A guest can change their stay up to and including the third day before `from`. Later only reception can change it.

17. Must a guest pay anything when booking or before arrival, or can a stay stay unpaid until the desk?
Answer: They can book without paying, but to arrive `paid_minor` has to be at least 30% of `total_minor`. If it is less, we refuse the arrival.

18. Do we need to record how money was paid at the desk, such as cash or card, or is the amount enough?
Answer: The amount is enough, and whether it is a payment or a refund.

19. In the lists of a day, how should pitch names with numbers be sorted (for example "Pitch 10" before or after "Pitch 2"), and can two pitches have the same name?
Answer: Alphabetically, so "Pitch 10" goes before "Pitch 2". About two pitches with the same name, I do not mind. Do what is usual.

20. When 30% is added to a `night_minor` that does not come out in whole cents, should the result be rounded down, rounded to the nearest cent, or rounded up?
Answer: To the nearest cent, with half a cent up. Round each amount of the bill only once, at the end, not night by night.
