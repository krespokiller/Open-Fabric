This application is about to be given to the client who asked for it. `BRIEF.md` is their order; `PLAN.md`, `PAGES.md` and `API.md` say how it is made. `PROMISES.md` holds some of the things that the order promises, each with its number. **You answer for those numbers.**

Everybody before you said that they were done. When somebody sat down with another application as careful as this one, four of every ten were not: a button that always failed, a file that broke the page, something that the server could do and no screen offered, a state from which nobody could go on. Nobody had pressed it.

For each number, one after the other:

1. **Do it as that person would**, on a phone, with what is on the screen. Look at what is left there. What the server can do and has no button does not exist for a person.
2. If it cannot be done, or what is seen is not what was promised, build what is missing, on the server and on the screen, as the rest is built and with the same pieces (`interface/README.md`). Correct the cause and not only this case.
3. **Leave its proof** in `checks/promises/NUMBER.mjs`, and run it: `node checks/prove.mjs NUMBER` against the application started with its data (`BASE_URL` and `ADMIN_KEY` in the environment). Then open its pictures and see that anybody who only knows the promise would say that it was kept.

A proof is this, and nothing more:

```js
export default async ({ as, nobody, outside, seen }) => {
  const page = await as('The name of the person, as in checks/enter.mjs');
  await page.getByRole('link', { name: 'Reservar' }).click();
  // ...it presses, chooses and writes what that person would
  await seen(page, 'Reservado para el sábado'); // it waits for what was promised, fails if it is not there, and takes the picture at that moment
};
```

- It does by pressing and writing whatever the person does, and it gets to each screen from the first one by what is there to be pressed: `goto` is refused to whoever is already in, because a screen without a way in does not exist. It does not call addresses of the server in their place, and it does not touch the database: `checks/prove.mjs` takes `DATABASE_URL` out of its environment, as the gate does, and neither a proof nor `checks/enter.mjs` can count on it. `outside('/address', { method, headers, body })` is only for what in real life comes from another system: the notice of a bank, an answer that arrives by WhatsApp.
- `nobody()` gives a phone in which nobody has gone in: what the promise says of going in is done from there.
- **The companies outside are there to try with**, and none of them is real: `checks/world.mjs`. Started with `node checks/world.mjs npm start`, the application is connected to one that sends SMS and WhatsApp and to two payment providers, `pretend-one` and `pretend-two`. In the proof, `await messages('3101234567')` gives what was sent to that telephone (the code to go in, for instance), `await charges()` the charges that were asked for, `translation('pretend-one')` what the owner fills in to connect that provider (the key that signs its notices is `pretend-secret`), and `outside(address, notice({ id, state, amount, reference }))` sends a notice signed by them: `PAID`, `FAILED`, `RETURNED` or `PENDING`, once, twice, late, with another amount, and with `false_: true` from somebody who is not them. The gate starts it in the same way.
- It makes for itself what it needs, and it can run again on the same day: all of them run one after the other, on one database that begins with `npm run seed`, and also those of other numbers that are already there. Do not break them.
- If the person has no name in the data, or is another one of the same kind, add them to `npm run seed` and to `checks/enter.mjs`. Whatever has to have happened days ago is in the seed too.
- `seen(page, text or locator)` points at the result: what is seen, with its figure or its name, and not that a button was pressed. Up to four, each with only what was promised: before and after if something changes, and one on the phone of the other person if they have to find out. **The pictures are all that will be seen of the proof**: point at it before you go to another screen or put things back as they were.
- Every step of the promise is done, also the one that is hard to imitate.

Afterwards somebody who has not built it, and only knows the order, sits down with a phone and tries each promise.

Write `PROVED.md` as you go, one line for each number: `number. proved: what you had to put right, or nothing`. Only what cannot be done here in any way, because it needs an account or a machine of somebody else and cannot be imitated either, is `number. left: why`. Another business, a person who has left, a past day, a secret to sign with: all of that can be made here. That it was not built is not a reason: building it is what you were called for, and what is left that way comes back. **A number without a proof and without a reason does not pass, and the work comes back**: the last ones, which are the hard ones, are the ones that nobody has ever tried.

What works today must still work. If you run short of room, finish well the number that you are on: somebody else goes on with the rest.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Playwright is installed with a Chromium browser: `require('playwright')` works from any folder. Stop what you start. What you leave is received on a database that nobody has used, with `npm run seed` twice, then somebody goes in as each person and opens every page, then all the proofs run, and then `npm run check`. Nobody can answer questions: decide by yourself, and leave any decision for the owner in `DECISIONS.md`.
