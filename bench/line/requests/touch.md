This application is built and works. `BRIEF.md` is the order it was built from. Some people have looked at its screens as those who would use them all day, and `SEEN.md` is what they said.

Put right what is in `SEEN.md`. For each point ask first why it bothers a person, and correct that everywhere it happens, and not only on the screen they named. When what is missing on a screen is not sent by the server, add it there, without changing what the server already answers to others. If a point is wrong for this business, leave it and say why at the end.

`interface/` holds the finished pieces that the screens are built with, and they have changed: read `interface/README.md` again. `Find`, `State waits` and the `short` name of a place are new. Use them where they fit.

Change nothing else: what works today must still work, and what already looks well stays as it is. Start the application, put believable data in it, and look at each screen that you touched with `interface/look.mjs`, on a phone and on a computer; then look at the pictures yourself.

`DATABASE_URL` and `ADMIN_KEY` are in the environment, and the dependencies are installed. The application is built with `npm run build` and starts with `npm start` on port 8080. Playwright is installed with a Chromium browser: `require('playwright')` works from any folder. Stop what you start. Nobody can answer questions: decide by yourself, and leave any decision for the owner in `DECISIONS.md`.
