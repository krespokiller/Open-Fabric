1. When a repair is done with a cost, does that cost go onto anyone's account? If so, is a flat repair charged to that flat's owner, is a shared repair split among the flats by share, or is it paid from the building's budget?
2. In a vote, does each owner get one vote, one vote per flat owned, or votes weighted by the flat's share?
3. In a vote, does each owner count once, or is each owner's vote weighted by the share of their flats in the building? If an owner has several flats, do they get one vote or one per flat?
4. In a vote, does each owner count once, once per flat owned, or by the flat's share in thousandths?
5. Does "yes won" mean more yes than no among the votes cast, or must a minimum part of the owners take part before a vote can pass?
6. When a repair is marked done with a cost, should that cost be charged to the accounts of the flats? For a flat repair, to that flat. For a shared repair, split across all flats by share? Or is the cost only recorded?
7. What does "yes won" mean: more yes than no among the votes cast, or a required majority, a minimum turnout (quorum), or a majority of all owners rather than of those who voted?
8. When a repair is done with a cost, who pays it: is it added to the flats' accounts (and if so, split how), paid from the budget, or only recorded?
9. When a payment comes in, which fee does it cover first: the oldest unpaid fee, or the fee of its date? Does the payment date limit which fees it may cover, or does it only set the 60-day cancellation window?
10. When a payment comes in, which due fee does it cover first: the oldest unpaid fee, or some other order? What should `paid_minor` show for a fee that is only partly covered?
11. When a payment comes in, which unpaid fee does it cover first: the oldest one? If a payment dated in an earlier month is recorded after later fees were already covered by credit, does it take those fees over?
12. What exactly counts as a flat "owing money": owed_minor above zero, or something else? Is it checked only at the moment of the owner change or ballot, or also at other times?
13. Must the shares of a building add up to exactly 1000? If they do not, or if the flats together do not pay the whole budget, what should happen?
14. Is a cancellation refused if it would make the flat owe money, and when it covers fees that were paid by it, do those fees become owed again?
15. When the owner of a flat changes, does the flat's credit stay with the flat for the new owner, or does it go back to the previous owner? Should the new owner see the flat's full history from before they bought it?
16. When a flat changes owner while it has credit, does the credit stay with the flat for the new owner, go to the old owner, or get refunded?
17. When a flat's owner changes, what happens to its credit: does it stay with the flat for the new owner, go back to the old owner, or something else?
18. Must the shares of a building add up to exactly 1000? What happens if they do not? Can flats be added or removed, or their share changed, after the building and its budgets exist?
19. Can a payment be cancelled when the money it covered has already been used by fees that are now due, leaving the flat owing money again? If so, should the office be warned or blocked?
20. When a budget is entered late, should its past months' fees make the flat owe at once (which blocks an owner change and voting)? If the owner changed since that month, who owes it?
21. If a budget was entered wrongly, how is it corrected, given that a second budget for the same year is refused? Can the total be changed, or the budget removed?
22. If a budget was entered with a wrong total, how is it corrected, since a second budget for the same year is refused? Who may do it, and do fees already charged change?
23. May the tenant of a flat be changed while the flat owes money, or while a vote is open in its building?
24. How far back or forward may a budget year be entered? Is there any limit?
25. Besides the moves listed, may the office move a repair from `accepted` back to `rejected`, move `asked` straight to `done`, or cancel a repair it has accepted? Can a `done` repair be reopened?
26. Must the shares of all flats in a building add up to exactly 1000, and what happens if they do not?
27. Can an owner change their vote while the vote is open? Can they vote only once per vote?
28. Must the office give a `note` with every status change, or only with a rejection?
29. Can one person hold more than one role: own several flats and also rent one, or rent several flats?
30. If an owner has cast a ballot and then starts owing money before the vote closes, does the ballot still count?
31. Can the cost of a repair be corrected after it is `done`? Can the cost be zero?
32. Can an owner change a ballot before the vote closes, and can they vote more than once?
33. Can the office close a vote before its closes_at, or cancel an open vote? Is there a minimum length for a vote?
34. Should a tenant see the repairs inside their flat that the owner asked for?
35. Who may vote: the owners when the vote is opened, or the owners when they vote (for example, someone who buys a flat while the vote is open)?
36. Can more than one vote be open in the same building at the same time?
37. When a tenant moves out, what happens to that tenant's open repairs: may they still cancel them, do they still count toward their limit of three, and does the new tenant see them?
38. Can the office reverse a repair's status, for example reject an accepted repair, accept a rejected one, or change a done repair?
39. If the bank takes back only part of a payment, should the office be able to cancel just that part, or only the whole payment?
40. Can one person be both an owner and a tenant? Can a tenant rent several flats? May a person with the role `tenant` be entered as an owner, or the reverse?
41. Who sees a repair after the owner or the tenant of its flat changes: does a new owner see repairs asked before, does a new tenant, and does a tenant see the repairs the owner asked for inside the flat?
42. Besides asked to accepted or rejected, and accepted to done, which status changes are allowed? For example, can the office go from asked straight to done, go from accepted back to asked, or change a rejected or done repair later?
43. Should an owner or tenant who owes money still be allowed to ask for repairs, or should debt block repairs as it blocks voting?
44. Does a repair asked by someone who has since sold or left the flat still count toward their limit of 3 asked repairs?
45. Must a repair marked done always have a cost? Can the cost be zero, and can the office correct it after the repair is done?
46. Can the office close or cancel a vote before its closing time? Can more than one vote be open in the same building at once?
47. Can a payment amount be zero or negative, or is there a maximum amount?
48. For a shared repair, which flat is the flat_id: the flat of the owner who asks, and must that owner own it? Or is the flat_id not used for shared repairs?
49. Can an owner change their ballot before the vote closes? Should the office see which owner voted which way, or only the totals?
50. Must a note be given on every status change, or only when a repair is rejected?
51. When a tenant moves out, or the flat gets a different tenant, what happens to the repairs the old tenant asked for that are still asked? Can the tenant of a flat be changed while the flat owes money?
52. A ballot is checked for debt when it is cast. If that owner's flat falls into debt later, or the owner sells the flat, does the ballot still count?
53. When a repair is marked done, is a cost required, can it be zero, and can it be corrected later?
54. Can one person be the owner of one flat and the tenant of another? Must an owner_id always be a person created with the role owner, and a tenant_id always a person created with the role tenant?
55. How far back may a payment's `date` be? Can an amount be zero or negative? Does a payment dated before a fee's due date cover that fee, or only fees due after its date?
56. Can more than one vote be open in the same building at the same time?
57. Does the limit of 3 repairs in asked count across all the flats a person owns or rents? Does a repair that is accepted, rejected or cancelled free up its place?
58. Can the flats, their shares, or their owners and tenants of a building be changed after it is created? For example, can a flat be added or removed, or a share corrected?
59. Is there a limit on how far back or forward in time a budget year can be entered?
60. Must every status change carry a note, or only a rejection? Should a note be kept on the repair history, or only the last one shown?
