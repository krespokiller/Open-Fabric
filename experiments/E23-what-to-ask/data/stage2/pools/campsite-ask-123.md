1. A guest is still on the pitch after the day `to`. Should the stay stay `arrived` and keep the pitch blocked, should the extra nights be charged, and at what price?
2. A guest's booked stay has passed its `from` day and the guest never arrives or cancels: should it keep blocking the pitch and counting as sleeping, with the full bill, or should reception be able to mark it as a no-show, release the pitch, and charge a fee?
3. When a stay is cancelled after the free period, should any money the guest has already paid above the fee be refunded automatically at the moment of cancelling, or should reception record that refund at the desk?
4. A booked guest does not arrive and the day `from` has passed. Does the stay keep the pitch blocked, is it cancelled automatically, and what does it cost?
5. If an arrived guest is still on the pitch after the day `to`, should reception be able to record the departure on a later day, should those extra nights be charged, and how should the stay be corrected?
6. Can reception or the back office waive or reduce the late-cancellation fee, for example when we caused the cancellation or the guest has an emergency? If so, who may do it and how should it be recorded?
7. When a cancellation or a changed stay leaves the amount paid above the new total, should the excess be refunded automatically, or stay as money owed for reception to refund at the desk?
8. When a stay is cancelled after the guest has already paid more than the cancellation charge, should the excess be refunded automatically, or kept as credit that reception refunds at the desk?
9. What happens to a booked stay whose guest never arrives: should it be closed automatically at some point (and with which status), should the full stay be charged, and should it keep blocking its pitch, counting toward the dog limit and counting in the sleeping numbers?
10. For the limit of 4 dogs a night, do the nights a dog stayed before the guest left early still count toward the limit?
11. When a change to a booked or arrived stay makes the bill smaller than what has already been paid, should the difference be refunded automatically, or kept as money owed to the guest for reception to refund at the desk?
12. If a guest is still on the pitch after the day `to`, may reception record the departure? Are the extra nights charged, at what price, and does the pitch stay blocked until they leave?
13. Can reception or the back office ever go over the limit of 4 dogs on a night? If so, who must approve it?
14. When a guest leaves before `to`, should the stay keep its original `to` in its record and in the bill, or should `to` move to the day they left?
15. Should a cancel on an arrived stay be refused or allowed? If a guest has arrived and then wants to go, what should reception do?
16. If a change adds a dog to an arrived stay, should the limit be checked for the nights already passed, and what happens if it is full on those nights?
17. For a late cancellation, the charge is one `night_minor`: if the stay starts in July or August, should the 30% surcharge apply to that charge?
18. May guests change their own stays at any time, or are there deadlines or fees for changing dates or extras, for example no changes within 7 days of arrival?
19. Is changing `to` on an arrived stay how an early departure is recorded? If so, is the guest still billed for the nights as originally booked?
20. When 30% is added to a `night_minor` that does not come out in whole cents, should the result be rounded down, rounded to the nearest cent, or rounded up?
21. When counting dogs against the limit of 4 on a past night, should a left stay count for the nights it actually had a dog there, or should it be ignored completely as the brief reads?
22. Do children count as people for `max_people` and for the free-pitch search?
23. For a cancelled stay, should `GET /stays/{id}/bill` show only the cancellation charge (zero for a free cancellation), or still show the amounts the stay would have cost?
24. For the sleeping count on a past day, should guests whose stay has since ended by leaving early still count for the nights they actually slept there, so that old day pages are correct?
25. Does a second tent add to the number of people a tent pitch can hold, or does it take up a place of its own?
26. When a guest with a dog leaves early, should that dog stop counting toward the four-dog limit for the nights after the day they left, even though the bill still charges those nights?
27. How should the 30% July and August surcharge be rounded to whole cents: up, down, or to the nearest cent with halves going up?
28. Is there an age limit for children, and do babies or very young children pay anything?
29. When a pitch cannot be used (for example after flooding or repairs), how should reception move the guests booked on it, should the move carry a cancellation charge, and how is a pitch taken out of service for new bookings?
30. Is there an age limit for a child? Do infants pay anything, and do they count towards `max_people`?
31. How should the 30% July and August surcharge be rounded when it does not come to a whole number of cents?
32. If the price of a pitch changes after guests have booked, should their existing stays keep the old `night_minor`, or should their bills use the new price?
33. Which pitch kinds may take electricity and which may take a dog? For example, may dogs stay in cabins, and do all tent and caravan pitches have electricity?
34. When reception types in a stay that started earlier, is a stay whose `to` is today still accepted, or does it count as already ended?
35. In the lists of a day, how should pitch names with numbers be sorted (for example "Pitch 10" before or after "Pitch 2"), and can two pitches have the same name?
36. Do any pitches need to be closed for a period, such as for repairs or over winter? If so, should the free search and booking skip them, and who sets that?
37. Must a guest pay anything when booking or before arrival, or can a stay stay unpaid until the desk?
38. For reception's back-dated stays, does a stay whose `to` is today count as "not ended yet", so reception can still enter it, or must `to` be after today?
39. When a receptionist leaves or a key is lost, how should their access be removed or replaced, and who may do it?
40. Can a pitch be taken out of use for repairs? If so, what happens to the bookings already on it?
41. After the seven-day cancellation window, should shortening a booked stay or removing nights ever be charged, or is only cancelling charged?
42. How should pitch names sort alphabetically? For example, should "Pitch 2" come before "Pitch 10", and must pitch names be unique?
43. When a guest or receptionist leaves, should their key be revoked or the person removed? What happens to their future stays?
44. Once a guest has arrived, which dates of the stay may reception change: can `from` be moved, and can `to` be moved earlier than the day it is now?
45. Will prices change during the year, and if so, should stays already booked keep the old price?
46. If a guest wants a different pitch, is that a cancellation and a new booking, with the cancellation rules applied to the first one?
47. When a returning guest comes back, should reception create a new person record each time, or reuse the earlier record so the guest's stays stay together?
48. Do we need to record how money was paid at the desk, such as cash or card, or is the amount enough?
49. Must pitch names be unique? If not, how should pitches with the same name be ordered on the page of a day?
50. Are any periods other than July and August priced differently, such as Christmas, Easter or public holidays?
51. Can a receptionist book a stay for themselves or their family as a guest, and should reception be able to book for a person with the reception role?
