# vet on 1.1: walk of what changed

The rest of `../orders/vet.walk.md` holds as it is. Vet fee 4000, medicine X 1250, vaccine V 900.

| Rule or format | In the sheet | Call at the edge | Answer by the norm |
| --- | --- | --- | --- |
| lines of a bill | follow-on of `finish`: `add_items` puts the vaccine at the end of `Appointment.medicines`; the bill shows that list | done, vaccine V, 2 of X | lines `[{X, 2, 1250}, {V, 1, 900}]`; net 7400, vat 1554, total 8954 |
| the same | `when` done and with vaccine | done with V and no medicines; done without vaccine; missed with V; late cancel with V | `[{V, 1, 900}]`; the medicines only; `[]`; `[]` |
| net | calc `bill_net` reads `new`, the list as sent, and adds the vaccine once | first row | not counted twice: `new` is fixed at the end of step 12 |
| r17 | claim of `vaccine_id` in booked, done; in the list its item counts 0 | V has 5: book; done; for another: missed | 4; 4; back to where it was |
| r18 | claims of one STORE together | done with 9 of Y when there are 8, V in the appointment | 409 `not_enough_stock`; Y 8, V as before, still booked, no bill, no dose |
| r26 | `copy` when the item is made | V 900 when booked, 950 at the finish, 990 later | 950 in line and net, for ever |
| medicines never has vaccines | guard on calc `vaccines_listed` | `[{V, 1}]`; `[{X, 1}, {V, 1}]`; also when V is the one of the appointment | 400 `vaccine_in_medicines`. Now after the checks of state and time: on a done appointment it is 409 |
| never the same twice | `unique_by` | `[{X, 1}, {X, 2}]` | 400. The vaccine added later cannot repeat one, because the list has none |
| pet, `vaccines` | `$records` over Dose by `pet_id` | POST /pets; GET after two doses, by the owner, a vet who gave neither, the desk | `[]`; newest first, all of them, for the three |
| pet of another | reach of the Pet | GET by O2 | 404 |
| GET /bills by the owner | list through `appointment_id` | O1 | the lines, vaccine included |
