# Collecting with Bre-B, and what a socket for payment providers has to hold

Read on 2026-12-28 by the assistant, at the owner's request. *Read*: the page was opened. *Snippet*: only a search summary was seen. Nothing here has been tried with an account.

## What Bre-B is, for whoever collects

| Fact | Source | Read |
| --- | --- | --- |
| Payments between any two institutions in Colombia, at once, every hour of every day | [Banco de la República, questions](https://www.banrep.gov.co/es/bre-b/preguntas-frecuentes) | Yes |
| Whoever **receives** needs a key. Whoever pays does not | Same | Yes |
| Kinds of key: identity document, mobile, email, an alphanumeric one that begins with @, and a merchant code for shops only | Same | Yes |
| Up to 1,000 UVB a payment, 12,110,000 pesos in 2026. Each institution may set less, and a limit on the number of payments | Same | Yes |
| Each institution decides what it charges its customers | Same | Yes |
| Before confirming, whoever pays sees the name of whoever receives, masked | Same | Yes |
| With a fixed QR, whoever pays types the amount | Same | Yes |
| The central bank does not deal with wrong keys, returns or disputes: the institutions do | Same | Yes |
| Recurring payments and payment requests are announced; no official date was found | Search | Snippet |

## Two ways to collect

1. **A fixed key or QR.** No provider is needed. Nobody tells the application that the money came: somebody looks at the bank and guesses whose it is.
2. **A QR or a key for each charge**, through a provider. It carries the amount and is tied to a reference, and the provider notifies when the money arrives. The provider keeps the key; the business opens an account with it.

So an application can begin with the first and move to the second without changing anything but where the confirmation comes from.

## What three providers publish

| | [Firux](https://developers.firux.co) | [Mono](https://docs.mono.la/docs/guides/breb-participant) | [Wompi](https://docs.wompi.co/en/docs/colombia/eventos/) |
| --- | --- | --- | --- |
| Collects with | Bre-B | Bre-B | Cards, PSE, Nequi, Bancolombia. Collecting by Bre-B was not seen on its page of payment methods |
| Amount | Whole pesos | Cents | Cents |
| "Paid" | `PAID` | `successful` | `APPROVED` |
| Reference | `external_reference` | `external_id` | `reference`, **not covered by the signature** |
| Signature | HMAC-SHA256 of time, a point and the body. Two headers. It may bring two signatures while the secret changes | The same, with time and signature in one header | SHA-256 of a list of fields that **each notice brings**, the time and the secret |
| Sends again | 1 min, 5 min, 30 min, 2 h, 6 h | At least once (snippet) | 30 min, 3 h, 24 h |
| Money that goes back | Not notified; it is seen by asking for the charge | `collection.attempt_reversed` | `VOIDED` |
| Trial | Its own keys, `livemode: false` | A trial environment | A separate address for trials |

Milio's page speaks of sending money, not of collecting. Passport's page needs a browser and gave no text. Bepay refuses automated reading. The Redeban guide was not at its address.

## What it changed in the piece

[`bench/line/pieces/provider`](../../bench/line/pieces/provider/README.md) had been written against two invented providers. Four things were missing, and all four are in the real ones: several signatures in one header, the time inside the same header, the list of signed fields inside the notice, and notices that are not payments or are trials. They are in now, with the three translations filled in.

The signatures that Firux and Mono publish as examples come out exactly. The one that Wompi prints does not come out of the text that it prints next to it, so there only the written recipe was followed.

**Lesson, the assistant's:** a piece tried only against what its author invents is tried against its author. A piece that touches the outside has to be tried with what the outside publishes.
