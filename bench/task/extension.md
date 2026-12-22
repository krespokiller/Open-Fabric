# Extension: cancellations, refunds and purchase limits

Everything in the checkout task above still holds. This project also needs the rules below. Where a rule below changes the behaviour of an endpoint of the task, the rule below wins.

## Order statuses

An order has one of these statuses: `pending`, `paid`, `failed`, `cancelled`, `refunded`.

## `POST /orders/{id}/cancel` (the customer who owns it, or admin)

No request body.

- If the order does not exist or belongs to another customer, return `404`.
- If the order is `pending`: mark it `cancelled`, give the reserved stock back, and return `200` with the order in the same shape as `GET /orders/{id}`.
- If the order is already `cancelled`: change nothing and return `200` with the order in the same shape.
- In any other status: return `409` `ORDER_NOT_CANCELLABLE` and change nothing.

Two cancellations of the same order at the same time give the stock back only once. A payment event that arrives for a `cancelled` order follows step 4 of the webhook processing: `200`, nothing changes.

## Refund events

`POST /webhooks/payments` also accepts `type` `charge.refunded`, with the same headers, the same signature rule and the same body fields. `amount_minor` is the amount refunded by this event. An order can be refunded in several parts, one event each.

Steps 1 to 3 of the webhook processing apply unchanged: signature, repeated event `id`, unknown order. Then, for `charge.refunded`:

1. If the order is not `paid`, return `200` and change nothing.
2. If `amount_minor` is not an integer of at least 1, or the sum of all the refunds of the order including this one would be greater than its `total_minor`, return `422` `INVALID_REFUND` and change nothing.
3. Otherwise record the refund in the ledger, as one balanced transaction: debit `refunds` with `amount_minor`, credit `psp_receivable` with `amount_minor`. Return `200`.
4. When the sum of the refunds of the order reaches its `total_minor`, the order becomes `refunded`. Until then it stays `paid`.

Refunds never change stock.

A webhook that is answered with `404` or `422` was not processed: a later event with the same `id` is handled as a new one.

`GET /orders/{id}` and the cancel endpoint return one more field for every order, `refunded_minor`: the sum of its refunds, `0` when there are none. `GET /ledger/summary` returns one more field, `refunds_minor`: the sum of all debits to `refunds`. `debits_minor` and `credits_minor` still count every entry.

**New customers.** For the new-customer discount, an order that was paid counts as paid for ever: a customer whose only paid order was later refunded, in part or in full, is not new.

## Purchase limits

`POST /products` accepts an optional field `max_per_customer`: an integer of at least 1, or `null`. Without it, or with `null`, the product has no limit. Any other value returns `422` `INVALID_PRODUCT` and creates nothing. When the product has a limit, `POST /products` and `GET /products/{sku}` return it as `max_per_customer`; when it has none, they return `max_per_customer: null`.

At checkout, for each line whose product has a limit: add the units of that product in all the earlier orders of the same customer whose status is `pending`, `paid` or `refunded`, and the `qty` of the line. If the sum is greater than the limit, the response is `409` `LIMIT_EXCEEDED` and nothing changes. Orders that are `failed` or `cancelled` do not count.

- The limit holds when the same customer sends many checkouts at the same time.
- An invalid cart is still `422` `INVALID_CART`. When a checkout breaks both a limit and the stock, the response is `409` `LIMIT_EXCEEDED`.
- A repeated request with an `Idempotency-Key` that already succeeded returns the stored response, whatever the limit says now.
