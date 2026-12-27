# The door

A business says one day: "from now on, no sale without a signature". On the screens it is easy: it is asked for. But other programs already call the server, a partner's system or the application on somebody's telephone, and they do not know. If the server refuses them from one day to the next, the business stops without anybody having asked for that. If it lets everybody through, what the owner asked for does not exist.

`door.ts` does what large companies do: what is new is asked from whoever knows the new version, and whoever was calling from before goes through and it is noted. The owner sees who is missing, and closes the door when they want.

```ts
import { door, TABLES, type Rule } from '@/door/door';

export const RULES: Record<string, Rule> = {
  'sale-signature': { since: '2026-12-27', missing: 'the signature of the buyer' },
};

// in the route, where it is seen that it is missing:
if (!sale.signedAt && (await door(query, RULES, 'sale-signature', { headers: req.headers, caller: who.id, about: `sale ${sale.id}` })) === 'refuse') {
  return problem(422, 'signature_required');
}
// it goes on, and the sale is left marked as without a signature
```

`TABLES` goes with the rest of the tables of the application. `query` runs a sentence on your database.

## When it is used

**Whenever something that was not required becomes required for a call that already worked**: a new datum, a step that has to be done first, a permission that was not asked for. Each one is a rule with its name and the day that it begins.

It is not for what was already refused, nor for the new addresses, that nobody calls yet: there it is simply required. Nor for changing an amount, a limit or a term: that is the business, and it changes for everybody.

## What else has to be done

- **The screens say what they know.** Every call that they make carries `api-version` with the day of the last change, so nothing is ever let through to a person at a screen. If the screens do not go through the addresses, they ask for the datum by themselves.
- **What went through is told apart.** The sale without a signature is seen as such in the list, and it can be completed.
- **The owner sees the door.** On a screen of whoever is in charge: what is missing, who still calls without it, how many times and when was the last, from `notices(query)`, and a button that closes it, with `close(query, name)`. Say on it what will happen: "from now on their sales will be refused". If the project has no screens, the same with two addresses for whoever is in charge.
- **It is written.** In what says how the server is called: the header, the rule and its day.
