# Lantern Duel: what we want for the first version

We are a studio of five. Lantern Duel is a quick puzzle duel: two players, 90 seconds, each on their own board, linking lanterns of the same colour and dirtying the rival's board. It is played in the browser, on computer and phone, with nothing to install. People should play it at a bus stop, with one thumb.

## The rules of a duel

The board is 7 lanterns wide and 8 high, in five colours. The player drags a finger or the mouse through neighbouring lanterns of the same colour, diagonals included, and lets go. A chain of three or more clears; a shorter one does nothing and costs nothing. Going back over the previous lantern undoes the last step. The lanterns above fall, and new ones come in from the top. Both players start with the same board and receive the same sequence of new lanterns in each column.

Points: a chain of 3 gives 30, of 4 gives 50, of 5 gives 80, of 6 gives 120, and each lantern beyond the sixth adds 50.

Long chains send ash to the rival: 2 pieces for a chain of 6, 3 for a chain of 7, 4 for 8 or more. Ash covers random lanterns on the rival's board, which cannot be linked until a chain clears right next to them. A board never holds more than 10 ashes; the rest is lost. Ash never lands on a lantern that the rival has in the chain being drawn at that moment.

If a board has no possible chain left, it shuffles itself within a second, without penalty.

A duel starts with a 3-second countdown, the same for both. At 90 seconds it ends: a chain released before the end counts, one still being drawn does not. More points wins. If tied, the longest single chain wins; if that ties too, it is a draw. If both release at the same instant, both chains count and both send their ash.

The score that counts is worked out on our side from the moves, never sent by a player's device. An impossible move is ignored.

## Finding a rival

**Ranked duel.** Everyone starts with a rating of 1,000. We look for a rival within 100 points and widen by 50 every 5 seconds, up to 400. After 30 seconds without a rival, we offer to keep waiting or play the practice bot. The bot is always labelled as such and never changes the rating. The same two players cannot meet in ranked more than 3 times in a day.

A duel moves the rating between 8 and 32 points, more when the result is a surprise, and what one wins the other loses. Nobody goes below 800; at that floor the loser loses only what is left and the winner still gains in full. A draw between players less than 50 points apart changes nothing.

Leagues: Bronze up to 1,099, Silver from 1,100, Gold from 1,300, Platinum from 1,500, Diamond from 1,700.

**Friend duel.** One player creates a 6-character code or shares a link. It lasts 10 minutes and works once. If two people use it at once, the first gets in and the other reads that the duel is full. Friend duels do not change the rating.

After a duel, a rematch starts if both accept within 10 seconds. A ranked rematch counts towards the daily 3.

## The daily board

Every day at 00:00 UTC there is a new board, the same for everyone: 25 chains, no clock, no rival. Each player has one attempt that counts. It can be continued later that day, on another device too. At midnight an unfinished attempt closes with the points it has. A streak counts the days finished in a row; missing one sets it to zero.

## Seasons and progress

A season lasts 28 days and ends on a Monday at 00:00 UTC. A duel that began before the end counts for the old season. At the change each rating moves halfway towards 1,000, and the player keeps a badge of the highest league reached.

A win gives 100 experience, a draw 60, a loss 40 and a finished daily board 80. Going from level N to the next takes 200 plus 50 × N. The top level is 50. Each level gives 50 coins, and each ranked win gives 10, for the first 10 wins of the day. Friend duels and the bot give neither experience nor coins.

## Accounts

Anyone can play as a guest straight away, including ranked. A guest can later register with email, Google or Apple and keeps everything. A guest who has not played for 90 days is deleted. If the email already has an account, the player chooses to enter that account and is told that the guest's progress will be lost; we never mix two accounts.

The public name has 3 to 16 letters or numbers, is unique without regard to capitals, goes through a list of forbidden words and can change once every 30 days. We ask for the year of birth at registration. Under 13 can only play as a guest, and under 16 cannot buy.

A player can be in only one duel at a time. Opening the game on a second device moves the duel there, and the first says so.

