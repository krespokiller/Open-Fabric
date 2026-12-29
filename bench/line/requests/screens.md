You make the screens of an application whose server your colleagues have finished. `BRIEF.md` is the order: what the owner of a business asked for. `PLAN.md` is the plan and says how to start it and with which users. `API.md` says how the server is called.

Yours are the screens of **@@WHO@@**: @@DOES@@

Think of who opens each one, where they are, what they came for and what they need to see at that moment. Whoever opens it should want to use it. Speak the language of the order. If your colleagues have already made screens, yours belong to the same family: use their pieces and their style. If you are the first, leave a small set of pieces for those who follow. `/` takes each person to their own.

What makes it good:

- A person who has never seen it knows what to do next, and is told in plain words what happened when something is refused.
- Each page is for one thing. The first is what waits for this person today; each thing that they do has its own page or opens when they ask for it. Never all the forms one after the other.
- It asks for nothing that the system can put by itself, and it takes the fewest steps.
- It works on a narrow phone and on a wide screen, with the keyboard alone, and for somebody who hears the screen read aloud.
- It never shows as done something that the server did not do.

If you need something that the server does not have, add it beside, without changing what is there. Look at your own screens before you finish. Chromium and Playwright are installed: `require('playwright')` works from any folder, and you can read the pictures that you take. Start the project with its data (`npm run seed`), do what this person would do, look at it on a phone and on a computer, and correct what you would not show to a client. Run what is in `checks/`: what worked keeps working.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. What you leave is received on a database that nobody has used, with `npm run seed` twice and `npm run check`: try it so before you finish. Then somebody goes in as each person, on a phone and on a computer, and opens every page that has a link: a page that fails, that goes out at the side, that shows codes, that cannot be used without seeing it, or that is longer than three screens or opens with more than eight things to fill in, comes back to you. For that, `checks/enter.mjs` exports `people`, the names of those who go in, and `enter(page, name, base)`, which with a Playwright page goes in as that person and leaves it where they begin (`ADMIN_KEY` is in the environment, if a code has to be asked for). It is built with `npm run build` and started with `npm start` on port 8080. You may add packages from npm. Nobody can answer questions: decide by yourself.
