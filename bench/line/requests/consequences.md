This application was corrected by what its owner said in `SAID.md`. The correction left some things refused that worked before it: `BROKEN.md` has the calls that other programs make and that fail today. The owner was told what that means for their people, and chose: `CHOSE.md` has each question and its answer. What they chose there wins over `SAID.md` and over `DECISIONS.md`, because they said it knowing what would happen.

Where they chose A, leave it refused as it is. Where they chose B, make those calls work again exactly as they are made, with what was added to them optional, and do what B says with what is missing. If it comes, it is used as today. Touch nothing else.

Run `node calls.mjs http://127.0.0.1:PORT` on an empty database until nothing fails but what they chose to refuse, and what waits for it. Do not change `calls.mjs`. Correct also what `BRIEF.md` says of how the server is called, and `DECISIONS.md`.

`DATABASE_URL` and `ADMIN_KEY` are in the environment, and the dependencies are installed. The application is built with `npm run build` and starts with `npm start` on port 8080. Stop what you start.
