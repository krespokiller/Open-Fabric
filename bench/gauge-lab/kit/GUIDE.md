# Writing a contract

A contract holds the business rules of a service once, in the simplest form: a small program in memory, with plain data, one call at a time. No database, no HTTP, nothing about calls at the same time, repeated requests, keys or bad data. The machine takes the contract and makes the hard checks alone: it sends series of calls to the real service, calls at the same moment, repeated calls, wrong keys, bad values, forged or repeated payment events and failures of the payment provider, and compares what the service does with what the rules say.

So the only thing that matters is that **every rule of the brief is in the contract, exactly**. Read the brief twice. Do not copy how the service works; write what is true for the business.

## Where the brief is silent

A sound service can be built in more than one way, and a check that asks for one of them is wrong. For every rule you write, find the sentence of the brief that says it. Points where briefs are often silent: what one person may see of the things of another, which fields keep their value when something is cancelled or fails, whether a time may be in the future or in the past, what happens with a payment that arrives late or with a wrong amount, the order of things that are equal, and empty texts or zero amounts.

Other points go without saying, and a service that gets them wrong is defective even if the brief is silent: only the person who owns a thing, or the back office, may change it; nobody else may see the money or the personal data of a person; a thing that has ended does not start again; the same payment does not count twice; no limit of the brief can be passed by asking twice at the same moment; a payment that succeeded is not undone by a later event about the same charge; and asking again for what has already happened, such as cancelling twice, changes nothing: `x.ignore('...')`, not `x.refuse`. A silence of the brief is only a question when two careful builders could answer it in different ways.

Read who may make a call as it is written. If the brief names a role, everybody with that role may, for every thing: do not add a refusal. If it names one person, such as "the customer who made it", only that person may.

In a contract, the open cases are `x.unsure('question')`, or `any` in the field.

## Commands

- `./contract check contract.mjs` reads the contract, tries it thousands of times without any service and says what is wrong, what was never reached and what the contract takes for granted. Go through its notes and correct what they show, two or three times.
- `./gauge` runs the checks against the service at `http://127.0.0.1:8080`.

## Format

This example is a small library that lends books.

```js
import { any, int, text, email, time, day, oneOf, ref, isoDay } from './kit/model.mjs';

const DAY = 86400_000;
const books = ref((s) => s.books.map((b) => b.id));           // the ids that exist now: the machine picks from them
const fine = (daysLate) => Math.min(500, daysLate * 20);      // helpers are normal functions

export default {
  // The empty state: only objects, lists, texts, numbers, booleans and null.
  state: () => ({ books: [], loans: [] }),

  // Optional: examples that the brief gives, as [what the rules give, what the brief says].
  examples: () => [[fine(3), 60]],

  calls: {
    addMember: {
      who: 'admin',                        // the role that may call it, or a list of roles
      call: 'POST /members', status: 201,  // status is 200 when it is left out
      login: 'member',                     // this call creates a person with that role; the answer must have id and api_key. When the role comes in the call: login: (answer) => answer.role
      body: { email: email(), name: text() },
      run: (s, a, x) => ({ id: x.fresh('member'), email: a.email, name: a.name, api_key: x.fresh('key') }),
    },
    addBook: {
      who: 'admin', call: 'POST /books', status: 201,
      body: { title: text(), copies: int(1, 50) },
      run: (s, a, x) => { const b = { id: x.fresh('book'), title: a.title, copies: a.copies }; s.books.push(b); return b; },
    },
    lend: {
      who: 'member', call: 'POST /loans', status: 201,
      idempotent: true,                    // callers send an Idempotency-Key header with it
      body: { book_id: books, until: day((s, now) => [now, now + DAY, now + 30 * DAY, now + 31 * DAY]) },
      run: (s, a, x) => {
        const b = s.books.find((y) => y.id === a.book_id) || x.refuse('no such book');
        if (a.until > isoDay(x.now + 30 * DAY)) x.refuse('at most 30 days');
        if (s.loans.filter((l) => l.member === x.me.id && l.open).length >= 3) x.refuse('at most 3 loans');
        if (s.loans.filter((l) => l.book_id === b.id && l.open).length >= b.copies) x.refuse('no copies left');
        const l = { id: x.fresh('loan'), book_id: b.id, until: a.until, open: true, member: x.me.id };
        s.loans.push(l);
        return { id: l.id, book_id: l.book_id, until: l.until, open: l.open };
      },
    },
    book: {
      who: ['admin', 'member'], call: 'GET /books/{id}', path: { id: books },
      run: (s, a, x) => { const b = s.books.find((y) => y.id === a.id) || x.refuse('no such book'); return { ...b, free: b.copies - s.loans.filter((l) => l.book_id === b.id && l.open).length }; },
    },
    report: {
      who: 'admin', call: 'GET /report',
      run: (s) => ({ open_loans: s.loans.filter((l) => l.open).length }),
    },
  },
};
```

