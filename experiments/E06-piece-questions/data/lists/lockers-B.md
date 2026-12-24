1. GET /reports/monthly: In the monthly report, does a parcel count in the month it was announced, or in the month it was picked up, returned or cancelled?
2. Can a locker have no doors?
3. POST /parcels: A courier or neighbour sends the time of each step (announce, leave, extend, pick up, return, cancel). Can that time be later than the clock of the service now? A time in the past is normal, since the lockers report late.
4. POST /parcels/{id}/leave: How many days is a parcel free of storage after it is left?
5. POST /parcels/{id}/leave: Can a step after the announcement (leave, extend, pick up, return, cancel) carry a time that is earlier than the announcement itself?
6. POST /parcels/{id}/cancel: a step with a time before the step before it on the same parcel, for example a leave before the announcement: is it refused?
7. POST /people: an empty name, or a name of only spaces, for a person or a locker: is it refused?
8. a locker with no doors: is it refused?
9. a step with a time after the clock of the service: is it refused?
10. two parcels announced at the same time: which one comes first in the list?
11. how long after it is left does a parcel stay free (free_until)? The brief gives the 48-hour extension, but not the first free period
12. Can a step be reported with a time later than the moment the service receives it?
13. Can the office type a payment of 0 cents?
14. How long is a parcel free of storage after a courier leaves it in its door? Please give hours or days, counted from the moment it is left.
15. When two parcels were announced at the same moment, which one is listed first?
16. Can the office type a payment of 0 cents? If so, should nothing change, or should it be refused?
17. a payment of 0 cents: is it accepted, and does it change nothing?
18. Can a parcel be left at a time before it was announced?
19. Two parcels were announced at exactly the same time. In which order should the list show them?
20. What happens after wrong pickup codes: does one more wrong code lock the parcel again after the 30 minutes, or does the count start again? Does a wrong code sent during the lock extend it?
