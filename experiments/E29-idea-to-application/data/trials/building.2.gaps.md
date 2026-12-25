# Gaps

Things the brief asks for that the engine cannot do exactly, and what the service does instead.

## 1. Ids as strings in a request body

**Brief:** "Ids can be numbers or strings."

**Why:** In a JSON body, a reference to another record (`owner_id`, `tenant_id`, `flat_id`, `person_id`, `vote_id`, `building_id`) must be a JSON number. The engine does not accept a string there, and it can only look a record up by a string if that record has a unique text key, which these records do not have.

**What the service does instead:**
- Paths take the id as text, so `/flats/1/account` works with the id typed as a string or as a number.
- Bodies accept only numbers. `{"owner_id": "1"}` is refused with `400 bad_input`.
- Every id in an answer is a number.

## 2. The role is one word per person, fixed at creation

**Brief:** owners and tenants are people, created with `role` `owner` or `tenant`.

**Why:** The engine gives each person one role, and a role can be used to allow an action. It cannot allow an action because of a flat the person owns, except through the flat's own fields, and it cannot change a role after creation.

**What the service does instead:**
- Everything that depends on owning or renting a flat is checked from the flat itself, not from the role: asking for a repair, the shared-repair rule, casting a vote, the vote's building, and whether a repair is visible. A person who owns one flat and rents another can do all of them.
- The account (`GET /flats/{id}/account`) is limited by role to `owner` and `admin`. So a person created as `tenant` cannot read the account of a flat they own, even though they are its owner. Create owners with role `owner`.
- A person who rents a flat and was created as `owner` can see that flat, but not its owed or credit amounts and not its fees, because the account hides them unless the caller owns the flat.
