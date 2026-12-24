1. How long does an appointment last, and does that depend on the vet, the reason for the visit or the species of the pet?
2. How long does an appointment last? Is it a fixed slot, or does the owner or vet choose the end time, and does the length depend on the vet, the visit type or a vaccine?
3. How long is an appointment, and how is its `end` set: one fixed length for every visit, a length per vet or per kind of visit, or chosen by the owner or vet when booking?
4. The paper cards hold doses already given: will they be entered into the system, and if so by whom and how? If not, should a pet with no entered dose be treated as never vaccinated, so that its next dose counts as a first dose with a booster?
5. The brief says all times are UTC. Are the clinic's hours (09:00 to 18:00) and its Monday to Friday days also UTC, or are they the clinic's local time, which shifts against UTC with the seasons?
6. Are the owner booking hours (Monday to Friday, 09:00 to 18:00) in UTC or in the clinic's local time? Can owners book on public holidays?
7. What happens to a booked appointment whose start has passed and that nobody has finished or marked missed? Does it stay `booked`, and does it keep blocking the vet's diary, the pet and the owner's count of three?
8. On which days is the clinic closed (public holidays, closures, Christmas)? Can an owner book on those days, and can a vet write an emergency on them?
9. Which owner booking rules apply to the emergency entries a vet writes: the Monday to Friday and 09:00 to 18:00 window, the two-hour notice, the 90-day limit, and the limit of three booked appointments? Or only the overlap and pet rules?
10. Are the 09:00 to 18:00 window and the Monday to Friday rule in UTC or in local clinic time? On which days is the clinic closed, such as public holidays?
11. Does each vet have their own hours, days off or breaks, or is every vet bookable at any time from Monday to Friday, 09:00 to 18:00?
12. Can a vet finish an appointment before its `start`, or only once it has started? Is there a deadline after which a `booked` appointment that nobody has finished must be marked missed or done?
13. Can a vet mark time off (leave, illness, a day away), and what happens to appointments already booked in that time?
14. For an emergency written by a vet, which booking rules still apply: no overlap with that vet's other appointments, the pet not already in another appointment, one booked dose per vaccine, stock, the three-booking limit, the business hours, the two-hour notice and the 90-day limit?
15. When a vet finishes an appointment and a medicine has too little stock, should the finish be refused, or should the stock go below zero?
16. When an owner's debt is checked against 20000, is it the unpaid part of all their open bills (total minus paid)? Is the bill from a visit just finished included? Is exactly 20000 allowed?
17. An emergency is often written after it happened. What status should it get, and should its bill, vaccine dates and stock be recorded for the day it actually happened? May it overlap appointments already in the past?
18. When an owner or vet books a vaccine and its stock is 0, should the booking be refused?
19. Does a vet's own cancellation ever create a bill? When an owner cancels an appointment that a vet made in an emergency less than 24 hours before the start, does the half fee apply?
20. A booked appointment whose start has passed without being finished: is it marked missed automatically (and billed), or does it stay booked, blocking the vet's time, the pet, the vaccine stock and the owner's three-booking limit until someone finishes it?
21. Can a pet be booked for a vaccine before its `due_on`? If not, should the booking be refused, or allowed with a warning?
22. Should the 21% VAT apply to the half-fee cancellation bill and to the missed-visit bill, as well as to a done visit?
23. May a vet finish an appointment before its start time, for example to record a visit still ahead? If so, is "done" allowed before the visit has taken place?
24. Will the doses already written on the paper vaccine cards be entered when the system starts? If so, do they count as a pet's first dose for the 28-day booster rule?
25. Which price counts on a bill: the medicine price and vet fee in force when the appointment is booked, when it is finished, or the latest delivery price? If a new delivery sets a new price, does it also apply to units already in stock?
26. Which price is used on a bill for a medicine or vaccine: the price in force when the appointment is finished, or the price when the stock was delivered? What if a new delivery changes the price while the appointment is still booked?
27. Which price goes on a bill line for a medicine or vaccine: the price when the appointment is booked, or the price when the vet finishes it?
28. If stock is short, should a vaccine booking be refused when no unit is left? Should a finish be refused when its medicines list asks for more units than are in stock, or may stock go negative?
29. When stock runs short, should a booking with a vaccine be refused when no units are left, and should a finish that uses more medicine than is in stock be refused, or allowed to take the stock below zero?
30. When a vet cancels an appointment, is a bill ever created? Or is a bill created only when an owner cancels less than 24 hours before the start?
31. May a dose be given before its `due_on`? If so, does the next `due_on` count from the day it was actually given?
32. If the same medicine is listed twice when a vet finishes an appointment, should the quantities be merged or the finish refused? And if a vaccine is put in that list, should it be refused or ignored?
33. Does the 21% VAT apply to the half fee of a late cancellation and to the full fee of a missed appointment, as it does to a visit?
34. Can any vaccine be given to any species, or are some medicines only for certain species? Which species may a pet have?
35. When the owner cancels less than 24 hours before the start, the half fee is charged. Is the same charge made when the front desk cancels for the owner? When a vet cancels, is anyone charged?
36. For the limit of three booked appointments, do appointments still marked `booked` whose start has already passed count?
37. Does an emergency visit written after the fact cost the same as a normal visit, or is there a surcharge? Is there a limit on how far back a vet may write an appointment?
38. Can the front desk cancel or move an appointment for an owner? If an owner wants another time, is that a cancellation with the fee followed by a new booking?
39. For the limit of 20000 owed, what counts as owing: only the unpaid part of open bills, or also the fees of appointments that have not been finished yet?
40. Can an emergency booking go over an existing booked appointment in the vet's diary, moving or cancelling the other one, or must it always be refused?
41. How are mistakes corrected: if a vet enters the wrong medicine, quantity or result, or a payment is entered wrongly, is there a way to reverse it, or is a wrong bill fixed outside the system?
42. Should a pet be left out of the vaccines-due list if it already has a `booked` appointment for that vaccine?
43. May a vet finish an appointment before its start, and may a vet mark it `missed` before its start?
44. Can a pet change owner (sold, rehomed, owner moved), or be removed when it dies? What happens to its history and to any open bill then?
45. If an owner wants to move an appointment to another time, is that done by cancelling and booking again, with the late-cancellation fee applying? Or should a reschedule be allowed?
46. Can a finished appointment be corrected (wrong medicine, wrong quantity, wrong result)? If so, how is the bill changed when it is already open or already paid?
47. Only owners can register a pet in the brief. Should the front desk also be able to register a new pet for a family who phones in?
48. Who may register a pet: only the owner, or also the front desk and a vet, for an owner who comes in?
49. The 2-hour notice and the 90-day limit: are they measured from the moment of the request? Is the day counted in UTC or in local time? Is a booking at exactly 90 days allowed?
50. Which species can be registered (dog, cat, others)? Do vaccines apply to only some species, so that a dog can never receive a cat vaccine?
51. Is there a list of allowed species, such as dog, cat and rabbit? Is any vaccine limited to certain species?
52. Should a dose be left off the due list when that pet already has a future booked appointment for the same vaccine?
53. For the list of vaccines due, should a dose be left off when the pet already has a booked appointment for that vaccine?
54. If a bill's total is 0, for example for a visit with a fee of 0, is it `paid` at once, or should a fee of 0 be refused?
55. When a vet or an owner leaves the clinic, what happens to their future appointments, their unpaid bills and their api key?
56. When doses are recorded out of order (an earlier day entered later), which dose counts as the first dose of a vaccine and which as the latest? What if two doses of the same vaccine fall on the same day?
57. Should a vet see the vaccines-due list for every pet in the clinic, or only for pets the vet has treated?
58. Can an owner pass a pet to another owner, or can a pet be removed from the system? If so, what happens to its past bills and vaccine records?
59. Can an owner over the 20000 limit still cancel, pay and see their bills? Does the limit count only the unpaid bills of all their pets, or also charges not yet billed?
60. When a vet writes an appointment for an owner after the fact, can the owner cancel it, and does the late-cancellation fee apply to it?
