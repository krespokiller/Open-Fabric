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

It lives in `provider_translations` and is edited on a screen: they paste an example of what the provider sends, `translate` says at once what it understands or what is missing, and `check` has to be empty before it is turned on. A word that is not in the list is never guessed.

## In the route

```ts
const raw = await req.text();
if (!signed(p, raw, req.headers)) return problem(401, 'not_theirs');
const { outcome } = await receive(pool, p, raw, async (query, notice) => {
  // What it means here, with this same query. The three states do something:
  // received: the debt goes down. returned: it comes back, and who confirmed it finds out. refused: whoever said that they paid is told.
});
return Response.json({ outcome });
```

- The same notice twice, or forty at once, is applied once. If `apply` fails, nothing is kept and they send it again.
- A trial notice, or one that is not a payment, is `other`: answer 200 and nothing happens.
- What cannot be read is kept whole. When the translation is put right, `again` reads it.
- The same notice with another amount is a `clash`: a person looks at it, and nothing is applied.
- **Money that has no place is not refused.** If the reference is of nobody, or it is more than what is owed, `apply` gives back why in one sentence (`return 'no loan has this reference'`): what it did is undone, the notice is kept as `unread` with that reason, and it is answered 200. Somebody has to see those on a screen, with the amount, and say whose they are. An application that threw an error instead answered 500, and nobody found out that there was money.
- `apply` still has to look at whether the reference exists and the amount is what was owed. That is of the business. Not every provider signs the reference (Wompi does not): there, ask them for the payment by its number before giving it to somebody.

**Without a provider the application works too**: whoever charges shows where to pay, the payer says that they paid, and a person confirms it. The day that a provider is connected, the notice does what that person did.

## What it has been tried against

`bench/test/line-provider.test.mjs`: two invented providers that say the same in different ways, the notices that Firux and Mono publish with the signature that they publish for them, the notice of Wompi signed by its written recipe (the result printed on their page does not come out of their own example), signatures, money without decimals of the machine, and with a real database forty equal notices at once. **No real provider has been connected yet**: that needs an account with one of them.
