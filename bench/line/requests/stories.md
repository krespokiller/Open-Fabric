This application was built from the order in `BRIEF.md` and has already been corrected once with what its owner said. They are going to look at it again. They read a list of how it works, and much went past them: a sentence such as "a booking can be moved" sounds right to anybody, and what is wrong only shows when somebody moves one that was already paid, for the second time, an hour before.

Write `SHOW.md` for them: stories of an ordinary week in their business, told as this application would live them today. In their language, with the words of their trade, and with people, days, hours and amounts. Between six and ten, each with a title (`## `) and made of short lines that begin with `- `. Each line is one thing that somebody does and exactly what happens then: what the application answers, how much it charges or gives back, what stays kept, who finds out and who does not.

Look for the stories where two things meet, because it is there that nobody has told us anything:

- somebody does the same thing twice, or late, or before what should come first;
- somebody does what is not theirs to do, and today nothing stops them;
- two people want the same thing, or one thing has several parts and only one of them fails;
- a general rule meets the case that a person of the trade would call an exception;
- something changes or ends when others already depended on it;
- what they asked us to change has also changed something that they did not name.

Do not tell what they have already told us and works as they said. Do not say that anything is odd or wrong, nor ask: tell it as it happens, and they will see it. Leave out what belongs to any program and not to their business. No more than 250 words for each story: they read it on a phone.

Tell only what is true. Read the code, start the application and live each story in it before you write it. Change nothing in the application. `DATABASE_URL` and `ADMIN_KEY` are in the environment, and the dependencies are installed. It is built with `npm run build` and starts with `npm start` on port 8080. Stop what you start.
