# What a sound service does without being told

The brief has the business rules, and wins. These are for every service.

1. **Somebody else's things.** Every read, change and list is limited, in the query, to what this caller may touch; so are identifiers in the body. Somebody else's thing gets the answer of one that does not exist.
2. **Two at the same moment.** Between looking and writing, another request gets in. Places, stock, balances and consecutive numbers need check and write as one act: a constraint, a lock, or a serializable transaction retried when it loses.
3. **Broken in the middle.** All writes of a request are kept, or none. No answer claims a success that was not; one of 500 or more leaves nothing.
4. **Twice.** The same idempotency key from the same caller gives the first answer, and only that; with other content it is refused. Nobody gets the answer of another. Delete stored answers in time; one with a token is encrypted with a random key of the caller, or not repeated. Paying twice does not pay twice.
5. **What arrives.** Check type, range, length and format of every field, wherever it comes. No input causes a 500: text for a number, impossible dates, only spaces, too large numbers. Nobody sets their role, price or owner by adding a field.
6. **Who.** Every route is closed unless the brief opens it. Unknown caller, 401; not allowed, 403; both before reading the body. Store passwords with a slow, salted hash, tokens as a hash. A failed login does not tell whether the account exists. Secrets come from the environment.
7. **Money.** Whole cents, never binary fractions. Round once, and the parts add up to the total. The server computes every amount. The price agreed is stored with the sale.
8. **Time.** Store moments with their zone. A day and an opening hour are those of the business's zone, also when the clocks change. A calendar date is not a moment. Periods that touch do not overlap. What expires is decided on reading, not by a later task.
9. **Starting.** The service creates what it needs on an empty database. Starting again, or twice at once, loses and duplicates nothing. If the database comes later, it recovers; until the tables exist, health says no. Nothing that matters lives in memory.
10. **Text is not a query.** Values go to the database as parameters. Wildcards in a search are ordinary characters.
11. **What the database refuses.** Put the rules in the tables: unique, references, checks. A refusal is a conflict with its own message. So is deleting something in use.
12. **Errors.** One JSON shape, with a stable code and what to correct. No query, table or stack goes out. The log has the detail, without passwords or tokens.
13. **When the database fails.** A dropped connection does not stop the process, connections go back, every wait has an end, and being busy is a 503.
14. **What goes out.** Name the fields of each answer; a whole row may hold a secret. Lists go in pages, in an order without ties, and say when there is more. Reading changes nothing.
15. **The world outside.** Emails and calls to other services wait until the data are safe, outside the transaction. Their failure undoes nothing.
16. **Size.** Limit the body, its lists and its texts; stop reading at the limit. Who sends slowly holds no connection nor lock.

Finally, try it: without credentials, as another user, with an empty body, twice, fifty at once, after a restart.
