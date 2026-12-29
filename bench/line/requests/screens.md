You make the screens of an application whose server your colleagues have finished. `BRIEF.md` is the order: what the owner of a business asked for. `PLAN.md` is the plan and says how to start it and with which users. `API.md` says how the server is called.

Yours are the screens of **@@WHO@@**: @@DOES@@

Think of who opens each one, where they are, what they came for and what they need to see at that moment. Whoever opens it should want to use it. Speak the language of the order. If your colleagues have already made screens, yours belong to the same family: use their pieces and their style. If you are the first, leave a small set of pieces for those who follow. `/` takes each person to their own.

**First the map.** Before any screen, write `PAGES.md`: every page of these people, with its address, what brings them to it, what they see first and what they can do there, and from where they arrive. What is in a list has its page for the list, another for one of them and another for a new one. The first page is for what waits today, with how much or how many, and from it one goes on. Go through what they do, one thing after another, and see that each has its place and is at two touches or fewer from the first page. Then make the pages of the map.

What makes it good:

- A person who has never seen it knows what to do next, and is told in plain words what happened when something is refused.
- Each page is for one thing and has its own address: one can go back, and send it to somebody. Never all the forms one after the other, nor a wall of buttons that open them.
- It asks for nothing that the system can put by itself, and it takes the fewest steps.
- What somebody has chosen stays chosen on the next page: which house, which branch, which month. Otherwise they pay for another one and do not notice.
- It works on a narrow phone and on a wide screen, with the keyboard alone, and for somebody who hears the screen read aloud.
- It never shows as done something that the server did not do.

If you need something that the server does not have, add it beside, without changing what is there. Look at your own screens before you finish. Chromium and Playwright are installed: `require('playwright')` works from any folder, and you can read the pictures that you take. Start the project with its data (`npm run seed`), do what this person would do, look at it on a phone and on a computer, and correct what you would not show to a client. The data of `npm run seed` is an ordinary day of this business: something of each kind waits for each person, with names, amounts and dates that could be true. On an empty screen nobody sees what is wrong with it. Run what is in `checks/`: what worked keeps working.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. What you leave is received on a database that nobody has used, with `npm run seed` twice and `npm run check`: try it so before you finish. Then somebody goes in as each person, on a phone and on a computer, opens every page that has a link and presses what opens something: a page that fails, that goes out at the side, that shows codes, that cannot be used without seeing it, or that is longer than three screens, that opens with more than eight things to fill in, or that shows more than five buttons at once outside its lists, comes back to you.

**Leave `checks/enter.mjs`, or nobody can go in to look and it comes back to you.** It exports `people`, the names of those who go in, and `enter(page, name, base)`, which with a Playwright page goes in as that person and leaves it where they begin (`ADMIN_KEY` is in the environment, if a code has to be asked for).

It is built with `npm run build` and started with `npm start` on port 8080. You may add packages from npm. Nobody can answer questions: decide by yourself.
