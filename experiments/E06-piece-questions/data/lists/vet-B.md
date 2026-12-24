1. POST /medicines: Can the days until the next dose be zero?
2. POST /medicines/{id}/deliveries: Can a fee be zero, for a vet, a medicine, a delivery, a line or a payment?
3. GET /vaccines/due: Does a vet see the vaccines due of all the pets, or only of the pets that the vet has treated?
4. GET /medicines: Lists are sorted by name. Should capitals be ignored, so that "alfa" comes before "Zeta"? And where should letters with accents, such as "Ñ", go? Or should the plain order of characters be used, so that "Zeta" comes before "alfa"?
5. POST /medicines: A medicine is created with the same name as one that already exists. Should the service refuse it, or keep both?
6. POST /appointments/{id}/finish: Can a vet finish an appointment before its start?
7. GET /appointments: When one day has several appointments, should the list show them by start time, earliest first?
8. POST /appointments/{id}/finish: A missed appointment comes with a note or with medicines: is that refused, or are they left out?
9. POST /appointments/{id}/finish: The price of a vaccine changed between the booking and the visit: is the bill at the price of the booking, or of the visit?
10. POST /appointments/{id}/finish: Can a line of medicine have quantity zero: is it refused, or left out?
11. POST /appointments/{id}/cancel: For a bill made from a late cancellation, should visit_minor show the full fee of the vet, or the half that is charged?
12. POST /appointments/{id}/cancel: When a vet cancels an appointment less than 24 hours before its start, should the owner get a bill? The brief bills only the owner who cancels late. If yes, how much: half the vet's fee, the whole fee, or nothing?
13. A visit fee is given for an owner: is it refused, or ignored?
14. How are medicine names sorted when they have capitals or accents: by their letters as in the alphabet, or by their character codes (all capitals first, accents last)?
15. Can a name be empty?
16. How long does one appointment last, from its start to its end? The rules about the closing time and about overlapping appointments depend on it.
17. A vet writes an emergency for an owner who has 3 booked appointments: is that allowed, or refused as for an owner?
18. A vet writes an emergency for an owner who already has 3 booked appointments. Should the limit of 3 also stop the vet, or does it only stop the owner from booking for themselves?
19. How long does one appointment last? The brief gives no length, but three rules depend on it: an owner's appointment must fit between 09:00 and 18:00, a vet's appointments never overlap, and a pet is never in two appointments at once. Is every appointment the same length, and if so, how many minutes?
20. Two doses are given on the same day: which one comes first in the newest-first list of the vaccines of a pet?
