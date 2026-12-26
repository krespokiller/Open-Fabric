This folder holds the finished server of a business. `BRIEF.md` is what the owner of the business asked for, and the server does it: it has been examined, so its addresses and its answers stay exactly as they are.

What is missing is what people see. Make the screens, in this same project, so that everybody in the brief can do in a browser what the brief says they can do, without reading instructions: the clients on a phone, and whoever runs the business on a computer. Think of who opens each screen, what they came for, and what they need to see at that moment. Whoever opens it should want to use it.

What makes it good:

- A person who has never seen it knows what to do next, and is told in plain words what happened when something is refused.
- It works on a narrow phone and on a wide screen, with the keyboard alone, and for somebody who hears the screen read aloud.
- It never shows as done something that the server did not do.
- It keeps nobody's key where another person could read it.

If the screens need something that the server does not have, add it beside, without changing what is there. Everything opens from the address `/`.

Look at your own screens before you finish. Chromium and Playwright are installed: `require('playwright')` works from any folder, and you can read the pictures that you take. Start the server, do what each person would do, look at it on a phone and on a computer, and correct what you would not show to a client.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. The project is installed with `npm install`, built with `npm run build` and started with `npm start` on port 8080, with another database and other keys. You may add packages from npm. Nobody can answer questions: decide by yourself.
