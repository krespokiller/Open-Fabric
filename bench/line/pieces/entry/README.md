# How people get in

Every application writes this again, and every time something is missing: a wrong code that is not counted, a session that goes on after the person was dismissed, an application that nobody can enter until a message service is paid for. Here it is done once.

`entry.ts` knows nothing of the business. For it a person is a text, `who`: the number that they have in your table of people. Their name, what they may do and whether they still work here are yours.

`TABLES` goes with the rest of the tables. What receives `db` goes inside a turn (`turns/`); what receives `pool` goes outside.

## With a code

```ts
// asks for it
const to = cellphone(body.phone); if (!to) return problem(400, 'Escriba un celular de 10 dígitos.');
const made = await turn(pool, async (db) => {
  const { rows: [p] } = await db.query('SELECT id FROM people WHERE phone = $1 AND active', [to]);
  return p ? makeCode(db, to) : null;
});
if (made && 'wait' in made) return problem(429, 'Ya pidió varios códigos. Espere unos minutos.');
const sent = made ? await sendSms(to, `Su código es ${made.code}. Vence en 10 minutos.`) : null; // outside the turn

// enters
return turn(pool, async (db) => {
  const answer = await tryCode(db, to, body.code);
  if (answer !== 'in') return problem(answer === 'wait' ? 429 : 401, WORDS[answer]);
  const { rows: [p] } = await db.query('SELECT id, name FROM people WHERE phone = $1 AND active', [to]);
  if (!p) return problem(403, 'Su acceso está cerrado. Hable con quien administra.');
  const token = await enter(db, String(p.id));
  return Response.json({ name: p.name }, { headers: { 'set-cookie': cookie(req.headers, token) } });
});
```

- **Whoever asks from outside does not learn who is a client.** To a number that is not there, answer the same: "if this number is registered, a code is on its way". If no message service is connected, say that to everybody, whether they are there or not.
- **Without a message service people get in all the same.** Whoever is in charge gives them the code by hand, from the page of that person: `makeCode(db, phone, { by: name })`. It lasts a day, it is shown once and it is written down who gave it. An application that needs a contract with somebody else to be opened on the first day is not finished.
- The first person of the business is made by whoever installs it: `operator(req.headers)` says if the call brings the `ADMIN_KEY` of the environment.

## With a password

`setPassword(pool, who, password)` and `tryPassword(pool, who, password)`, which answers `in`, `wrong` or `wait`. With a name that does not exist call it all the same, with that name as `who`: it takes as long, and nobody learns which names exist. Changing it closes the sessions that were open.

## In each call

```ts
const who = await caller(db, req.headers);
const me = who && (await db.query('SELECT id, role FROM people WHERE id = $1 AND active', [who])).rows[0];
```

It takes the cookie, from a page, or `authorization: Bearer`, from a program. Ask your table each time: a role that changed holds from the next call. When somebody is dismissed or loses the telephone, `leave(db, who)` closes everything that they had open; `leave(db, req.headers)` is the button to go out.

## What it counts

Five tries for each code, ten in half an hour for each number or name, five codes asked for in fifteen minutes (`LIMITS`). Asking for another code does not begin the count again, and what is refused counts too. The price: somebody who tries on purpose with the number of another leaves them out for half an hour. A code by hand does not avoid that.