A registered player can delete their account from the settings. For 14 days they can sign in and recover it; then it is erased, and old rivals see "Former player".

## What can be bought

Only looks: lantern sets, board backgrounds and emotes. Nothing sold gives an advantage; no surprise boxes. Items cost between 300 and 1,500 coins. Coins are earned by playing or bought in three packs: 500 for €1.99, 1,400 for €4.99 and 3,000 for €9.99, tax included.

Buying needs a registered account. The limit is €100 per account per calendar month. Coins arrive only when the payment is confirmed; until then the pack shows as "pending". A double tap or a repeated payment notice never charges or delivers twice. If two devices spend the same coins at once, only one purchase goes through. An owned item cannot be bought again.

A pack can be refunded within 14 days if none of its coins have been spent. If the bank takes the money back, we remove the coins even if the balance goes negative; the player keeps the items.

## Behaviour between players

There is no chat. In a duel each player can send one of 6 emotes, one every 3 seconds at most, and can mute the rival's. From the result or a profile, a player can report another (offensive name, cheating, abandoning) or block them; blocked players are never matched.

Our support person can see an account, its duels and purchases, force a name change, and suspend for 1, 7 or 30 days. Only an administrator can ban for good, give coins, refund, or change shop items and prices. Each of these actions records who did it, when and why. A suspended player can sign in and see the reason and the end date, but cannot play against people.

## The screens

- **Home:** a big "Play" button, the daily board with the time left, friend duel, level, league, coins and streak.
- **Searching:** seconds waited, the current range and a cancel button. Cancel works until a rival is found.
- **Duel:** the player's board large; above it the clock, both scores, the rival's name and league, and a small live view of the rival's board. While dragging, a line joins the lanterns and shows the points the chain will give. Emotes sit below, away from the thumb's path. Leaving asks for confirmation, because it counts as a loss.
- **Result:** win, loss or draw, both scores, longest chains, rating before and after, experience and coins earned; rematch, new duel and home.
- **Daily board:** the board, chains left, score and, at the end, the player's position and a result to share that does not reveal the board.
- **Leaderboards:** season and daily, top 100, always with the player's own position. Ties go to whoever got there first.
- **Profile:** name, badges, wins and losses, best chain, and the last 20 duels.
- **Shop:** items with a preview on a real board, their price, what is owned and equipped, and coin packs. If coins are short, it says how many are missing.
- **Settings:** sound, music, vibration, reduced motion, high contrast, left-handed layout, language (English and Spanish), account.

The first time, a 40-second tutorial teaches linking, long chains and ash with real moves; it can be skipped and repeated.

## How it should feel

A lantern lights under the finger at once, with a note that rises with each link. Clearing gives a soft burst and, on phones that allow it, a short vibration. Ash arrives with a dull thud and a half-second warning at the board's edge. In the last 10 seconds the clock turns red and ticks. The player's own board never waits for the network.

On a normal phone from four years ago it must run at a steady 60 frames per second. The first visit is playable in under 4 seconds on 4G. The rival's board may lag by half a second at most on a normal connection.

It is designed for a phone held upright, from 360 pixels wide, with one hand; dragging must never scroll or reload the page. It works in the two latest versions of Chrome, Safari, Firefox and Edge.

Each colour also has its own symbol, so the game can be played without telling colours apart. The whole game, the board included, can be played with a keyboard: arrows to move, space to link, enter to release. Menus, shop and results work with a screen reader. Reduced motion removes shakes and bursts. No important signal is given by sound alone.

## When the connection drops

If a player drops during a duel, the clock keeps running for both. They see "Reconnecting" and their board is locked. If they return within 15 seconds they continue with the board, score and ash as they are; if not, they lose. The rival sees the countdown and plays on. If both are gone for 15 seconds, the duel is void and nothing changes. If the failure is ours, it is also void.

Leaving or dropping out of 3 ranked duels in 24 hours blocks ranked for 10 minutes. On the daily board, a lost connection loses no finished chain.

## Not in this version

Team play, tournaments, chat, advertising, season passes and shop apps for iOS or Android. We expect about 2,000 players at once.
