# Gaps on norm 1.1

Building and canteen are the sheets of `orders/`, unchanged and on 1.0. Their gaps are those of `../orders/gaps.md` (7 to 13).

## Closed

| Gap of 1.0 | Closed by |
| --- | --- |
| lockers 1: doors as plain words, with repeats and order | list of values, `repeats: keep`, `as_items` |
| lockers 2: doors with number and size in the answer | doors are now items of the locker, `position` |
| lockers 3: the clock of the lock | `lock_clock: call` |
| vet 5: the line of the vaccine | `add_items` |
| garage 6: `estimate` and `work` null as a whole | `$when` |

Workarounds taken out: three constant fields, three follow-ons and a guard in lockers; the always empty list of the pet and the five-part view in vet. In vet the check for vaccines in the list is now a guard over a calculation, because the list of the appointment has to accept the vaccine that the engine adds.

## Open

1. **lockers, a danger that comes with closing 3. Medium for real use, nothing for an exam.** The brief says that all steps count with the `at` that the call sends, and any neighbour may send a pickup. So whoever guesses codes can write an `at` 30 minutes later after each three tries and go on, or one far ahead and leave the parcel locked for its owner. §9.22 warns of it and says that no window helps. The sheet does what the brief says. To protect the doors, `at` should come only from the lockers themselves, or the lock should go by the clock of the server: one word in the sheet.
2. **lockers, light. `month` in the report.** A view still cannot give back a parameter; the helper type `Month` stays (2020-01 to 2049-12, filled by the first `POST /people`). Outside those years: `"month": null`, the rest right.
3. **lockers, no effect outside.** To name a neighbour in an announcement without being able to read their account still needs the helper type `Mailbox`.
4. **lockers, light.** A locker has at most 1000 doors.
5. **vet, light.** The vaccine is always the last of the `lines`; the brief gives no order.
6. **All three.** The office key must have 16 to 200 characters from `!` to `~`.

The readings at the end of `../orders/gaps.md` are still taken, without changes.
