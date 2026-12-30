# What was wrong in a piece

When a car leaves with a part that turns out to be bad, the factory calls the cars that carry it. This is that list, for the applications that were already made. The newest goes first. Each one says what happens, how it is recognised in an application, and what is done. `node make.mjs --have PROJECT --recall` takes one through it.

## 4. What was tried again was done twice (2026-12-30, `turns/` and `interface/`)

**What happens.** When an answer is lost, `useDo` tells the person: "trying again will not do it twice", and sends an `idempotency-key`. No piece read it, and nobody told whoever built the server. A payment that was tried again was counted twice, with the person sure that it was not.

**How it is recognised.** `idempotency-key` is in what the screens send and not in the server. Or it is, and only in some of the calls that change something.

**What is done.** Bring in `turns/turns.ts` with `once` and its table `ONCE`, and put it in place of `turn` in every call of a person that changes something, beginning with money. Do not take out what the application already had against repeating, such as a reference that is unique. See it: the same call twice with the same key writes once and answers the same; with another key it writes again. See also that the screens pass the key to every call.

## 3. The day before, and the minus sign (2026-12-30, `interface/`)

**What happens.** `<When at="2026-12-30">` says the 29th in any country to the west of Greenwich: a day without an hour was read as a midnight of London. And `<MoneyField>` took away the minus sign without saying so: somebody who wrote -5.000 was sending 5.000.

**How it is recognised.** `interface/index.tsx` does not import `./figures`. Look in the screens for `<When>` with something that comes from a `date` of the database, and for dates written without `<When>` with `new Date(...)`.

**What is done.** Bring in `interface/figures.ts` and the changes of `interface/index.tsx`. A date field begins and ends with `useToday()`. The server refuses by itself an amount that is not more than zero.

## 2. The keys of the payment provider are of each business (2026-12-30, `provider/`)

**What happens.** Providers were kept by their name, without the business that they belong to, and their keys only in the environment. Where several businesses use one application, the person in charge of one could change where the notices of another go.

**How it is recognised.** The table of providers has no `owner`. It does no harm where the application is of only one business and nobody else can be added.

**What is done.** Bring in `provider/provider.ts` and follow its README: `save`, `turn`, `find` and `list` receive the business. What is already kept goes to the business that wrote it. `PROVIDER_KEYS_SECRET` is one more variable of the environment, and it is told to whoever installs it.

## 1. What is refused was not counted (2026-12-30, `turns/`)

**What happens.** A turn that answers 400 or more leaves nothing written. A wrong code is answered with 401, so the line that counted it as a try went away too: the limit of tries never arrived, and a code of six figures could be tried without end. The same with anything that has to be written down although it is refused.

**How it is recognised.** Inside a `turn`, somebody writes and then answers a refusal: tries, blocks, "who tried what they may not".

**What is done.** Bring in `turns/turns.ts` and give those writings to `stay((db) => db.query(...))`. See it: with the right code in hand, send wrong ones up to the limit, and then the right one, which has to be refused.
