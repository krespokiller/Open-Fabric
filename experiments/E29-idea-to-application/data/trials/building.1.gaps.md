# Gaps

## Ids in request bodies must be numbers

The brief says ids can be numbers or strings. The engine takes a reference in a JSON body only as a number. In a path, both forms work, so `/flats/5/account` and `/flats/"5"/account` behave the same.

What the service does instead: a body that sends an id as a string, such as `"owner_id": "5"`, is refused with `400 bad_input`. Nothing is written. Clients must send ids as JSON numbers in bodies. Answers always give ids as numbers.

Engine reference: norm §3.1, `ref` is a number in and out.
