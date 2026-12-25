# Gaps

## Ids sent as text in a body

**The brief says:** "Ids can be numbers or strings."

**Why it is a gap:** the engine types every id as a number. A text id in a JSON body is refused as `bad_input` (400), for example `{"car_id": "1"}` on `POST /jobs`. The engine does not accept a text id where it expects a number, and the order cannot change that.

**What the service does instead:**
- Ids in the JSON body must be numbers: `{"car_id": 1}`.
- Ids in the URL (`/jobs/12`, `/parts/3/deliveries`) accept digits as text, so `"12"` and `12` both work there.
- Every id in an answer is a number.

If the app must send text ids in bodies, the app has to send the number that it got back.

---

## Readings of the brief

These are not gaps. The engine does what the brief says, and the order makes these choices. Please check them.

1. **`Idempotency-Key` is optional** on `POST /jobs`. A booking with the key gets the first job back when repeated. A booking without it is not refused, so back-office bookings still work. Say so if it must be required for customers.
2. **Free return:** a finished car is free up to and including `finished_on` + 3 days. Each day after that adds 1000 to `charged_minor`, including the day of the hand-back.
3. **Cancellation charge:** a customer who cancels a `booked` job on or after its `day` is charged 2000. Before the day it is free. The back office cancels for free.
4. **Customer discount:** a customer with 3 or more `handed_back` jobs when the estimate is sent gets 10% off labour in that estimate and in its finished work. The discount is kept on the job at estimate time.
5. **Labour rounding:** minutes are rounded up to the next quarter hour, then charged at `hourly_minor` per hour. Tax is 21% on labour and parts together, and the total is rounded once, half up.
6. **Daily capacity:** the 6 cars per day count every job of that day that is not `cancelled`, including rejected and handed-back ones.
7. **Same decision again:** after the estimate has expired, sending the same decision again still returns the job unchanged. Only a different decision, or a first answer, is refused after `valid_until`.
8. **Closed days:** Sundays are closed for the back office too. The back office can book a past `day`. Customers book from tomorrow, up to 60 days ahead.
9. **Plates:** trimmed, capital letters, spaces removed, and unique across all customers.
10. **Hand-back:** `paid_minor` must equal `charged_minor` after the free-return fee has been added.
