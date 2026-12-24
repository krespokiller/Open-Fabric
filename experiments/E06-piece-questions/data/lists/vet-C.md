1. A vet is created without a visit fee. Should the service refuse this, or create the vet with no fee?
2. Two appointments of the same day start at the same time, for two different pets or vets. In which order should the list of that day show them?
3. Can a payment of 0 cents be noted at the desk?
4. POST /people: An owner is created with a visit fee. Should the service refuse this, or ignore the fee?
5. POST /medicines/{id}/deliveries: Can a number of units be zero: a delivery of 0 units, or a visit that lists a medicine with a quantity of 0?
6. POST /people: Can a vet have a visit fee of zero?
7. Can a medicine have a price of zero, for example a vaccine given free of charge?
8. Lists are in the order of a name. Should capital letters and accents be sorted the way a reader expects (Alfa before Zeta, and Ñandú next to Nandu), or by plain character codes (all capital letters before small letters, accents last)?
9. A vaccine is booked at one price, and a delivery changes the price before the vet finishes the visit. Should the owner be charged the price of the day of the booking, or the price of the day of the visit?
10. When a vet cancels an appointment less than 24 hours before its start, should the owner get a bill for half the fee of the vet, as when the owner cancels late?
11. May a vet finish an appointment before its start time?
12. A vet marks a visit as missed but also lists medicines used. Should the service refuse this, or mark the visit as missed and leave the medicines out of the bill and of the stock?
13. Can a vet finish an appointment before its start time, for example to write down the result in advance? If not, what should happen when they try?
14. If a vet marks an appointment as missed but also sends a note or medicines, should that be refused, or kept with the medicines left out of the stock and the bill?
15. A vet marks an appointment as missed but also lists medicines that were used. Should that be refused, or should the medicines be ignored (no stock taken, no lines on the bill)?
16. A vaccine is billed when its appointment is finished, but its price may have changed since it was booked. Which price is billed: the one at booking, or the one at finish?
17. A vet writes down a dose of a vaccine that the same pet already had on the same day or on a later day. Is it a first dose (booster due 28 days later) or a repeat (due after the repeat days of the vaccine), and which dose counts as the latest?
18. A vet writes down a dose of a vaccine for a day before a dose the pet already had. Which of the two is the first dose, the one that gets the 28-day booster? And what is the due date of the other one?
19. A pet has two doses given on the same day. In which order should the list of its vaccines show them?
20. Two doses are given to the same pet on the same day: in which order should they come in the list of vaccines of the pet, which is newest first?
