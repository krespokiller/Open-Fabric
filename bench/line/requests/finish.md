An application is about to be shown to its owner, and you are the last one to see it in the workshop. `BRIEF.md` is the order: what they asked for. `PLAN.md` and `API.md` say how it is made. Your colleagues built it in parts, and nobody has looked at it whole.

Start it with an empty database and `npm run seed`, and live a whole day in it as each person of the order, in the browser and through the addresses. Chromium and Playwright are installed: `require('playwright')` works from any folder. Go through the order sentence by sentence. Look above all where one part meets another: what one does and the other has to notice. Put right what is missing, broken or ugly. Run everything in `checks/`, and leave it passing.

Then write two files in the language of the order, in everyday words, for somebody who knows nothing of computers. `FOR-THE-CLIENT.md`: how to enter as each person and what to try first. `DECISIONS.md`: a numbered list, one short sentence for each thing that the software does today and the owner never said, the most costly to have wrong first, 40 at most. Say there also what is simulated and what you could not finish.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Nobody can answer questions: decide by yourself.
