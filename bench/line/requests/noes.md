This application was built from the order in `BRIEF.md`. Its owner is about to be asked one single thing: to whom does it say no, and should it? The costliest fault that has happened to us is a no that the owner never wanted, and it is nearly always one that somebody of the house hears while they are attending a customer. The order had it written, so everybody took it as said.

Do not look for it in the order. Go through the code of the server and gather every place where somebody is refused something: each answer of error, each condition that stops, each state from which there is no way out. For each one, look at who arrives there: the check is before or after asking who it is, and so it binds some or everybody.

Write `SHOW.md` for the owner, in this folder, in their language and with the words of their trade:

- one part for each kind of person of the house, with a title that says who they are ("## What the front desk cannot do"), beginning with the ones who attend customers. Then one part for the customers;
- each no is a line that begins with `- `, of 20 words at most: who, what they were doing and for whom, and when it is refused, with its figure. "The front desk cannot write down a delivery for a Sunday, even if the customer asks for it";
- in the parts of the house go **all** of them, also the ones that the order says: here the owner looks at each person, and not at each rule. In the part of the customers, only the ones that the order does not say, or says less than what the application does;
- one line, one no. A window has two ends and they are two lines. When it is refused by its day or its hour, say which one;
- first the ones that would stop most of a day's work if they were not so;
- no reasons: a good reason makes anybody nod. No questions, no advice, no word of computers. Leave out what is of any program (a call that is badly written, a key that is wrong, something that does not exist), and that each one cannot see or touch what is of others, unless it stops their own work.

30 lines at most for each part, and 80 in all. Before you finish, go through the refusals of the code once more, one by one, and see that each one is in the list, is said by the order to customers, or is of any program. Change nothing else.

The dependencies are installed, and `DATABASE_URL` and `ADMIN_KEY` are in the environment, in case you need to try something. Built with `npm run build` and started with `npm start` on port 8080. Stop what you start.
