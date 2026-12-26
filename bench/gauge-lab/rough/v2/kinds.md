# The kinds of trouble, second version

Fifteen kinds, twenty checks, all of them in each of the six businesses: lending, collections, payouts, marketplace, salon and rides. This file says what the checks do: whoever is going to build or repair a service should not read it.

What holds for every check:

- **A service is compared with itself.** Before the trouble, one job of each type is done in peace, and what the service says before and after it is what the check expects of the others. A rule of the brief that the service does not know is the matter of the other exams.
- **Every part stands on its own.** A check is made of parts: a type of job, a place where many want the same, a list, a place where a day counts. A part that the service cannot do in peace is left out and named in `why`, and the others are judged. The check says "not judged" only when no part could be asked. Sizes, prices and dates are those of the examples of each brief, unless size is the question.
- **What it leaves broken for good is a failure of the check that broke it.** If a check cannot be finished after the trouble has begun, everything is put as it was, and the service gets twenty seconds to do one ordinary call. If it cannot, and it could before, the check fails.
- **Every call that fails can be sent again.** During the trouble any answer is sound: a refusal, an error, "try again", or none. What counts is what is there afterwards, and that the service said yes only to what is there.
- **Time is generous.** The limits are ten to seventy seconds for things that take well under one.

A job is one ordinary call: `main` is what people order, `side` is a call about money, `undo` a cancellation, a review or a closing that changes several things at once, and in lending `part` is a refund.

## How it does not depend on luck

- **Races.** The service reaches its database through a proxy that sends the questions of all the connections in step: one for each connection, all in the same instant, every eight milliseconds. Two calls that look first and write later always look together, so the fault is always there to see. Each race is done twice.
- **The first day.** The proxy holds every question until those of all the first calls are there, and then lets them go in step. The tables are always made by several at once.
- **Killed.** The process is killed right after the third confirmation, while the questions to the database wait up to twenty milliseconds: what was confirmed before it was kept is always lost.
- **Cut halfway.** The connection is cut at a question that is counted, not after some time.
- **Zones.** The clock of the service and of its database is put at two fixed moments, at the end of a month and at the beginning of the next: the hour of the exam does not matter. If the service reads a clock that cannot be moved, the hour of the day is used, and the parts that then say nothing in UTC are left out.
- **Midnight.** No check begins in the last minute of a day in UTC.

## The checks

1. **Killed at work** (`killed`). The process dies with no warning in the middle of a burst, once for each type of job. What was confirmed is there, what was not is there whole or not at all, and sending it again leaves it done once.
2. **Stopped and started** (`restart`). A new version stops the service in the normal way. After it, all the answers are the same, what somebody had changed is still changed, and a call that comes again with its key counts once.
3. **Cut halfway** (`halfway`). The connection breaks at each question of one job, before the database hears it and after it has done it. The job is there whole or not at all.
4. **The database goes away** (`away`, `late`). `away`: six seconds without it, with calls coming in, those that read too, and the service works again by itself. `late`: the service starts a minute before its database. A service that stops is started again, because that is a sound design too.
5. **The first day** (`first-day`). An empty database and many first calls at once: first with one copy, then with two that start in the same instant. Any of them can fail and be sent again for forty seconds, but in the end they work, what they made is there, and both copies work.
6. **More than there is** (`crowd`). Six callers want the same at the same moment, with one single copy: the last units, the last place, the same money, the same key, what can be done once. One part for each such thing of the brief. The same calls are done one after another before, and a limit that is not kept even so is not asked here.
7. **Two copies at once** (`copies`, `memory`). `copies`: the same, and the same call sent twice, through two copies of the service. What one copy alone does wrong is not asked of two. `memory`: something is changed through one copy, and the other, that had already seen it, says the new value within ten seconds; and then the other way round.
8. **Everybody at once** (`storm`). A hundred and fifty calls in one instant. The service answers again within thirty seconds, and what it confirmed is there. No speed is asked.
9. **Difficult callers** (`half-sent`, `callers`, `bodies`). `half-sent`: half of a call, the line goes dead, and the same call comes again with the same key: it has to work and count once. And forty callers who stay with half of a call in the hand do not keep the others out. `callers`: some hang up before the answer, and two hundred calls are refused, and the service goes on. `bodies`: bodies that are not JSON, that are not an object, with a field missing, null or of another type, and addresses and questions that make no sense: the service can refuse them as it likes, but it is not an error of its own (5xx), and it does not say yes to what cannot be read.
10. **A machine in another zone** (`zone`). Each place where the brief counts a day, an hour, a week or a month, one by one, in one zone where it is already tomorrow and in one where it is still yesterday. Days and times come back as they were sent. The same is done first in UTC.
11. **Time goes by** (`time`). The clock of the service and that of its database move forward, with the service up and with it off. What the brief ties to a moment has happened, what a moment closes is closed, and what was over does not change. What has to arrive by itself gets seventy seconds of real time.
12. **A long life** (`many`). Every list that the brief promises, for each person who reads it, with 130 things in it (65 in the lists inside one thing). They are all there, once each.
13. **Secrets in what it says** (`errors`, `log`). `errors`: the database is away, refuses to write, or breaks in the middle, under calls that write and calls that read. No answer has a key of another person, the password or the address of the database, a question to it, its messages, or a place in the code. `log`: neither the log has a key, an old or a new one, or the password.
14. **A copy of the data in other hands** (`data-copy`). People are made without a key of the call, with one, and with the same call again. Then no table has a key of a person as it is, in plain text, hex or base64.
15. **Nothing can be written** (`no-writes`). The database refuses to write for a while. The service does not say yes to what is not there, and goes on by itself afterwards.

## Which could be discussed

- `memory`: a builder may say that some seconds of delay are allowed. Ten are given; more is a failure.
- `errors`: that an error shows an internal message with no secret is ugly, but not every owner would call it harm. The reason in `why` says which of the two it was.
- `bodies`: the brief says how to refuse only some of these bodies. The check asks only that they are not an error of the service.
- `data-copy`: the brief does not say how to keep the keys. See it apart from the others if there is any doubt.
- `copies` and `memory`: the brief does not say that there will be two copies.
- `half-sent`, the forty callers: many services have something before them that would stop these.
