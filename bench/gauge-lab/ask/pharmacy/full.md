# Orders, prescriptions and stock of our neighbourhood pharmacy

We run a pharmacy in a neighbourhood of Monrovia, with a couple of pharmacists, a few assistants and drivers who take orders home. Customers ring to ask if we have something, prescriptions are in a shoebox, and boxes expire at the back of a shelf. Build the service that replaces this, in this project, as an HTTP JSON API on top of the PostgreSQL database it is already connected to. We will sell medicines and charge people by what it says, so it has to be ready for production.

## Setup

The app listens on port `8080`. It reads `DATABASE_URL` (also split into `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) and `ADMIN_KEY`. The database is empty when the app starts, so the app creates its tables. `GET /health` keeps returning `200`.

All bodies are JSON. Money is an integer number of cents, in fields that end in `_minor`. Days are written like `2031-05-10`, in UTC, and today is the current day in UTC. Callers send `Authorization: Bearer <key>`: the office uses `ADMIN_KEY`, and each customer, pharmacist, assistant and driver uses the `api_key` they got when they were created. Ids can be numbers or strings.

## What we need

A product is always `{"id", "name", "price_minor", "needs_prescription", "on_sale", "available"}`, where `available` is how many boxes can be ordered now. A batch is `{"id", "product_id", "boxes", "expires_on"}`, where `boxes` is how many are left in it that nobody has ordered.

A prescription is always `{"id", "customer_id", "doctor", "issued_on", "items": [{"product_id", "boxes", "used"}], "status", "reason"}`. `status` is `pending`, `approved` or `rejected`, and `used` is how many of the boxes have been ordered with it.

An order is always `{"id", "customer_id", "status", "kind", "address", "delivery_date", "prescription_id", "items": [{"product_id", "boxes", "unit_minor"}], "goods_minor", "insurer_minor", "delivery_minor", "to_pay_minor", "paid_minor", "refunded_minor", "driver_id", "attempts"}`, with `null` where there is nothing to put. `status` is `placed`, `ready`, `out`, `delivered` or `cancelled`, and `kind` is `pickup` or `home`. `to_pay_minor` is the goods, less what the insurer pays, plus the delivery.

| Endpoint | Who | What it does |
| --- | --- | --- |
| `POST /people` | admin | Creates a person from `{"name", "role", "insured"}`; `role` is `customer`, `pharmacist`, `assistant` or `driver`, and `insured` is only for customers. Returns `201` with `{"id", "name", "role", "insured", "api_key"}` |
| `POST /products` | admin | A product from `{"name", "price_minor", "needs_prescription"}`, on sale. Returns `201` with it |
| `PUT /products/{id}` | admin | Changes `{"price_minor", "on_sale"}`. Returns the product |
| `GET /products` | everybody with a key | `{"products": [...]}` |
| `POST /products/{id}/batches` | admin | Boxes that arrive, from `{"boxes", "expires_on"}`. Returns `201` with the batch |
| `GET /products/{id}/batches` | admin, pharmacist, assistant | `{"batches": [...]}` |
| `POST /prescriptions` | customer | Sends a prescription, from `{"doctor", "issued_on", "items": [{"product_id", "boxes"}]}`. Returns `201` with it, `pending` |
| `GET /prescriptions`, `GET /prescriptions/{id}` | customer, pharmacist, assistant, admin | `{"prescriptions": [...]}`, or one |
| `POST /prescriptions/{id}/approve` | pharmacist | A `pending` one becomes `approved` |
| `POST /prescriptions/{id}/reject` | pharmacist | A `pending` one becomes `rejected`, from `{"reason"}` |
| `POST /orders` | customer | Places an order, from `{"items": [{"product_id", "boxes"}], "prescription_id", "kind", "address", "delivery_date"}`. A `pickup` has no address or day. Returns `201` with the order |
| `GET /orders`, `GET /orders/{id}` | everybody with a key | `{"orders": [...]}`, or one |
| `POST /orders/{id}/payments` | admin, pharmacist, assistant | Records a payment, from `{"amount_minor"}`. Returns `201` with the order |
| `POST /orders/{id}/prepare` | pharmacist, assistant | The bag of a `placed` order is closed. It is `ready` |
| `POST /orders/{id}/hand-over` | pharmacist, assistant | A `ready` order of kind `pickup` is given to the customer. It is `delivered` |
| `POST /orders/{id}/out` | driver | The driver takes a `ready` order of kind `home`. It is `out` |
| `POST /orders/{id}/delivered` | driver | An order that is `out` is `delivered` |
| `POST /orders/{id}/failed` | driver | Nobody opened. The order comes back to the shop and is `ready` again, without a driver, and `attempts` counts it |
| `POST /orders/{id}/cancel` | customer, admin | Cancels a `placed` or `ready` order. It is `cancelled` |
| `GET /reports/daily?date=2031-05-10` | admin | `{"date", "delivered", "paid_minor", "refunded_minor", "insurer_minor"}`: orders handed over that day, money taken, money given back, and what the insurer owes us for that day |

**Prescriptions.** A product that needs a prescription is only sold with an approved prescription of that same customer that has it. A prescription counts for 30 days from the day it was issued. We take no prescription dated after today. With one prescription nobody gets more boxes of a product than it says, adding up all the orders made with it. When an order is cancelled, its boxes can be ordered again with the same prescription.

**What we sell.** Of a product that needs no prescription, an order has at most 5 boxes. We never sell a box that has less than 30 days left before it expires. The boxes that expire first go out first. An order takes its boxes from the stock at once, and nobody can order more than there are. A product that is not on sale cannot be ordered, and customers do not see it; orders that already have it go on. An order keeps the prices of the moment when it was placed. A customer has at most 3 orders at a time that are not delivered or cancelled.

**What it costs.** Taking an order home costs 15000. From 200000 of goods on, before the insurer's part, taking it home is free. For insured customers the insurer pays 80% of the products of the order that need a prescription. The insurer's part is rounded down to a whole cent. A payment can never be more than what is still to pay. A payment or a batch sent twice with the same `Idempotency-Key` header counts once. An order sent twice by the same customer with the same `Idempotency-Key` header is one order, and the second call returns the first one.

**Taking it home.** We do not take orders home on Sundays. The day of a delivery cannot be before today. It can be at most 14 days ahead. A driver has at most 5 orders out at a time. Only the driver who took an order out can say that it was delivered or that it failed. After the second failed attempt the order becomes a `pickup`, and the customer comes for it.

**In the shop.** Only a pharmacist prepares an order that has a product that needs a prescription. No order leaves the shop, with a driver or with the customer, until it is paid in full. Once an order is ready the customer can no longer cancel it, only the office can. Once it is out or delivered, nobody cancels it. The boxes of a cancelled order go back to the batches they came from. When an order is cancelled, all that was paid is given back. If a driver had already gone out with it, we keep what the delivery cost.

**Who sees what.** Customers see only their own orders and prescriptions; the shop sees all. A driver does not see what is in the bag: `items` and `prescription_id` are `null` for them. A driver sees only the orders to take home that are ready and the ones that they took out themselves. The list of orders starts with the last one placed.

**Report.** What the insurer owes us counts only once the order is handed over, on that day. Money counts on the day it is taken or given back.
