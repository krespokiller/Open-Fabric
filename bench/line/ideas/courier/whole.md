# Order: parcel delivery in one city

The client runs a parcel delivery business in Freetown, where the shops send and riders on motorbikes deliver, from a small office with one other person, and rode a motorbike taxi before. Shops ring, a rider is rung, and at night somebody tries to work out from scraps of paper where each parcel is and who holds whose money; it never matches. Shops have to be able to ask for a delivery from their phone, riders to see what they have to do, and the office to know at the end of the day that the cash is all there.

# The people

- The office registers the shops and the riders. Nobody registers themselves. Everybody starts with nothing on their account.
- Each shop has a balance with the business: its money that the business holds. It goes below zero when the shop owes.
- For each rider two figures are kept: what they have earned and have not been paid yet, and the cash of the business that is in their pocket.
- Each person can look at their own figures. The office can look at anybody's.

# Asking for a delivery

- A shop asks for it: which zone it goes to (1, 2 or 3), how many grams it weighs, how much cash to collect from the person who receives it (often nothing), what the shop says the goods are worth, and the name and address of who receives it.
- Delivery costs 2 leones in zone 1, 3 in zone 2 and 4.50 in zone 3.
- Up to 5000 grams there is nothing more to pay. Above that, each started kilo over the five costs 30 cents more.
- Nothing is carried that is heavier than 20000 grams. Exactly 20000 is fine.
- From the eleventh parcel that a shop asks for on the same day, each one costs 10% less. The cancelled ones count towards the ten. The next day starts again.
- The fee is taken from the shop's balance at that moment. A shop may owe up to 50 leones, exactly 50 included; a delivery that would take it further is refused.
- The cash to collect on one parcel is at most 1000 leones, exactly 1000 included.
- Phones lose signal and send things again. The same request sent again by the same shop gives back the first parcel, and nothing more is charged.
- Each parcel gets a secret code of six digits. The shop sees it and passes it on to whoever receives the parcel.

# Riders

- The office gives each parcel to a rider. It may change the rider until the parcel is collected.
- A rider has at most 6 parcels at a time: those given to them, those collected and those on the way back.
- A rider who holds 1000 leones or more of the cash of the business gets no new parcel until they hand some in.
- Only the rider who has the parcel can collect it, deliver it, say that they could not deliver it, or take it back to the shop.
- Riders collect, try, deliver and take back only from 7 in the morning until 8 at night. At 7 sharp yes, at 8 sharp no. The office can do its part at any hour.
- Riders report late when there is no signal, so every step carries the time when it happened, and that is what counts: for the hours, the day and the month. A step dated before the one before it on the same parcel is refused. The same time is fine.

# At the door

- The rider collects the parcel at the shop, goes, and delivers it by typing the code that the person there tells them. A wrong code delivers nothing.
- After 3 wrong codes, that parcel cannot be delivered, not even with the right one, until the office unblocks it. Then there are three tries again.
- Once a parcel is delivered, taken back, cancelled or lost, there is no code to show any more.
- Only the shop that sent the parcel sees the code. The riders and the office never do.
- When the rider cannot deliver, they record a failed attempt. After one, they cannot deliver it or fail it again until the next day.
- After the second failed attempt the parcel is on its way back: it can no longer be delivered, and the rider takes it to the shop and records that it was handed back.

# Cancelling

- A shop cancels its own parcel. If no rider has it yet, it gets the whole fee back.
- Once a rider has been given the parcel, 1 leone is kept and the rest goes back.
- Once the rider has collected it, it cannot be cancelled.

# Money

- Shops pay money in, and the business pays them out. A payout never takes a shop below zero.
- When a parcel with cash is delivered, the rider puts all that cash in their pocket, and the same amount goes to the shop's balance less 2% for the business. The 2% is rounded down to a whole cent.
- When a rider hands cash in at the office, they hold that much less. They cannot hand in more than they hold.
- A rider earns 60% of the fee of each parcel they deliver.
- When a parcel is handed back to the shop, the shop is charged half of its fee again, on top, and the rider earns that amount.
- When a rider is paid their wage, it is never more than they are owed.
- If a share does not come out in whole cents, it is rounded down.
- The office writes down each movement of money. If the same one is sent twice because the line dropped, it counts once.

# Lost parcels

- The office can mark a parcel as lost once it has been collected, also when it is on the way back. The shop gets back the fee and the value it declared for the goods, but for the value never more than 500 leones. The rider earns nothing for it.

# What each one sees

- A shop sees its own parcels. A rider sees the parcels that are theirs now; one that was passed to somebody else they no longer see. The office sees all.
- Riders do not see what the shop pays for the delivery, nor what the goods are worth. They do see the cash to collect.
- Lists start with the parcel asked for last, and can be narrowed to one state: asked for, given to a rider, collected, delivered, on the way back, handed back, cancelled or lost.
- For each parcel it has to be known how many failed attempts it has had and whether it is blocked.

# The month

- For each month the office wants: how many parcels, how many delivered and how many handed back, what the shops have paid for those parcels after what was given back and what was charged for returns, and how much cash was collected on the delivered ones.
- A parcel counts in the month in which it was asked for, for all of that, also when it is delivered later.
- A lost parcel adds nothing to what the shops have paid, because its fee went back. What is given for the value of the goods is not part of that figure and is not taken off it.
- Cancelled parcels are left out altogether.

# Place, money and getting in

- The business is in Freetown, in Sierra Leone. The clock there is Greenwich time the whole year and never changes in summer, so there is only one time for everything.
- It charges in leones. A leone has 100 cents.
- People must not have to invent a password or type a long code to get in. When the office registers somebody, it hands them a personal link, on paper as a square to scan or in a message. They open it once on their phone and stay in, until they say that they want to leave. The personal code inside the link can also be copied in by hand, if the link does not open. The office gets in with its own key, and its computer is shared, so it has to be possible to leave.
- People choose shops and riders by name, not by numbers.
- Before somebody pays or cancels, they have to be told how much is taken or how much they get back. And every refusal has to say why.
