1. A guest is still on the pitch after the day `to` and has not left. Should the bill count only the nights up to `to`, or should the extra nights be charged, and at what price? Should the pitch stay blocked for new bookings until reception records the departure?
Answer: The bill counts only the nights from `from` to `to`. Others can book the pitch from the day `to`, but nobody can arrive there until reception records the departure.

2. When a guest leaves before their last day, should the stay's `to` change to the day they left, or keep the day it was booked for?
Answer: It keeps its original `to`, and the guest pays all the nights up to it, also if they leave early. The pitch can be booked again from the day they left.

3. How should the 30% July and August pitch surcharge be rounded when it gives a fraction of a cent (for example on a night price of 2401)?
Answer: To the nearest cent, with half a cent up. Round each amount of the bill only once, at the end, not night by night.

4. A guest has a booked stay and never arrives. Should the stay stay `booked`, with its pitch blocked and its bill running, until someone cancels it? Or should it be closed automatically on a certain day? Is the guest charged anything for not arriving?
Answer: It stays `booked` until the guest or reception cancels it: until then it keeps its pitch, counts for the dogs and for `sleeping`, and has the full bill for all its nights. If it is cancelled then, the bill is the `night_minor` of the pitch, once.

5. If a booked stay's nights pass and the guest never arrives, should it stay `booked` (still billed, still counted as sleeping) or be cancelled, and by whom?
Answer: It stays `booked`, still billed and still counted as sleeping, until it is cancelled. The guest or reception can cancel it.

6. If a cancellation or a date change makes the bill less than what was already paid, is the excess refunded automatically, or must reception refund it at the desk?
Answer: Nothing is automatic: reception gives it back at the desk and writes down the refund. Until then `due_minor` is negative, because we owe that money to the guest.

7. A guest leaves before `to`. Should the stay keep its original `to`, so the early leaver is in no departures list and is still billed to the original last day? Or should the early leaver appear in the departures of the day they leave?
Answer: It keeps its original `to` and is billed for all the nights up to it. The early leaver is not in the departures of any day, because there I only want stays still `arrived`.

8. If an arrived guest is still on the pitch after their last day and has not been recorded as left, what should happen to the stay, the bill and the pitch?
Answer: The stay is still `arrived` and the bill is only for the nights from `from` to `to`. Nobody else can arrive on that pitch until reception records the departure.

9. If reception types a payment larger than the amount due, should the system refuse it, or accept only the amount due?
Answer: Refuse it. A payment is never more than `due_minor`.

10. A stay is cancelled within the free period. Should its bill show zero everywhere, or the full bill as it stood before cancelling? In either case, should `paid_minor` and `due_minor` still reflect the payments already made?
Answer: Cancelling in time is free, so the amounts of the stay are zero. `paid_minor` is still the payments minus the refunds, and `due_minor` is the total minus that, negative when we owe the guest money.

11. When we change a pitch's price, should stays already booked on it be billed at the new price, or keep the old one?
Answer: I do not mind. Do what is usual.

12. When a booked stay that starts in July or August is cancelled after the free period, is the one charged night at the 30% surcharge price or at the plain night price?
Answer: The plain `night_minor` of the pitch, once, and nothing else.

13. The 30% July and August surcharge can give fractions of a cent (for example 2405 × 30%). Should it be rounded per night or per stay, and up, down or to the nearest cent?
Answer: To the nearest cent, with half a cent up. Round each amount of the bill only once, at the end, not night by night.

14. Can a single pitch be closed for a period (repairs, season), or can the whole campsite close on certain dates, and if so, what happens to stays already booked then?
Answer: I do not mind. Do what is usual.

15. When a guest leaves before their `to` day, should the stay's `to` change to the day they left, or keep the booked end day while the bill still charges all the booked nights?
Answer: It keeps the booked `to`, and the bill still charges all the booked nights.

16. Does a child pay the 300 a night at any age? Is there an age below which a child pays nothing, or an age from which a child pays the adult rate?
Answer: A child pays 300 a night. About ages, I do not mind. Do what is usual.

17. For the limit of 4 dogs a night, when a stay has left early, does it stop counting for all its nights, or only for the nights after the day they left?
Answer: A stay that has left does not count for the dog limit at all, for any of its nights.

18. If a guest has not left by their `to` day, are the extra nights billed, does the stay stay arrived and keep the pitch blocked, and does reception extend the stay by hand?
Answer: The bill is only for the nights from `from` to `to`, and the stay is `arrived`, with nobody else able to arrive on the pitch, until reception records the departure. If the stay has to be longer, reception can change its `to`.

19. An arrived guest wants to change the stay. Which dates may still change? Can `to` be moved before today, for example to record an early leave? Can `from` be moved to a day before the 3-day back-entry window?
Answer: Once they have arrived, the `from` cannot change any more, and `to` can only move later, never earlier. Nights at the end, adults, children and extras can be added, but none of them can be taken away.

20. The 30% summer surcharge can give a fraction of a cent (for example 2401 × 1.3). Should that round up, down, or to the nearest cent?
Answer: To the nearest cent, with half a cent up. Round each amount of the bill only once, at the end, not night by night.
