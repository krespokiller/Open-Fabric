1. When a repair is done with a cost, does that cost go onto anyone's account? If so, is a flat repair charged to that flat's owner, is a shared repair split among the flats by share, or is it paid from the building's budget?
Answer: For a repair inside a flat, the cost becomes one more fee of that flat, for the month in which we mark it as done and after the monthly fee. A `shared` repair charges nothing to anybody.

2. In a vote, does each owner get one vote, one vote per flat owned, or votes weighted by the flat's share?
Answer: The ballot of an owner weighs the sum of the `share` of all the flats they own in the building, so `yes` and `no` are sums of shares.

3. In a vote, does each owner count once, or is each owner's vote weighted by the share of their flats in the building? If an owner has several flats, do they get one vote or one per flat?
Answer: The ballot of an owner weighs the sum of the `share` of all the flats they own in the building, so `yes` and `no` are sums of shares.

4. In a vote, does each owner count once, once per flat owned, or by the flat's share in thousandths?
Answer: The ballot of an owner weighs the sum of the `share` of all the flats they own in the building, so `yes` and `no` are sums of shares.

5. Does "yes won" mean more yes than no among the votes cast, or must a minimum part of the owners take part before a vote can pass?
Answer: More yes than no among the votes cast, and a tie is `failed`. There is a minimum: if fewer than half of the people who own a flat in the building have voted, the result is `failed`; each person counts once, and exactly half is enough.

6. When a repair is marked done with a cost, should that cost be charged to the accounts of the flats? For a flat repair, to that flat. For a shared repair, split across all flats by share? Or is the cost only recorded?
Answer: For a repair inside a flat, the cost becomes one more fee of that flat, for the month in which we mark it as done and after the monthly fee. A `shared` repair charges nothing to anybody.

7. What does "yes won" mean: more yes than no among the votes cast, or a required majority, a minimum turnout (quorum), or a majority of all owners rather than of those who voted?
Answer: More yes than no among the votes cast, and a tie is `failed`. There is a minimum turnout: if fewer than half of the people who own a flat in the building have voted, the result is `failed`; each person counts once, and exactly half is enough.

8. When a repair is done with a cost, who pays it: is it added to the flats' accounts (and if so, split how), paid from the budget, or only recorded?
Answer: For a repair inside a flat, the cost becomes one more fee of that flat, for the month in which we mark it as done and after the monthly fee. A `shared` repair charges nothing to anybody.

9. When a payment comes in, which fee does it cover first: the oldest unpaid fee, or the fee of its date? Does the payment date limit which fees it may cover, or does it only set the 60-day cancellation window?
Answer: Always the oldest ones first, and a fee can be covered in part. The date does not limit which fees it covers; it cannot be in the future, and the 60 days to cancel count from it.

10. When a payment comes in, which due fee does it cover first: the oldest unpaid fee, or some other order? What should `paid_minor` show for a fee that is only partly covered?
Answer: Always the oldest ones first, and a fee can be covered in part. `paid_minor` shows the part that is covered.

11. When a payment comes in, which unpaid fee does it cover first: the oldest one? If a payment dated in an earlier month is recorded after later fees were already covered by credit, does it take those fees over?
Answer: Always the oldest ones first, and a fee can be covered in part. The date of the payment does not change that.

12. What exactly counts as a flat "owing money": owed_minor above zero, or something else? Is it checked only at the moment of the owner change or ballot, or also at other times?
Answer: Yes, `owed_minor` above zero, which is what is missing to cover the fees that are due. We look at it at the moment of the owner change and at the moment of voting; about other times, nothing that I can think of now.

13. Must the shares of a building add up to exactly 1000? If they do not, or if the flats together do not pay the whole budget, what should happen?
Answer: Exactly 1000. A building whose flats add up to more or less is refused. The part of each flat is rounded to the nearest cent, with half a cent up; if that leaves the total a few cents off the budget, I do not mind. Do what is usual.

14. Is a cancellation refused if it would make the flat owe money, and when it covers fees that were paid by it, do those fees become owed again?
Answer: It is not refused for that. The account is then as if that money had never arrived, so those fees are owed again.

15. When the owner of a flat changes, does the flat's credit stay with the flat for the new owner, or does it go back to the previous owner? Should the new owner see the flat's full history from before they bought it?
Answer: The account belongs to the flat, so the credit stays with the flat and covers its later fees. Yes, the owner of the flat sees its account, and that holds all the fees of the flat.

16. When a flat changes owner while it has credit, does the credit stay with the flat for the new owner, go to the old owner, or get refunded?
Answer: The account belongs to the flat, so the credit stays with the flat and covers its later fees.

17. When a flat's owner changes, what happens to its credit: does it stay with the flat for the new owner, go back to the old owner, or something else?
Answer: The account belongs to the flat, so the credit stays with the flat and covers its later fees.

18. Must the shares of a building add up to exactly 1000? What happens if they do not? Can flats be added or removed, or their share changed, after the building and its budgets exist?
Answer: Exactly 1000. A building whose flats add up to more or less is refused. We create a building with all its flats, and after that we only change who owns or rents them.

19. Can a payment be cancelled when the money it covered has already been used by fees that are now due, leaving the flat owing money again? If so, should the office be warned or blocked?
Answer: Yes, until 60 days after its `date`, and the account is then as if that money had never arrived. About warning the office, I do not mind. Do what is usual.

20. When a budget is entered late, should its past months' fees make the flat owe at once (which blocks an owner change and voting)? If the owner changed since that month, who owes it?
Answer: Yes, the months that have passed are due at once, so the flat owes them and that blocks both things. The account belongs to the flat, so the flat owes it even if the owner has changed.
