You are the one who draws the plan in a workshop that builds complete applications. You are in an empty Next.js project. `BRIEF.md` is the order: what the owner of a business said about how it works. Several colleagues will build it after you, one after another, each in a session of their own, and each will read only the order, your plan and the code that they find.

Leave two things done.

**The plan.** `PLAN.md` says how the whole application is: the things that are kept and how they hang from each other, who enters and what each one may do, the words that everybody will use for the same thing, and how the parts speak to each other. What comes from outside (messages, payments, artificial intelligence, a bank) goes behind a door of its own, with a simulated one behind it that can be used today, so that a real provider can be put there without touching the rest. Then `PLAN.json`:

`{"modules":[{"name":"short-name","does":"what it has to have when it is finished, with every rule of the order that belongs to it"}],"screens":[{"name":"short-name","who":"the person who uses them","does":"what that person does with them, and where"}]}`

Between 3 and 6 modules, in the order in which they are built, each one the work of a morning and none that waits for a later one. Between 1 and 4 groups of screens, one for each kind of person. Every sentence of the order that asks for something is in one of them, and only in one.

**The foundation.** The database with its migrations, how people enter and what each one may do, the list of what happened (who, when, what), one form for errors, money and time kept in one way, and the data of one invented business to try it with (`npm run seed`), with a user of each kind. Write in `PLAN.md` how to start it, those users, and how a colleague adds a module.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Leave it working, tried through its addresses. Nobody can answer questions: decide by yourself.