**Every endpoint of the brief is one entry of `calls`**, also the ones that read. The reads are how the machine sees the state, so they matter most.

### `run(s, a, x)`

It changes `s` and returns the answer, with the fields that the brief promises. `a` has the fields of the path, the query and the body together. `x` has:

| | |
| --- | --- |
| `x.me` | Who calls: `{ role, id }`. For the back office, `{ role: 'admin', id: null }` |
| `x.now` | The time now, in milliseconds |
| `x.fresh('loan')` | A value that the service chooses: an id, a key, a code. Never invent it |
| `x.refuse('why')` | The service must refuse this call with a 4xx. Give each rule its own words |
| `x.unsure('question')` | The brief does not say what happens. The machine never sends this case. Use it rather than guess |
| `x.charge(id, amount)` | The service must ask the payment provider for a charge with this `order_id` and `amount_minor` |
| `any` (imported) | Store it in a field whose value the brief does not say |

A rule about whose thing it is belongs in `run`: `if (l.member !== x.me.id) x.refuse('the loan of another')`. A missing or wrong key, a wrong role, a missing field or a wrong type are checked by the machine: do not write them.

### Fields

| | |
| --- | --- |
| `int(min, max)` | A whole number. Without `max` there is no limit. `int(1, null, { try: [9, 10, 11] })` gives values worth trying, and `try` can be a function `(s, now) => [...]`. Put there the values around each limit of the brief. `skip: [0]` is for a value that the brief does not clear up |
| `dec(min, max, decimals)` | A number with decimals, two when it is left out: `dec(0.01, null, 2, { try: [7.5] })` |
| `rows({ product_id: ref(...), units: int(1) }, min, max)` | A list of rows, such as the lines of an order. Say what each field of a row is, and how many rows there can be. The machine makes the lists, good and bad: in `run`, `a.lines` is already a list of good rows |
| `many(ref(...), min, max)` | A list of plain values, such as `["Extra cheese", "No onion"]`: say what each one is. Without limits, from 0 to 10 |
| `opt(text())` | A field that the caller may leave out. `run` gets `null` when it is left out. It goes around any other field, also inside `rows`. A field without `opt` must be there: the machine checks that the service refuses a call without it |
| `text()`, `email()` | The machine makes new ones |
| `oneOf('a', 'b')` | One of these |
| `ref((s) => [...])` | The ids, or codes, that exist now. The function of any field also gets the fields before it: `options: many(ref((s, now, a) => s.dishes.find((d) => d.id === a.dish_id)?.options.map((o) => o.name) ?? []))` |
| `time((s, now) => [...])` | Times, in milliseconds; the service gets `2031-05-10T18:00:00Z`, and so does `run`. Give good ones, bad ones and the ones around each limit. Few and close to each other, so that calls meet |
| `day((s, now) => [...])` | The same for days, `2031-05-10`. For the date of a report, give the days of the things that exist |

### Payments

When the brief has a payment provider that calls a webhook, add this next to `calls`. The machine signs the calls, repeats them and forges them. Do not write the webhook as a call.

```js
  provider: {
    webhook: '/webhooks/payments',
    event: (s, a, x) => {   // a = { type: 'charge.succeeded' or 'charge.failed', order_id, amount_minor }
      const o = s.orders.find((y) => y.id === a.order_id);
      if (a.amount_minor !== o.total_minor) x.unsure('a wrong amount');
      if (o.status !== 'pending') x.ignore('already settled');   // accepted or refused, but nothing changes
      o.status = a.type === 'charge.succeeded' ? 'paid' : 'failed';
    },
  },
```
