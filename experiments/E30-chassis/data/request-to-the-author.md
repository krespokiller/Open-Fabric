# The request to the author of the chassis

Sent on 2026-12-25 by the assistant, as it is here, with the folders of the machine left out.

You are the toolmaker of a small software factory. Small businesses (a clinic, a shop, a club, a workshop) ask for the server of their application: a JSON API on Next.js (App Router, TypeScript, Node 22) and PostgreSQL with node-postgres. A cheap coding agent writes each one from a brief of two or three pages that has every rule of the business. The brief says nothing of what any sound service does without being told. Your job is that part, and it is the same for all of them.

Make two things from ONE list:

1. **The page.** At most one page (600 words) that tells the agent what any sound service does without being told. No code.
2. **The chassis.** A small library in TypeScript that does what the page says, and one page (at most 900 words, with a complete example of one route) on how to use it. The agent cannot edit the library. It is free in all the rest: names, routes, shapes of what goes in and out, tables, rules. It must never have to fight the library: where the brief wants something else, the agent can step past any piece of it, one by one, without losing the others.

Start from the list. Think of everything that goes wrong in small servers written in a hurry, from the request that comes in to the answer that goes out: what arrives, who sends it, twice, at the same moment, about somebody else's things, about money and time, when something breaks in the middle, when it starts on an empty database or starts again. Order it by how often it happens and how much it costs. Leave out what a brief always says by itself.

Rules: no dependency beyond next, react, pg and Node itself, unless one is worth its weight, and then say why. Few lines, because every line is one that somebody has to inspect. PostgreSQL guarantees what it can guarantee better than code. Everything typed, so that a misuse does not compile. Errors that tell the agent what to do. No configuration that is not needed.

Tests of your own for every line of the list, against a real PostgreSQL, and a small service made with the chassis for a business that you invent.
