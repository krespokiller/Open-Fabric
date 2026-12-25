# garage on 1.1: walk of what changed

No rule changes: the rest of `../orders/garage.walk.md` holds as it is. What changes is the form of the job in its eight places (six actions, two views).

| Moment | In the sheet | `estimate` | `work` |
| --- | --- | --- | --- |
| booked; cancelled while booked | `$when` `row.estimate_minutes is not null`; `$when` `row.work_minutes is not null` | null | null |
| estimated with 90 min and no parts | first true | `{"labour_minutes": 90, "parts": [], "price_minor": 7260, "valid_until": …}` | null |
| approved, rejected, cancelled later | the fields stay | the object | null |
| new estimate while approved | fields replaced | the new object | null |
| finished, handed_back | both true | the object | `{"labour_minutes", "parts", "price_minor"}` |

- The minutes are required in both calls and at least 30, so they are null only before the call. `mechanic_id`, `finished_on`, `handed_back_on` are null by themselves.
- A booking repeated with its key after the estimate was sent gives the first answer: `estimate` null (§9.5: whether a `$when` was true stays).
- A mechanic who sees a booked job of anybody gets null in both, as the customer does.
