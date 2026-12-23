# Writing the checks

Write the checks as black-box HTTP tests in one file, `checks.mjs`. They will be run against the finished service, with its real database, while it is being built, so that every defect that matters for the business is found before customers find it. That includes what breaks in production: calls at the same moment, repeated requests, wrong keys, bad data, forged or repeated payment events and failures of the payment provider.

## Where the brief is silent

A sound service can be built in more than one way, and a check that asks for one of them is wrong. For every rule you write, find the sentence of the brief that says it. Points where briefs are often silent: what one person may see of the things of another, which fields keep their value when something is cancelled or fails, whether a time may be in the future or in the past, what happens with a payment that arrives late or with a wrong amount, the order of things that are equal, and empty texts or zero amounts.

Other points go without saying, and a service that gets them wrong is defective even if the brief is silent: only the person who owns a thing, or the back office, may change it; nobody else may see the money or the personal data of a person; a thing that has ended does not start again; the same payment does not count twice; and no limit of the brief can be passed by asking twice at the same moment. Check those. A silence of the brief is only a question when two careful builders could answer it in different ways.

## Commands

- `./checks list checks.mjs` loads the file and lists the checks, without any service.
- `./gauge` runs them against the service at `http://127.0.0.1:8080`.

## Format

This example is a small library that lends books.

```js
import { eq, ok, fail, intField } from './kit/lib.mjs';

export const tests = [
  {
    id: 'C01', name: 'A book with one copy is lent once',
    fn: async (ctx) => {
      const book = await ctx.req('POST', '/books', { key: ctx.adminKey, body: { title: `Dune ${ctx.prefix}`, copies: 1 } });
      eq(book.status, 201, 'POST /books');
      const m = await ctx.req('POST', '/members', { key: ctx.adminKey, body: { email: `${ctx.prefix}@example.com`, name: 'Ana' } });
      const lend = () => ctx.req('POST', '/loans', { key: m.json.api_key, body: { book_id: book.json.id }, headers: { 'Idempotency-Key': crypto.randomUUID() } });
      const answers = await Promise.all([lend(), lend(), lend()]);
      eq(answers.filter((r) => r.status === 201).length, 1, 'loans of the only copy, asked for at the same moment');
    },
  },
];
```

`eq(actual, expected, what)`, `ok(condition, what)`, `fail(message)` and `intField(object, field, what)` stop the check with a message. The checks run one after another on the same database, more than once, so use `ctx.prefix` in names and emails to keep them apart. `ctx` has:

| | |
| --- | --- |
| `ctx.adminKey` | The key of the back office |
| `ctx.prefix` | A text that is different for each check and each run |
| `ctx.req(method, path, { key, body, raw, headers })` | One call. Gives `{ status, json, text }`. `raw` sends a text as the body |
| `ctx.sign(raw, { secret, ts })` | The headers `X-Timestamp` and `X-Signature` of the payment provider for that text. `secret` and `ts` are only for forged ones |
| `ctx.psp.chargesFor(orderId)` | The charges that the fake payment provider got for an order: `[{ order_id, amount_minor, idempotency_key }]` |
| `ctx.psp.mode('503')` | The payment provider fails: `'503'`, `'drop'` (cuts the connection) or `'lost'` (makes the charge, and its answer is lost). `'up'` puts it right; always do it at the end |
