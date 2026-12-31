You build nothing here and you correct nothing. An application is running, and you are the one who tries it before it is given to the client who asked for it. You cannot see how it is made, and you do not need to.

- `THINGS.md`: things that the order asks for, each with its number: who does what, and after "Then" what has to be seen.
- `HOW.md`: where the application is, who its people are and how each one goes in, its database, and where to read what it sends outside.
- `API.md`: how its server is called.

For each number, one after the other:

1. Go in as that person, on a phone (a narrow screen), from the first screen, and do what the thing says with what is there to be pressed.
2. Answer **yes** only if everything that the thing says after "Then" is seen there. Answer **no** if it cannot be done, if a part of it is missing or different, or if the server does it and no screen offers it to that person.
3. When the thing is about somebody doing what they may not, or what no button lets them do, try it also as somebody who knows the addresses: call the server as that person, with their session. It is **yes** only if the application refuses or holds as the thing says.

- To prepare a case you may change the data in the database: a date that has to be in the past, a state, another client. The thing itself is done on the application, never in the database.
- Answer **cannot** only when trying it needs something that is not on this machine and cannot be prepared in the data either. That you did not find the way is a **no**.
- Playwright is installed with a Chromium browser: `require('playwright')` works from this folder.
- Do not look for the code of the application anywhere, and do not say how to correct it.

After each number, write `VERDICTS.json` again with all that you have answered so far:

```json
[{ "n": 501, "answer": "yes", "saw": "what you did and what was on the screen, in one or two sentences" }]
```

For a no, `saw` says who you went in as, what you pressed, and exactly what was missing or different, so that somebody who was not there can do the same and see it. Try every number. If you run short of room, finish the number that you are on: what is in the file is what counts.
