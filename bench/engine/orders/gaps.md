# Gaps: what the brief asks and the norm cannot do

Weight: **heavy** = many calls of the business are touched; **medium** = one rule or one format; **light** = a corner.

## lockers

1. **heavy. The body `doors: ["small", "small", "large"]`.** The norm has no list of plain words: a `list` takes only objects (§9.1), and `choices` is a set. The sheet takes `doors` as `choices`. What the engine does: one door of each **different** size, numbered small, medium, large; repeated words are lost and so is the order. `["small","small","large"]` gives 2 doors, small 1 and large 2. Every scenario that needs two doors of one size in one locker (the lowest number first, a neighbour with 5 parcels, the tenth parcel of the month without closing others, a courier near the limit) needs several lockers. It never invents a door that does not exist.
2. **medium. The answer `doors: [{"number", "size"}]`.** The doors are records made by follow-ons, and a shape can only show a list field of the record, never a list made from other records. The answer has `"doors": ["small", "large"]`. The numbers are right in `door_number` of the parcels.
3. **medium. The clock of the lock after wrong codes.** §9.4 and §9.22 count the lock with the clock of the server, the brief with the `at` of the third try. When both go together (normal use) it is right. When `at` jumps ahead of the real clock, the right code is still `code_locked` until 30 real minutes have passed; when steps are reported late, the lock can end later than it should.
4. **light. `month` in the report.** A view cannot give back a parameter. See "The helper Month".

## vet

5. **medium. The line of the vaccine in `lines`.** A list can only come from a list that a caller sent; no expression adds an item. `lines` has the medicines of the visit with quantity and price, and lacks the one of the vaccine. `net_minor`, `vat_minor` and `total_minor` do include it, so `visit_minor` + lines is less than `net_minor` for such a bill.

## garage

6. **medium. `estimate` and `work` before they exist.** A shape cannot be `null` as a whole. The engine gives `{"labour_minutes": null, "parts": [], "price_minor": null, "valid_until": null}` and `{"labour_minutes": null, "parts": [], "price_minor": null}`. If the brief is read as "each unknown field is null", only `parts` (`[]` in place of `null`) is different.

## canteen

7. **light. `day` in the kitchen list.** Same cause as 4. For a day for which nobody ever wrote a menu the answer is `{"day": null, "meals": []}`.
8. **light. `month` in the statement.** See "The helper Month".
9. **light. Order of `allergens`.** `choices` come back in the order of the options (gluten, milk, eggs, fish, nuts, peanuts, soy), not in the order in which they were sent.
10. No list with own type can be replaced (§9.1), so each `PUT` of a menu makes a new Menu record and a record MenuDay points to the present one. Seen from outside it is the same; only the ids of the dishes of a draft change with each `PUT`.

## building

11. **light. Buildings with more than 83 flats.** A series makes at most 1000 records in one call (12 x 84 = 1008): the budget of such a building is refused with 409 `too_many`.
12. **light. `created_at` has milliseconds**, like `2031-05-10T18:20:00.123Z`; the brief writes seconds. There is no function that cuts a time to seconds.

## The helper Month (canteen and lockers)

To give back the `month` that was asked for, both sheets have a type `Month` that the brief does not name. The first `POST /accounts` or `POST /people` fills it with the 360 months from 2020-01 to 2049-12, by a series, in the same call (that call is slower than the others). The view takes `month` from there. A month outside those years gives `"month": null`, with the rest of the answer right.

## All five

13. The office key must have 16 to 200 characters from `!` to `~`; with a shorter `ADMIN_KEY` the engine does not start.

## Readings of the brief, where it leaves a choice

- Codes: the brief names no error code, and of the statuses only `200`, `201` and, in one business, `404`. Bad data is 400, wrong role 403, out of reach 404, against a rule 409. Codes are words of the sheet.
- canteen: a family without `discount_percent` gets 0, with `null` 400. canteen and vet: one key covers all the calls that take a key (`scope: all`), so the same key in another endpoint counts as different data and is refused.
- garage, lockers: the same key with other data gives the first answer, because the brief says that a repeated key gets the first one, without exception.
- garage: the same decision again gives the job as it is also when the job has moved on (finished, cancelled), until a new estimate asks again.
- building: `PUT /flats` with only one of the two fields leaves the other as it is. A repeated `note` that is empty keeps the last one.
- vet: "first dose" is the first by day; the limit of 14 days holds for emergencies too. `missed` with a list of medicines is refused.
- Texts lose the spaces at both ends, and names cannot be empty.
