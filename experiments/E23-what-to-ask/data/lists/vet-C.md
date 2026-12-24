1. A booking at 10:00 blocks the vet only until 10:30, so a second booking for the same vet at 10:30 is accepted, whatever the visit is. Is that right?
2. A vet can mark tomorrow's 10:00 appointment as done today; the owner is billed at once and the medicines leave the stock. Is that right, or should finishing wait until the start time has passed?
3. A vet can mark an appointment `done` or `missed` before its start, for example an appointment on 2031-05-10 at 09:00 can be finished today. Is that right?
4. The front desk key cannot book an appointment, cancel one, or register a pet for an owner; those calls are refused with 403, and only the owner or the vet can do them. Is that right?
5. An appointment at 10:00 that nobody closes stays "booked" forever: it is never billed, it cannot be cancelled after 10:00, and it still counts toward its owner's limit of 3 bookings. Should it become "missed" and be billed the full fee automatically after its start?
6. A vet can write an emergency for a time years ago, for example 2020-01-01 at 03:00, and the visit goes into the owner's bills with no limit on how far back. Is that right?
7. A vet can mark an appointment that starts at 18:00 today as done or missed at 10:00, and the bill is created at once. Is that right?
8. An owner already has 3 booked appointments. A vet can still write a 4th in an emergency for that owner's pet, and then the owner cannot book again until one is finished or cancelled. Is that right, or should emergency visits be left out of that count?
9. Public holidays are normal working days: owners can book on Friday 25 December 2026 from 09:00 to 18:00 UTC. Is the clinic open then, or should owners be refused on public holidays?
10. A vet can cancel an appointment one minute before its start, and nothing is billed to the owner. Is that right?
11. A medicine is delivered at a new price, and the 20 units already on the shelf are billed at the new price when used. Is that right, or should old stock keep its old price?
12. An owner with 3 appointments in the past that were never marked `done` or `missed` cannot book anything else until a vet marks them. Should those stop counting toward the limit of 3?
13. An appointment still marked booked after its start, because no vet finished it, still counts toward the owner's limit of three bookings and cannot be cancelled. Is that right?
14. An owner's visit of 4000 is cancelled 2 hours before the start: the owner is billed 2000 plus 420 VAT, 2420 in all. Is VAT right on that half fee, and on the fee of a missed visit too?
15. If a medicine has 1 unit left and a vet records 2 units used, the whole finish is refused and nothing is written. Should the visit be recorded anyway, with the stock left at 0?
16. A pet can be booked for the same vaccine the day after its last dose, because the due date is not checked when booking. Is that right?
17. Every appointment takes 30 minutes whatever the visit, so a booking at 10:00 is refused for a vet who has an appointment at 10:20. Is 30 minutes right for every kind of visit, including vaccines and emergencies?
18. A visit is billed at the price the medicine has on the day it is finished, not the price on the day it was booked: a vaccine booked at 1250 and finished after a delivery at 1300 is billed 1300. Is that right?
19. If the clinic has no units left of a medicine when the vet finishes the visit, the finish is refused and the appointment stays booked. Is that right?
20. A pet that is due a vaccine booster still appears on the due list if it already has a booked appointment for that same vaccine. Should such pets be left off the list?
21. A dog whose rabies dose is due on 2031-05-01 stays on the vaccines-due list even when a rabies appointment for it is already booked for 2031-04-28. Should it drop off the list once booked?
22. A vaccine given at a done visit is billed at the medicine's price on the day of finishing, not the price when it was booked. Is that right?
23. A pet's first dose of a vaccine was given on 1 March, so its booster is due 29 March. If a vet later records an older dose of that vaccine from 1 February, that becomes the first dose: the booster moves to 1 March, and the March dose's due date moves to March plus the full repeat period. Is that right?
24. A pet can book the same vaccine again the day after a dose, because the only check is for another booked appointment for that vaccine. Is that right, or should a vaccine be booked only when it is due?
25. A vet can write an emergency vaccine dated two years ago; the dose is recorded on that date and its booster is counted from it. Is that right?
26. An owner books a visit on Monday 1 January 2029, a public holiday. It is accepted. Is the clinic open on public holidays, or should owners be refused those days?
27. A dog can be booked for any vaccine, including one meant for cats, because medicines have no species. Is that right?
28. If a dose is recorded for an earlier date than an existing dose of the same vaccine, the earlier one becomes the first dose with the 28-day booster, and the existing dose's due date moves. Is that right?
29. A vet or owner sends a start time of 20:30+02:00, and it is accepted as 18:30 UTC. Is that right, or should only times written in UTC (ending in Z) be accepted?
30. A vet can cancel any appointment up to its start, even one minute before, and the owner pays nothing. Is that right?
31. A payment entered by mistake cannot be undone or refunded. Is that right?
32. A vet books an emergency visit for a pet, and the owner cancels it 10 hours before the start. The owner is billed half the vet's fee. Is that right?
33. Every appointment lasts exactly 30 minutes, and an owner can book one starting at 09:07. Is that right, or should appointments have their own length and fixed start times?
34. A vet can book an emergency for any pet in the clinic, including a pet whose owner has never been seen by that vet, and the owner gets the bill. Is that right?
35. A vet cancels a visit one hour before its start. The owner pays nothing and the vaccine goes back into stock. Is that right?
36. An owner who cancels 1 hour before the start gets a bill for 2000 plus 21% VAT, so 2420 in total for a vet fee of 4000. Is that right?
37. If a booking fails with a conflict and the same Idempotency-Key is sent again after the slot is free, the booking is made then. Is that right?
38. An owner who has lost their api_key has no way to get a new one. Is that right, or do you need a way to issue a new key?
39. A missed appointment is billed the full fee of 4000 plus 21% VAT, so 4840 in total. Is that right?
40. An owner can book on Monday 2031-05-26, a public holiday, and the appointment is accepted. Is that right?
41. A vet with a visit fee of 0 finishes a visit with no medicines; the bill is for 0 and is marked paid at once. Is that right, or should a fee of 0 be refused?
42. A visit with a vet fee of 0 and no medicines creates a bill of 0 that is marked paid at once. Is that right?
43. A finished appointment cannot be corrected: a wrong medicine, quantity or note on a done visit has no way to be changed. Is that right?
44. A vaccine with no units left in stock cannot be booked, not even by a vet in an emergency. Is that right, or should a vet be able to write it anyway?
45. A time with another offset, such as 2031-05-10T20:30:00+02:00, is accepted and taken as 18:30 UTC. Should only UTC times be accepted?
46. Owners see the stock count and the price of every medicine in the medicine list. Is that right?
47. Vets have no working hours or days off, so an owner can book any vet on any weekday between 09:00 and 18:00 UTC. Should vets have their own days off?
48. A vet who leaves the clinic keeps the key they were given and can still see their diary, and there is no way to revoke it. Is that right?
49. Owners see the vet's note, such as "Ear infection", on the appointments of their pets. Is that right?
50. A visit with a vet fee of 0 and no medicines creates a bill of 0 that is marked paid at once. Is that right?
51. An owner can register the same pet twice with the same name and species, and both pets are kept. Is that right?
