# The socket for payment providers

Every application that charges ends up tied to one provider, and the next one sends the same thing with other names. Here the application speaks one language of its own, and each provider is **a translation that is filled in, and not code**: where its amount is, what its word for "paid" is, how it signs.

`provider.ts` has no dependencies. `known.ts` has three translations already filled in from what the providers publish: Firux and Mono (Bre-B) and Wompi (cards, PSE, Nequi). It speaks of money that comes in; money that goes out is not covered.

## What the application understands

`{ id, state, inUnits, inCents, currency, reference, at }`. The state is `waiting`, `received`, `refused` or `returned`. The money comes in the two ways, as text: 70,000 pesos are `inUnits: '70000'` and `inCents: '7000000'`. **Look at which one your tables keep.** The first application that used this kept pesos and read the cents, and each payment counted a hundred times.

## A translation

```ts
{
  name: 'some-bank', secret: 'SOME_BANK_SECRET',             // the NAME of the variable of the environment
  signature: { kind: 'hmac', header: 'x-signature' },        // or 'secret' in a header, or 'fields' of the body
  where: { id: 'data.id', state: 'data.status', amount: 'data.value', reference: 'data.memo' },
  only: { type: ['payment.updated'], live: ['true'] },       // the notices that are payments, and real ones
  words: { APPROVED: 'received', DECLINED: 'refused', REVERSED: 'returned' },
  amountIn: 'whole', currency: 'COP',
}
```

It lives in `provider_translations`, each business with its own, and is edited on a screen: they paste an example of what the provider sends, `translate` says at once what it understands or what is missing, and `check` has to be empty before it is turned on. A word that is not in the list is never guessed.

## Each business has its own

Everything that is kept has an `owner`, the number of the business. `save`, `turn`, `find` and `list` ask for it, and it comes from the session of whoever is in, never from what they send. If the installation is of only one, it is `''`. An application that kept them by their name alone let the owner of one business change where the clients of another pay.

`save` takes the keys too (`signing`, with which their notices are signed, and `api`, with which charges are asked for), so that the owner writes them on the screen and nobody has to touch the server. They are kept closed with `PROVIDER_KEYS_SECRET`, which is of the environment and has 24 letters or more; `list` says whether they are there and never gives them. A key is changed by writing another, and `turn` turns a provider off. Only an installation of one business can have its keys in the environment.

## In the route

The address says whose it is: `/api/notices/BUSINESS/PROVIDER`. That is what is given to the provider.

```ts
const p = await find(query, business, name), raw = await req.text();
if (!p?.active || !signed(p, raw, req.headers, p.env)) return problem(401, 'not_theirs');
const { outcome } = await receive(pool, p, raw, async (query, notice, owner) => {
  // The reference is looked for only among those of `owner`.
  // What it means here, with this same query. The three states do something:
  // received: the debt goes down. returned: it comes back, and who confirmed it finds out. refused: whoever said that they paid is told.
});
return Response.json({ outcome });
```

A charge is asked for with `charge(p, { ... }, p.env)`.

- The same notice twice, or forty at once, is applied once. If `apply` fails, nothing is kept and they send it again.
- A trial notice, or one that is not a payment, is `other`: answer 200 and nothing happens.
- What cannot be read is kept whole. When the translation is put right, `again` reads it.
- The same notice with another amount is a `clash`: a person looks at it, and nothing is applied.
- **Money that has no place is not refused.** If the reference is of nobody, or it is more than what is owed, `apply` gives back why in one sentence (`return 'no loan has this reference'`): what it did is undone, the notice is kept as `unread` with that reason, and it is answered 200. Somebody has to see those on a screen, with the amount, and say whose they are. An application that threw an error instead answered 500, and nobody found out that there was money.
- `apply` still has to look at whether the reference exists and the amount is what was owed. That is of the business. Not every provider signs the reference (Wompi does not): there, ask them for the payment by its number before giving it to somebody.

**Without a provider the application works too**: whoever charges shows where to pay, the payer says that they paid, and a person confirms it. The day that a provider is connected, the notice does what that person did.

## What it has been tried against

`bench/test/line-provider.test.mjs`: two invented providers that say the same in different ways, the notices that Firux and Mono publish with the signature that they publish for them, the notice of Wompi signed by its written recipe (the result printed on their page does not come out of their own example), signatures, money without decimals of the machine, and with a real database forty equal notices at once. **No real provider has been connected yet**: that needs an account with one of them.
