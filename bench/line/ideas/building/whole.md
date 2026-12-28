# Order: accounts, repairs and votes for buildings of flats

The client runs a small office of three people in Accra that looks after buildings of flats for their owners. He was a plumber first, then the caretaker of a building. Every month each flat is asked for its part of the costs, somebody is sent when a tap leaks or the roof lets water in, and votes are held when the owners have to decide something. Today that is a spreadsheet, the phone and paper. People ring to ask what they owe, repairs get forgotten, and after a vote somebody always says that the count was wrong. The owners have to see their account and vote from their phone, anybody who lives there has to be able to ask for a repair, and the office has to stop chasing papers.

## The buildings and the people

- The office registers the people, owners and tenants, and enters each building with all its flats. Nobody registers themselves.
- Each flat has one owner, and one person can own several. It can have a tenant or nobody.
- Each flat has its share of the building, in thousandths. A big one has 125, for example. All the shares of a building together make exactly 1,000. If they make more or less, the building is not taken.
- A person is the tenant of one flat at a time, never of two.
- The office writes down when a flat changes owner or tenant. A flat that owes money cannot change owner until it owes nothing.
- It cannot change owner either while there is a vote open in its building. It waits until the vote has closed.
- When a tenant leaves, the repairs that they had asked for in that flat and that nobody has answered yet are cancelled by themselves. The others go on.

## What each flat pays

- Each building has a budget for each year, and each flat pays its share of it in twelve monthly fees. If the budget is 12,000 dollars, a flat with 125 pays 1,500 in the year, 125 a month.
- The part of the flat for the whole year is rounded to the nearest cent, and half a cent goes up.
- Then it is split in twelve. All the months are the same, in whole cents, and the cents left over go in December.
- The fee of a month has to be paid from day 1 of that month. Before that day the flat does not owe it.
- Sometimes the budget is entered late, with the year half gone or even over. It charges the twelve months just the same, those that have passed too.
- There is one budget for each building and year. A second one is refused; it does not replace the first and it is not added to it.
- The account of a flat shows all its fees, those of the months to come too, from the oldest to the newest, and how much of each is paid. It also shows what the flat owes today and what it has in its favour. The owner of the flat sees it, and the office. The tenant does not.

## Payments

- People pay at the bank, and the payment is written down with its day. That day can be in the past, because the office learns of it later, but never in the future.
- The money always covers the oldest fees of the flat first. If it is not enough for one, it covers a part.
- If there is money left and the flat owes nothing, it waits in its favour. When the next fee has to be paid, it is covered from there by itself.
- The program of the bank sends the payments, and sometimes it sends the same one twice. It counts once: it gets the first answer again and nothing more is written. If it says that it is the same one and what is inside is different, it is refused.
- Sometimes the bank takes a payment back, and then the office cancels it. That can be done until 60 days after the day of the payment, day 60 included. Later, no.
- When a payment is cancelled, the account is as if that money had never arrived. Everything is worked out again without it.
- Cancelling one that was already cancelled is no mistake: nothing changes, and it is shown as it is.

## Repairs

- There are two kinds: inside a flat, like a tap, and in what belongs to everybody, like the stairs or the roof.
- The owner and the tenant of a flat can ask for one inside it. For what belongs to everybody, only the owners can ask, not the tenants.
- One person can have 3 repairs waiting for the answer of the office, adding up all their flats. The fourth is refused.
- If a flat has three or more fees that should be paid already and are not paid completely, no repairs are done inside it, and they cannot be asked for. For what belongs to everybody its owner still can ask.
- The office says yes or no to each one. To say no, it has to write why, always. A note can be written in the other steps too, and the last one is what people see.
- When a repair is done, the office writes that down with what it cost. Only one that had been accepted can be done.
- Whoever asked for a repair can cancel it, and nobody else, and only while it has not been answered. After the office has said yes or no, not any more.
- What a repair inside a flat costs is charged to that flat, as one more fee in the month when it is marked as done. It goes after the monthly fee of that month. One in what belongs to everybody is charged to nobody apart: it is in the budget already.

## Who sees the repairs

- The office sees all of them, and each person those that they asked for.
- Those of what belongs to everybody are seen by all the owners and all the tenants of the building.
- The owner of a flat, the one who owns it now, also sees all the repairs inside it, whoever asked for them, the tenant for example.
- The newest goes first.

## Votes

- When the owners of a building have to decide something, the office writes the question and says until when they can vote. It is a moment still to come, at most 30 days later. Exactly 30 is fine. When it arrives, the vote closes by itself.
- Only the owners of that building vote, yes or no. The vote of each one weighs what their flats weigh: the shares of all the flats that they own in the building, added up.
- They can change their mind while it is open. The last thing that they said is what counts.
- An owner with any flat in that building that owes money at that moment cannot vote.
- While it is open, only the office sees how many there are for yes and for no. The owners do not, so that nobody waits to see how it goes. When it has closed, they see it.
- If yes has more, it passes. If they are equal, it does not.
- It does not pass either if fewer than half of the owners of the building have voted. Here people are counted, not shares: somebody with three flats is one person. Exactly half is enough.

## The place, the money and how people get in

- The office is in Accra, in Ghana. The clock there is Greenwich time the whole year and never changes in summer, so there is only one time for everything. A day begins and ends at midnight there.
- In these buildings everything is charged in United States dollars, with cents.
- Nobody should have to invent a password or to type a long code. When the office registers somebody, it sends them a personal link in a message. They open it once on their phone and stay in, until they say that they want to leave. The personal code that goes inside the link can also be copied in by hand, for when the link does not open. The office gets in with its own key, and on a shared computer it has to be possible to leave.
- People choose by name: the building, and the flat, which is 2B or whatever it is. Nobody knows any other number.
- Before an owner votes, they are shown how much their vote weighs. When something is refused, the reason is said, and that they can ring the office if the office can solve it.
