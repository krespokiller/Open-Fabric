# How everything that leaves this workshop behaves

The order says how the business works. This says how the software behaves, in what the client will not think of saying. If the order or the annex say something different, they win. Nothing here is a rule of the business: do not take from here any limit, price or permission.

**The same thing twice.** People press twice, and networks send again. Doing again what is already done never does it twice, never charges twice and never fails as if something were broken: it answers with what there is. If the caller gives a key or a reference to recognise the repetition, the same key with the same content gives back the first answer, and the same key with other content is refused. Finishing, cancelling or approving something that is already so changes nothing.

**Two at the same moment.** Whatever checks and then writes (a place that is free, a balance that is enough, a limit that is not reached) does both in one transaction that holds what it reads, or leaves it to a constraint of the database. With twenty requests at once for the last place, one gets it and nineteen are told that it is taken.

**All or nothing.** An action that touches several things leaves them all done or none. When something ends or changes, go through everything that hangs from it: what was held is let go, what was waiting is looked at again, the money that has to come back comes back, once.

**Money** is counted in whole cents, never in decimals of the machine. Every movement is written down and never changed: a mistake is put right with another movement. The balance is always the sum of its movements. When a part is taken of an amount, it is rounded once, at the end, half a cent up, and the parts add up to the whole.

**Time** is kept in UTC and compared with the hour of the server, never with the one that the caller says. "Until" a moment includes it only if the order says so; choose, write it down and do the same everywhere. What depends on time is right when somebody looks, although no clock has passed by to change it.

**Who.** Without a good key, 401. With a good key and without the right to, 403. What belongs to somebody else and the caller may not know of answers as what does not exist, 404, the same in a list, in a detail and in an error. The server decides it in every address, and never only the screen. Nobody can give themselves a right, or act as another, by what they write in the body.

**What comes in** is looked at before anything is touched: type, length, range, impossible dates, text of only spaces, negative or enormous numbers, fields that are missing. The answer says which field and why, and it is a 4xx. No content brings out a 500. What is good but breaks a rule of the business is told apart from what is badly written.

**What goes out.** A list has an order that a person would expect and that does not change between two equal requests: what is to come, the nearest first; what has happened, the latest first; the number decides ties. An empty list is a list. A thing has the same shape in a list, in its detail and just after it is made. Keys and other secrets come out once, when they are made, and never again. An error never tells what is inside.

**Before finishing,** start the finished project against an empty database and go through the order line by line, trying each one through the addresses: once as it should be, once by somebody who may not, once twice in a row, and once just at each side of its limit. Then write `DECISIONS.md`: what the order did not say and you had to decide, one plain sentence for each, in words that the client would understand, beginning with what is allowed because nobody forbade it.
