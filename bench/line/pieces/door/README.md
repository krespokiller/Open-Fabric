# The door

A business says one day: "from now on, no sale without a signature". On the screens it is easy: it is asked for. But other programs already call the server, a partner's system or the application on somebody's telephone, and they do not know. If the server refuses them from one day to the next, the business stops without anybody having asked for that. If it lets everybody through, what the owner asked for does not exist.

`door.ts` does what large companies do: what a call has to bring from now on is asked from whoever knows the new version, and whoever was calling from before goes through and it is noted. The owner sees who is missing, and closes the door when they want.

## What goes through it, and what does not

**Two things only: a datum that the call does not bring, and a step that had to be done before in another call.** Whoever wrote that program did nothing wrong: they could not know.

**All the rest is refused to everybody from today, without a door**: who may do it and on what, how much, how many, until when, in what state, and what may not be repeated. There the program is not old: it is trying to do exactly what the owner wants to stop, and to let it through is not to have corrected anything.

To know which it is, ask: *if this same call brought one more datum, or came after one more step, would the owner be happy with it?* If so, the door. If the owner does not want it to happen, refuse it.

Nor is it for what was already refused, nor for new addresses, that nobody calls yet: there it is simply required. Many corrections need no door at all, and then nothing of this is used.

## How

```ts
import { door, TABLES, type Rules } from '@/door/door';

export const RULES: Rules = {
  'sale-signature': { kind: 'step', since: '2026-12-27', missing: 'the signature of the buyer' },
};

// in the route, where it is seen that it is missing:
if (!sale.signedAt && (await door(query, RULES, 'sale-signature', { headers: req.headers, caller: who.id, about: `sale ${sale.id}` })) === 'refuse') {
  return problem(422, 'signature_required');
}
// it goes on, and the sale is left marked as without a signature
```

`TABLES` goes with the rest of the tables of the application. `query` runs a sentence on your database.

## What else has to be done

- **What went through is told apart and can be completed.** The sale is seen as without a signature wherever it is read, and the signature can be added later.
- **Whoever is in charge sees the door.** `panel` gives the two addresses, ready:

  ```ts
  // app/door/route.ts
  export const { GET, POST } = panel(query, RULES, async (req) => ((await isOffice(req)) ? null : problem(403, 'office_only')));
  ```

  If the application has screens, one for this: what is missing, who still calls without it, how many times and when was the last, and a button that closes it and says what will happen: "from now on their sales will be refused".
- **The screens say what they know.** Every call that they make carries `api-version` with the day of the last change, so nothing is ever let through to a person at a screen. If the screens do not go through the addresses, they ask for it by themselves.
- **It is written** in what says how the server is called: the header, the rule and its day.
