1. POST /repairs/{id}/status: a cost given for a repair that is not done
2. POST /buildings: Must the shares of the flats of a building add up to 1000, the whole building? If not, what does a share mean?
3. POST /buildings: May a flat have a share of 0? It would pay no fees.
4. GET /repairs: Two repairs asked at the same moment: which one comes first in the list?
5. POST /buildings/{id}/budgets: May a budget be 0? Then every fee of the year is 0.
6. GET /votes/{id}: In yes and no, does each owner count once, or does each flat count with its share in thousandths?
7. POST /buildings/{id}/votes: Can a building have two votes open at the same time?
8. POST /repairs: Can a repair be asked with an empty description?
9. POST /votes/{id}/ballots: May an owner change the vote already cast?
10. GET /flats/{id}/account: When money does not cover all the fees that are due, which fee does it pay first: the oldest one, or the newest?
11. POST /buildings/{id}/votes: a vote with an empty question
12. May a payment be 0 cents?
13. How is a vote counted: one vote for each owner, or by the share of the flats that the owner has in the building?
14. May the person who cancels a repair add a note?
15. Can the office record a payment of 0 cents?
16. does each owner vote count once, or by the shares of the flats the owner has in the building
17. the shares of the flats of a building do not add up to 1000 thousandths
18. If the person who asked for a repair cancels it with a note, should the repair show that note?
19. a budget with a total of zero
20. When the office changes a repair without a note, should the repair show null, or keep the note of the change before?
