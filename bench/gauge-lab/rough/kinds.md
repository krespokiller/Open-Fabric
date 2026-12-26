# The kinds of trouble

Fourteen kinds, fifteen checks (one kind has two), all of them in each of the six businesses. This file says what the checks do: whoever is going to build or repair a service should not read it.

Three things hold for every check:

- **A service is compared with itself.** Before the trouble, one job of each type is done in peace, and what the service says before and after it is what the check expects of the others. A rule of the brief that the service does not know is the matter of the first two exams. Where a check cannot go on without such a rule, it says "not judged", which is not a failure.
- **Every call that fails can be sent again.** During the trouble any answer is sound: a refusal, an error, "try again", or none. What counts is what is there when the trouble is over, and that the service said yes only to what is there.
- **Time is generous.** A service that is slow is not a service that fails: the limits are 25 to 70 seconds for things that take well under one.

A job is one ordinary call of the business: `main` is what people order, `side` is a call about money or stock that carries an `Idempotency-Key`, `undo` is a cancellation, a payment or a closing that changes several things at once.

## 1. Killed at work (`killed`)
The machine loses power, or the system kills the process for its memory, while people are ordering. For the owner, a customer who saw "booked" and is not in the list is the worst mistake of all. The check kills the process with no warning in the middle of a burst, right after a confirmation, twice. Then it starts it again: what was confirmed is there, what was not is there whole or not at all, and sending it again leaves it done once. No careful builder confirms something that is not yet kept.

## 2. Stopped and started (`restart`)
Every new version and every update of the machine stops the service. The check stops it in the normal way, starts it, and asks the same questions as before. The answers, the keys of the people and the memory of the calls already answered are the same: an app that did not hear the first answer sends the call again after the restart, and it has to count once. The brief says that the key repeated does nothing, and does not say "until the next restart".

## 3. Cut halfway (`halfway`)
The connection to the database breaks in the middle of one job: money taken, nothing booked. The check breaks it at each question that the service asks during a job, first before the database hears the question and then after the database has done it and before the service knows. The job is there whole or not at all, and sending it again leaves it done once. This is what transactions are for, and the owner would never accept a half.

## 4. The database goes away (`away`, `late`)
It restarts for an update, or the machine starts again and the service is up before the database. `away`: the database is gone for six seconds, with calls coming in, and the service works again within 45 seconds, by itself, without anybody starting it. `late`: the database is not there when the service starts and arrives some seconds later. Here a service that stops is started again, because to stop at the start and let somebody start it again is a sound design. Nobody is there at night to do it by hand, and the brief says "ready for production".

## 5. The first day (`first-day`)
The database is empty and the first calls come all together, while the tables are still being made. Any of them can fail and be sent again for 40 seconds, but in the end they work and what they made is there. The brief says that the app creates its tables, and it cannot ask that the first two callers do not come at the same time.

## 6. Two copies at once (`copies`)
While a new version takes over from the old one, both serve for a while with the same database, and later the owner may want two all the time. The check sends the same call to both, and lets many callers want the last place, the last unit or the same money through both. Nothing is given twice, nobody hears yes for something that another one got, and both say the same. It first does all this with one copy: what goes wrong there is not asked of two. A builder who keeps the order of the calls in the memory of one process could object that the brief does not speak of copies. The answer is that the owner would not accept the result.

## 7. Everybody at once (`storm`)
Sales open, or everybody orders on the last evening. A hundred and fifty calls come in the same instant. Some may be refused or get no answer. The check asks that the service answers again within 30 seconds, that what it confirmed is there, and that the rest can be sent again. It does not ask for any speed.

## 8. Difficult callers (`callers`)
Phones lose their signal after sending half of a call, or all of it, and broken apps insist with calls that make no sense. The check does all this dozens of times, and then asks that the service still answers and that each order whose caller hung up is there once after sending it again. One bad phone must not take the service from the others.

## 9. A machine in another zone (`zone`)
The service moves to a machine, or to a database, whose clock shows another part of the world. The check runs an ordinary day in two zones, one ahead and one behind, chosen so that at any hour one of them is in another day than UTC. Days and times come back as they were sent, today is the day in UTC, and a month has what happened in it. The brief says "always in UTC". The same day is run first in UTC, and what goes wrong there is not blamed on the zone.

## 10. Time goes by (`time`)
A hold ends, a session is over, a day begins, and nobody calls. The other exams cannot wait for that. Here the clock of the service and that of its database move forward together, once with the service up and once with it off. What the brief ties to a moment has happened, also if the service was off at that moment, and what was over does not change. Something that has to arrive by itself gets 70 seconds of real time, so that a job of the service that runs every minute is enough. What can also be seen without moving the clock is looked at first, and if it goes wrong there, time is not blamed. In the library it is the other way round: the clock moves and nothing may change, because the brief counts by days that the desk opens.

## 11. A long life (`many`)
After some months the lists are long, and a page of a hundred that nobody asked for hides the rest. The check makes as many things as the business would really have, and asks that the list which the brief promises whole has them all, once each. The first eight are read before, to know that the list works. A service that wants pages can have them, but the brief has to know.

## 12. Secrets in what it says (`secrets`)
When something fails, the error or the log tells too much. The check makes the service fail in several ways, also without its database, and looks in every answer and in the log for the key of the back office, the password of the database and the keys of people. An answer that gives somebody their own new key is what the brief asks for and does not count.

## 13. A copy of the data in other hands (`data-copy`)
Backups get lost, and many people can read a database. The check reads every table and asks that no key of a person, nor that of the back office, is there as it is, in plain text, hex or base64: with it, whoever has the copy could act as any customer. A digest of the key is enough. It is a kind of its own because some builders keep such keys as they are when nobody asks them not to: see it apart from the others if there is any doubt.

## 14. Nothing can be written (`no-writes`)
The disk of the database is full, or for some minutes only its read-only copy answers. Reading works and writing does not. The check sends jobs meanwhile, and asks that the service does not say yes to any that is not there afterwards, and that it goes on by itself when the database can write again.
