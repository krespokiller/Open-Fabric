# What a sound service does without being told

The brief has the rules of the business, and wins. These are those of every service.

1. **Somebody else's things.** Every read, change and list is limited, in the query, to what this caller may touch; so are identifiers in the body. A thing of somebody else gets the same answer as one that does not exist.
2. **Two at the same moment.** Between looking and writing, another request gets in. Places, stock, balances and consecutive numbers need check and write as one act: a constraint, a lock, or a serializable transaction that runs again when it loses. Assume fifty people at once.
3. **Broken in the middle.** All the writes of a request are kept, or none is. No answer says that all went well when it did not.
4. **Twice.** Clients repeat. The same idempotency key from the same caller gives the first answer and does nothing new; with other content it is refused. Nobody gets the answer of another. Paying twice does not pay twice.
5. **What arrives.** Check type, range, length and format of every field, in body, address and query. Nothing that a caller sends may cause a 500: text for a number, impossible dates, only spaces, numbers larger than the column. Take only known fields: nobody sets their role, price or owner by adding a field.
6. **Who.** Every route is closed unless the brief opens it. Unknown caller, 401; not allowed, 403; both before looking at the rest. Store passwords with a slow, salted hash, tokens as a hash. A failed login does not tell whether the account exists. Secrets come from the environment.
7. **Money.** Whole cents, never binary fractions. Round once, and the parts add up to the total. The server computes every amount. The price agreed is stored with the sale.
8. **Time.** Store moments with their zone. A day and an opening hour are those of the zone of the business, also when the clocks change. A calendar date is not a moment. Periods that touch do not overlap. What expires is decided on reading, not by a task that passes later.
9. **Starting.** The service creates what it needs on an empty database. Starting again, or twice at once, loses and duplicates nothing. If the database comes later, it recovers. Nothing that matters lives in memory.
10. **Text is not a query.** Values go to the database as parameters, always. Wildcards typed in a search are ordinary characters.
11. **What the database refuses.** Put the rules in the tables: unique, references, checks. A refusal is a conflict with its own message, not a 500. So is deleting something in use.
12. **Errors.** One JSON shape for all, with a stable code and what to correct. No query, table or stack goes out. The log has the detail, without passwords or tokens.
13. **When the database fails.** A dropped connection does not stop the process, connections always go back, every wait has an end, and being busy is a 503.
14. **What goes out.** Name the fields of each answer; a whole row one day has a secret in it. Lists have a maximum and an order without ties.
15. **The world outside.** Emails and calls to other services wait until the data are safe, outside the transaction. If they fail, what was saved stays.
16. **Size.** Limit the body, the lists inside it and the length of texts.

Before finishing, try it: without credentials, as another user, with an empty body, twice, fifty at once, after a restart.
