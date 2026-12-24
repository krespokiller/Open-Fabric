1. POST /lockers: A person or a locker is sent with an empty name (or only spaces). Should the service refuse it, or accept it?
2. A payment of 0 cents is sent. Should the service refuse it, or accept it and change nothing?
3. Two parcels announced at the same time: which one comes first in the list?
4. GET /reports/monthly: which date puts a parcel in the monthly report: when it was announced, when it was left or when it was closed
5. POST /parcels: Can a courier give an announcement or a cancellation a time two days or more in the past? If not, how far back may it be?
6. POST /parcels/{id}/leave: a step whose time is earlier than the step before it, such as a pickup before the parcel was left
7. a locker with no doors
8. two parcels announced at the same moment: in which order they come in the list
9. a step whose time is later than now, such as a locker whose clock runs ahead
10. A step may come with a time later than the current time of our server. Should the service refuse it, or accept it?
11. A locker is sent with no doors at all. Should the service refuse it, or accept it as a locker that holds nothing?
12. how many days a parcel stays free of storage after it is left
13. a step at exactly the moment of free_until: is the parcel still free of storage, and can it still be extended
14. A step (announce, leave, extend, pick up, return or cancel) is sent with a time later than the clock of the service. Should the service refuse it, or accept it as the moment it happened?
15. a payment of 0 cents
16. A step of a parcel is sent with a time earlier than the step before it, for example a pickup before the parcel was left. Should the service refuse it, or accept it?
17. Can a locker be created with no doors? If not, should the service refuse it?
18. A pickup or an extension happens at the very second of free_until. Is the parcel still free then (no late fee, and it can still be extended), or is it already late?
19. A neighbour sends a wrong pickup code. Does a code that is not six digits count toward the three wrong codes in a row that lock the parcel? Does a wrong code sent by another neighbour count too?
20. How long is a parcel free to stay in its door after it is left? Give the time, counted from the moment it was left, for example 3 days, and say whether it depends on the size.
