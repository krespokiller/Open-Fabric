1. POST /buildings/{id}/budgets: Can a budget be entered with a total of zero?
2. Can a payment of zero cents be recorded?
3. Can a repair be asked with an empty text?
4. POST /buildings/{id}/votes: Can a vote be opened with an empty question?
5. Can a repair be done at a cost of 0?
6. Can an owner change a ballot already cast?
7. An owner with several flats in the building: does each flat count a vote, or does the owner count once?
8. POST /buildings: Must the shares of the flats of a building add up to 1000 thousandths (the whole building)?
9. POST /buildings: Can a flat have a share of zero thousandths of its building?
10. POST /people: Can a person be created with an empty name?
11. GET /flats/{id}/account: When the money of a flat covers part of two or more fees that are due, which fee gets it first: the oldest, or another one?
12. POST /repairs/{id}/status: If the office sends a cost with a change other than done, should the cost be stored, ignored, or refused?
13. If an owner votes again with the other choice before the vote closes, may the new choice replace the old one, or must it be refused?
14. Can a building be created with no flats at all?
15. If the tenant is left out of the change, does the flat keep its tenant or become empty?
16. Must a repair have a cost before it is marked done?
17. Can the office mark a repair done without a cost, or with a cost of zero?
18. POST /buildings: for one author it works, for another it is refused (a bad "flats")
19. PUT /flats/{id}: for one author it works, for another it is refused (no such owner)
