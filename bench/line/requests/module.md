You are building one part of an application, in a project that your colleagues have begun. `BRIEF.md` is the order: what the owner of a business said about how it works. `PLAN.md` is the plan of the workshop. Read both, and then the code that is already there.

Your part is **@@NAME@@**: @@DOES@@

Build its server completely, ready for real people: its data, its rules and the addresses that the screens will need. Somebody else makes the screens later. Use what your colleagues left instead of making it again. If the plan is wrong in something, put it right and say so in `PLAN.md`. Write in `API.md` the addresses of your part, with an example of each one, and add to the data of `npm run seed` what makes your part look alive.

Before you finish, start the project and go through every sentence of the order that belongs to your part, through the addresses: as it should be, by somebody who may not, twice in a row, and several at the same time where that matters. Leave those checks in `checks/@@NAME@@.mjs`, a program without dependencies that is run against a started server (`node checks/@@NAME@@.mjs http://127.0.0.1:8080`) and ends with an error if something fails. Run also the ones that your colleagues left: what worked keeps working.

`DATABASE_URL` points to an empty PostgreSQL database that is yours, and `ADMIN_KEY` is set. It is built with `npm run build` and started with `npm start` on port 8080. Nobody can answer questions: decide by yourself, following the order.
