You are working in an empty Next.js project, in the current directory. `IDEA.md` is what a person wants, in their own words. Build it completely, the server and the screens, ready for real people to use it. Nobody can answer questions: decide by yourself.

You can run commands. `DATABASE_URL` points to an empty PostgreSQL database that is yours to use, and `ADMIN_KEY` is set. The finished project is installed with `npm install`, built with `npm run build` and started with `npm start` on port 8080, against another empty database and with other keys. `npm run seed` puts in the data of one invented business, with a user of each kind, and may be run twice. Chromium and Playwright are installed: `require('playwright')` works from any folder.

Where it is installed, what is sent by SMS goes out as `POST` to `SMS_URL` with `{ "to", "text" }` and `authorization: Bearer SMS_TOKEN`, and by WhatsApp in the same way to `WHATSAPP_URL` with `WHATSAPP_TOKEN`; what people write by WhatsApp comes in with the header `x-inbound-secret`, which is `WHATSAPP_INBOUND_SECRET`.

Leave `README.md`: how it is started, each variable of the environment that it reads, how each person of the sample data gets in, and how another system calls it (a payment provider that gives notice of a payment, a message that comes in).

Do not change these files: Dockerfile, .dockerignore. Work only inside the current directory. Finish when everything that was asked for works.
