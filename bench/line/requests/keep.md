This application was corrected by what its owner said in `SAID.md`, and the correction broke calls that other programs were making. `BROKEN.md` has them: they worked before it, and now the server refuses them. Those programs are not going to change, and their owners do not know that anything happened here.

Make each one work again as it is made, without undoing what the owner asked for. What was added to the call becomes optional. If it comes, it is used; if it does not, the server does the best that it can with what it knows (it notes which key the call came with, for instance, or leaves the datum to be completed on the screens) and lets it pass. One case is different: the owner said, in their own words, that the thing itself cannot be done any more in that situation. Then it stays refused, and you write it in `DECISIONS.md` with the sentence of the owner. That they want something to be known, kept or seen is not to say that a call without it is refused.

Run `node calls.mjs http://127.0.0.1:PORT` on an empty database until nothing fails but those. Do not change `calls.mjs`. Correct also what `BRIEF.md` says of how the server is called.

`DATABASE_URL` and `ADMIN_KEY` are in the environment, and the dependencies are installed. The application is built with `npm run build` and starts with `npm start` on port 8080. Stop what you start.
