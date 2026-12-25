# The norm of the engine, version 1.1

This text defines a server, the **engine**. It reads one JSON document, the **order sheet**, and serves the HTTP API of the business that the sheet describes, with its data in PostgreSQL 16. Two engines that obey this text give the same answer to the same calls.

Version 1.1 adds four abilities to version 1.0; what is new is marked **(1.1)**, and `changes.md` lists it. A sheet with `"norm": 1` is a sheet of version 1.0: for it nothing marked (1.1) exists, every key, function, name and reason marked so is refused as version 1.0 refuses what it does not know, and the answers are those of version 1.0. A sheet that uses any of them has `"norm": "1.1"`.

## 0. How to read this text

- What a client can see (status, body, state) is binding. A database object is binding only where the text says "must"; elsewhere it is the recommended way.
- **Refuse** a call: answer with an error and leave nothing changed (§7). **Refuse** a sheet: do not start (§6.2). A refusal has a *reason*, written `like_this`.
- **Load `code`** after a rule means: a sheet that breaks the rule is refused with that code.
- `T.f` is field `f` of type `T`. "Order of id" is ascending. "Code point order" compares names as sequences of Unicode code points.
- *Target*: the record that an action creates or changes. *Move*: a change of the value of a Lifecycle field. *Entry*: one element of a list of a mechanism.
- Where the sheet gives a list of entries, "order of the sheet" is the order of that JSON array. The order of the keys of a JSON object never has a meaning.
- The files `norm.schema.json` and `examples/*.json` are part of the norm. If the text and the schema differ, the schema decides which keys and JSON types are accepted, and the text decides the rest.

## 1. The process

### 1.1 Environment

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | `postgres://…` URL. Required |
| `PORT` | TCP port, 1–65535. Default `8080`. The engine listens on all interfaces, plain HTTP/1.1 |
| `ORDER_FILE` | path of the sheet. Default `./order.json` |
| the name in `actor.admin_key` | the key of the back office, 16 to 200 characters from `!` to `~`. Required if the sheet has `actor` |
| `ENGINE_TEST_CLOCK` | `on` starts the engine in test mode (§4.4). Not set or empty: normal mode. Any other value: exit 2 |

A missing or malformed variable of this table is load `sheet_env`. An engine may have other variables if it works without them.

### 1.2 Start

1. Read and check the sheet (§6.2). If it is refused: print the faults on standard error, exit with code 2. The database is not touched and the port is not opened.
2. Connect to the database, trying again for up to 30 seconds. If it cannot, exit with code 4.
3. Take an advisory lock, so that two engines that start at once go one after the other. Everything the engine creates is in the PostgreSQL schema `engine`.
4. If the schema `engine` does not exist, create it with all tables, and store the sheet in it.
5. If it exists, compare the stored sheet with the present one as JSON values (order of keys and white space do not count, numbers compare by value). Equal: go on with the data as it is. Different, or the schema `engine` was not made by this program: exit with code 3 and change nothing. The engine never migrates. **(1.1)** An engine of version 1.1 starts on a database made by the engine of version 1.0 of the same team with an equal sheet, and may add to its own internal tables for that; it changes no data of the business. `norm` is part of the comparison: changing it from `1` to `"1.1"` on a database that has data is a different sheet.
6. Open the port. Several engine processes can serve one database at the same time, so no process may keep data of the business in memory between calls.

### 1.3 Health and stop

`GET /health` needs no key and is not part of the sheet. If `SELECT 1` answers within 2 seconds: 200 `{"status":"ok"}`. If not: 503 `{"status":"down"}`.

On SIGTERM or SIGINT the engine stops accepting connections, finishes the calls in progress for up to 10 seconds, and exits with code 0.

### 1.4 Limits of a request

| Limit | Result |
| --- | --- |
| body over 1 048 576 bytes | `too_large` |
| path with query over 8 192 bytes | `bad_request` |
| the request does not arrive whole within 10 seconds | the connection is closed |
| the call is not finished 10 seconds after it arrived | `busy`, nothing changed |

`Content-Type` of the request is not looked at. Every answer with a body has `Content-Type: application/json; charset=utf-8`.

## 2. Routes

A route is a method and a path. Actions use `POST`, `PUT`, `PATCH` or `DELETE`; Views use `GET`. A path begins with `/` and has segments separated by `/`; a segment is literal text (letters, digits, `-`, `_`, `.`, `~`, `:`) or one parameter `{name}`, never both. `/` alone is a legal path.

The path of a request is cut at `?`, split at each `/`, and then each segment is percent-decoded. An invalid percent sequence, or bytes that are not UTF-8 after decoding: `bad_request`. Literal segments match exactly, with capitals. A final `/` is an empty segment, and an empty segment matches nothing, except that the path `/` matches the route `/`. When several routes match, the one that has a literal in the first segment where they differ is taken.

No route has this path: `no_route`. The path exists only with other methods: `no_method`. Two routes with the same method that are equal after replacing each parameter by `{}`, or a route with the path `/health`: load `bad_route`.

A query string is read only by Views; Actions ignore it. In a query, `+` is a space, and names and values are percent-decoded as above. The body of a `GET` is ignored.

## 3. Values

### 3.1 Types and their JSON form

| Type | JSON, in and out | Legal values |
| --- | --- | --- |
| `int`, `money` | number | whole, from −9007199254740991 to 9007199254740991. `money` is `int` with another name: they mix freely. It means whole cents |
| `decimal` | number | up to 12 digits before the point and 6 after |
| `bool` | `true`, `false` | |
| `text` | string | §3.3 |
| `choice` | string | one of `options`, exactly. Its rank is its position in `options` |
| `choices` | array of strings | a set of `options`. A repeated word counts once. It is given back in order of rank |
| `day` | `"2027-03-28"` | a day that exists, 1900-01-01 to 2999-12-31 |
| `time` | `"2027-03-28T09:00:00Z"` | §4.1 |
| `month` | `"2027-03"` | 1900-01 to 2999-12 |
| `duration` | `"90min"` | in: whole number without sign and without zeros on the left, up to 999999999, then `min`, `h`, `d`, `w`, `mo` or `y`. Out: the same text; a computed negative one begins with `-` |
| `ref` to a type | number | the `id` of the record, 1 to 9007199254740991 |
| `list` | array of objects | §9.1 |
| `list` with `of` **(1.1)** | array of plain values | only in the input of an action, §9.4 |

- `null` stands for "no value" in every type except `list`, which is never `null` (it can be empty).
- **Numbers in.** A number with an exponent is wrong for every type. For `int`, `money` and `ref` a fraction is accepted only if all its digits are 0 (`5.0` is 5). For `decimal`, zeros at the right end of the fraction do not count as digits. `-0` is 0. The engine reads the digits themselves; it never goes through floating point.
- **Numbers out.** Whole numbers without point. Decimals without exponent and without zeros at the right end (`0.5`, `12`). Never `-0`.
- A string where a number is expected is wrong, and the reverse (`"5"` is not 5, `1` is not `true`).
- **In a path or a query** every value arrives as text: `int`, `money` as `-?(0|[1-9][0-9]*)`, `decimal` as the same with an optional `.` and digits, `ref` as `[1-9][0-9]{0,15}`, `bool` as `true` or `false`, the others as the content of their JSON string. `choices` and `list`, also a list of values, cannot be used there (load `bad_type`). An empty value in a query is the empty text for `text` and wrong for the other types.

### 3.2 JSON

A body is wrong (`bad_json`) if it is not valid UTF-8, begins with a byte order mark, is not one JSON value by RFC 8259, has the same key twice in one object at any depth (keys compared after resolving escapes), has the escape or the character U+0000 or an escaped surrogate without its pair in any string or key, or nests deeper than 32. A body of zero bytes is `{}`. A valid body that is not an object is `bad_input`.

Numbers of any length are valid JSON; they become `bad_input` only when a declared field gets them. In answers `null` is written, never left out.

### 3.3 Text

- Length is counted in Unicode code points, after cleaning. Default limits: 0 to 10 000. A required text can be empty unless the sheet gives a minimum.
- `clean` steps run always in this order, whatever the order in the sheet: `trim` (removes characters with the Unicode property White_Space from both ends), `upper`, `lower` (each code point is replaced by its full Unicode mapping if that is exactly one code point, else kept; no context rules), `no_spaces` (removes every White_Space character), `digits_only` (keeps only `0`–`9`).
- No Unicode normalisation. Two texts are equal if their code points are equal. U+0000 in a path or a query: `bad_request`. Other control characters are ordinary characters.
- **Sorting** of text uses the PostgreSQL ICU collation of locale `<language of the sheet>-u-ks-level2` (capitals do not count, accents do). A language that ICU does not know sorts by its root order. Texts that this order calls equal are a tie. Only sorting uses it, never `=` or a Unique key.

### 3.4 Exact numbers

All arithmetic is exact, on fractions of integers of any size. Nothing is rounded except:
- the `round` steps of a Calculation;
- a value stored in a `decimal` field or given back as `decimal`, which is rounded half_up to 6 digits after the point. A live field of type `decimal` has its rounded value also inside expressions.

A `decimal` cannot be stored where `int` or `money` is expected (load `bad_type`); a Calculation, whose last step is a `round`, is the only way from one to the other.

Rounding: `half_up` to the nearest, halves away from zero; `half_even` to the nearest, halves to the even multiple; `up` away from zero; `down` toward zero. So −2.5 gives −3, −2, −3, −2.

**Overflow** (`overflow`): a value that is stored, given back, or is the result of a Calculation, Rate table or Tally and is outside the legal values of its type; a `day`, `time` or `month` outside its range at any point of an expression; the argument of `minutes`, `hours`, `days`, `months` beyond ±999999999. Intermediate numbers have no limit.

## 4. Time

### 4.1 Instants

A `time` is an instant with a resolution of one millisecond, from 1970-01-01T00:00:00Z to 2999-12-31T23:59:59.999Z.

In: `YYYY-MM-DDThh:mm:ss`, an optional `.` with 1 to 9 digits, then `Z` or `±hh:mm`. `T` and `Z` in capitals. Hours 00–23, minutes and seconds 00–59 (no second 60, no `24:00`), offset from −23:59 to +23:59. Digits after the third are cut off. An instant without offset is wrong. Out: always UTC with `Z`; three digits of fraction if the milliseconds are not zero, no fraction if they are.

### 4.2 Local time

The sheet has one `timezone`, a name of the IANA database, release 2024a or later (load `bad_zone` if unknown). The local day, month, weekday and time of day of an instant are those of this zone. From a local day and time of day to an instant:
- the local time happens once: that instant;
- it does not happen (the clock jumps forward): it is moved forward by the length of the jump, so 02:30 becomes 03:30 in a jump of one hour;
- it happens twice: the first of the two.

A day begins at the instant of its local 00:00 by this rule. That instant belongs to the new day.

### 4.3 Adding durations

- `min`, `h`: exact time. Only for `time`; adding them to a `day` is load `bad_type`.
- `d`, `w` (7 d), `mo`, `y` (12 mo): on a `day`, move the date; `mo` and `y` keep the number of the day or take the last day of the month if there is no such day. On a `time`, move the local date so and keep the local time of day, then §4.2. With a length of 0 the result is the same instant.
- Subtracting is adding the negative.
- Two durations compare, also with `=`, by nominal length: 1 d = 24 h, 1 mo = 30 d, 1 y = 360 d.

### 4.4 The clock of a call

`now` is read once for each call, when it arrives, and cut to the millisecond. `today` is its local day. In normal mode it comes from the clock of the engine process.

In **test mode** a request can carry the header `X-Engine-Now` with one `time` as in §4.1: that is `now` for the whole call, for every purpose, also timed moves, locks and the age of repeat keys. Without the header the real clock is used. The value can be earlier than in the call before; nothing is undone. This clock is "the clock of the server" of the rest of the text. A wrong value, or the header twice: `bad_clock`. In normal mode a request that has this header is refused with `test_clock_off`, whatever its value. Both checks come before every other one, and also for `/health`.

## 5. Expressions

An expression is a JSON string in the sheet.

### 5.1 Grammar

```ebnf
expr     = and , { "or" , and } ;
and      = not , { "and" , not } ;
not      = "not" , not | cmp ;
cmp      = sum , [ ( "=" | "!=" | "<" | "<=" | ">" | ">=" ) , sum
                 | "is" , [ "not" ] , "null"
                 | "in" , "(" , literal , { "," , literal } , ")" ] ;
sum      = prod , { ( "+" | "-" ) , prod } ;
prod     = atom , { "*" , atom | "/" , number } ;
atom     = literal | call | path | "(" , expr , ")" ;
literal  = number | duration | text | "true" | "false" | "null" ;
number   = digits , [ "." , digits ] ;
duration = digits , ( "min" | "h" | "d" | "w" | "mo" | "y" ) ;
text     = "'" , { any character except "'" and U+0000 | "''" } , "'" ;
digits   = digit , { digit } ;
call     = function , "(" , [ expr , { "," , expr } ] , ")" , [ "." , name ] ;
function = name , [ "." , name ] ;
path     = name , { "." , name } ;
name     = ( letter | "_" ) , { letter | digit | "_" } ;   (* letter: A–Z, a–z *)
```

- Between symbols there can be spaces, tabs and line ends. None inside a `number`, a `duration`, a `name` or around the dots of a path. The unit of a `duration` touches its digits and is not followed by a letter, digit or `_`.
- `''` inside a text is one `'`. There is no negative literal: write `0 - 5`.
- `and or not is in null true false` are not names, except after a dot. These words and the names of functions are written in small letters.
- Operators of the same level are applied from left to right. Comparisons do not chain (`a < b < c` is an error).
- The divisor is a `number` that is not 0.

Text that does not follow the grammar: load `bad_expression`.

**Size.** At most 12 operators: each `= != < <= > >= in is and or not + - * /` counts 1 (`is not null` counts 1; functions and commas count 0). At most 2 levels of `if` inside one another. Load `too_complex`.

### 5.2 Names

| Name | Value |
| --- | --- |
| `input.f` | field `f` of the input, after cleaning and defaults. A field that was not sent is `null` |
| `rec.f` | the record as it was before the change. All `null` if it did not exist |
| `new.f` | the record as the change leaves it, before it is stored |
| `row.f` | the candidate of a filter, or the record named in the table below |
| `outer.f` | §9.11 |
| `item.f` | the item of a list |
| `period` | the present day of a Series or of a step `each_day` |
| `turn`, `each.f` **(1.1)** | in the `fields` of items made by the engine (§9.1): the number of the item that is being made, from 1; the record of `for_each` for which it is made |
| `actor.id` | the record of the caller, of type `ref` to the actor type. `null` if the caller has no record. Only when compared with a text literal by `=`, `!=` or `in`, it is `'admin'` for the back office |
| `actor.role` | the role of the caller (§9.2), a `choice` of the roles of the sheet, `admin` and `public`, only for `=`, `!=` and `in`; `null` in a timed move |
| `now`, `today` | §4.4 |
| `calc.C`, `rate.R` | §9.17, §9.18 |
| `tally.T` | §9.11. For `first` and `last` it is a `ref` to the record found |
| `balance.B(x)` | §9.15: the balance of the record `x` |
| `account.A(x).n` | §9.16: the number `n` of the debtor `x` |
| `code_matches` | §9.22, only in `as_is` |

Every record has the fields `id` (`ref` to its own type) and `created` (`time`: `now` of the call that created it).

A field of type `ref` is used in two ways with the same name: `rec.car` is the reference, `rec.car.plate` is a field of the record it points to. A path follows at most 3 references (load `too_complex`); `tally.T.f` with `first` or `last`, and `actor.id.f`, follow one. If a reference is `null`, the rest of the path is `null`. Paths in expressions read all records and the true values: Visibility limits what a caller names and gets, not what the engine reads.

**Which names can be used where.** N = `calc`, `rate`, `tally`, `balance`, `account`; `now`, `today` and `actor` are always allowed except where noted. A name that is not allowed in its place: load `bad_name`.

| Place | Names besides `now`, `today`, `actor` |
| --- | --- |
| action `target.find` | `input` |
| action `set` | `rec`, `input`, N |
| Lifecycle `as_is` | `rec`, `input`, N, `code_matches` |
| Lifecycle `moves[].when`; Window, all | `rec`, `input`, N |
| Lifecycle `timed[].at` | only `row`: no `now`, `today`, `actor`, N |
| Guard, Tally `limit` | `rec`, `new`, `input`, N |
| list check `at_least.where` | `item`, `input`; its `when`: `input` |
| Visibility `where`, `when` | `row`, `tally`, `balance`, `account` |
| actor `blocked_when` | `row`, no `actor` |
| Unique `while`, Interval `amount`, `capacity` | only `row`, its own stored fields (no reference followed) |
| Tally `where` | `row`, `outer`, `balance`, `account` and the names of the place that uses the Tally except its `row`, `item` |
| Assign `pool.where` | `row` (the unit), `rec`, `new`, `input`, `tally`, `balance`, `account` |
| Stock `claims` | `rec` (the claiming record), `item`; no `now`, `today`, `actor` |
| Balance `opening`, `expires` | `row` (the holder); no `actor` |
| entries tied to an **action**: Balance, Receivable, Stock `add`, stored Derived | `rec`, `new`, `input`, N |
| the same tied to a **move** | `rec`, `new`, N |
| Receivable `counts_while` | `row` (the payment), only its own stored fields; no `now`, `today`, `actor` |
| Series, all | `rec`, `new`, `input`, N, `row` (the subject, if there is `for_each`); `period` in `creates` |
| Derived `live` | `row` (the record that has the field), N |
| Follow-on `when` | `rec`, `new`, N, and `input` if it is tied to an action |
| Follow-on `each.where` | the same without `calc` and `rate`, plus `row` |
| Follow-on `do` | the same as `when`, plus `row` if there is `each` |
| items made by the engine **(1.1)**: `when`, `times`, `fields` | in an action: `input`, N; in a Follow-on: the names of `do`. In `fields` also `turn` (it counts the items of this maker, not the places in the list), and `each` if there is `for_each` |
| the same, `for_each.where` | `row` (the candidate), `tally`, `balance`, `account`; in an action also `input`; in a Follow-on also `rec`, `new`, `input` as in `when`, and `outer` (the record reached, if the Follow-on has `each`) |
| shape `$when` **(1.1)** | `row` (the record at that place), `item` inside a `$list`, `tally`, `balance`, `account` |
| shape `$records` `where` **(1.1)** | `row` (the candidate), `outer` (the record at that place), `tally`, `balance`, `account` |
| Code `valid_while` | `rec`, no `actor` |
| View `where`, `find` | `where`: `row`, `input`, `tally`, `balance`, `account`; `find`: `input` |
| Waiting `group` | `rec`, `input` |

The expressions inside a Calculation, a Rate table or a Tally `where` have the names of each place that uses them, and are checked once for each use (Calculation `lines` adds `item`, `each_day` adds `period`). If nothing uses one of them, only its grammar is checked. An entry of Derived tied to several triggers has only the names that all of them allow. An entry that names several actions is checked for each of them, and every input that it reads must exist in each (load `bad_name`).

A live field of `rec` or `new` is worked out with `row` = that version of the record; everything else that it reads comes from the database as it is at that moment. The same goes for the records that a path of `rec` or `new` leads to.

### 5.3 Types and `null`

Every expression is checked at load (`bad_type`). `null` is a value of every type.

- `=`, `!=`: both of one type; `int`, `money` and `decimal` mix; two `ref` to the same type; `choice` with any `choice` or with a text literal that must be one of its options. Not for `choices` and `list`.
- `<  <=  >  >=`: numbers, `day`, `time`, `month`, `duration`, and `choice` by rank, where both sides must have equal `options` or one side is a literal of the options. A `day` and a `time` are never compared with each other.
- `x in (…)`: literals that could stand in `x = literal`.
- `+ -`: numbers; `day` or `time` with a `duration` on the right. `*`: numbers. `/`: a number by a literal; the result is `decimal`. `+`, `-`, `*` of whole numbers is whole; with a `decimal` it is `decimal`.
- The two results of `if`, and all arguments of `coalesce`, `min`, `max`, must be of one type; whole with `decimal` gives `decimal`; a text literal beside a `choice` is that `choice`.
- **A value fits a field**, an input or a parameter that expects a type if it is of the same type (`int` and `money` are the same), or whole where `decimal` is expected, or `null`; a `choice` or `choices` fits another if all its options are among the options of the other; a text literal fits a `choice` that has that word; a `list` fits a `list` only in a plain copy, when both have item fields with the same names and with types that fit. Anything else: load `bad_type`.
- A path to a `list` is legal only as `items` or in `prior`; a path to a list of values also in the three functions for them (§5.4).

**`null`.** Any comparison with a `null` is false (`null = null` too), except `!=`, which is true when exactly one side is `null`. `x in (…)` with `x` `null` is false. Arithmetic, `min`, `max` and every function of 5.4 with a `null` argument give `null`, except `if`, `coalesce`, `has_any`, `has_all`, `has`. Where a condition is needed (`and`, `or`, `not`, the first argument of `if`, and every parameter that must give `bool`), `null` counts as false; so `not x` with `x` `null` is true. `and`, `or`, `not` never give `null`.

**Order of evaluation.** Left to right. `and`, `or`, `if` and `coalesce` do not evaluate what they do not need. A `calc`, `rate`, `tally`, `balance` or `account` is worked out when the evaluation reaches it, and a refusal inside it (`rate_missing`, `overflow`, `too_many`) refuses the call at that moment, at that step.

### 5.4 Functions

| Function | Result |
| --- | --- |
| `if(c, a, b)` | `a` if `c` is true, else `b` |
| `coalesce(a, b, …)` | the first that is not `null` |
| `min(a, b, …)`, `max(a, b, …)` | numbers, `day`, `time`, `month` |
| `has_any(s, t)`, `has_all(s, t)` | on `choices` with equal options: some word of `t` is in `s`; every word of `t` is in `s`. False if one is `null`. An empty `t` gives false, true |
| `size(s)` | how many words a `choices` has |
| `count(l)` **(1.1)** | how many values the list of values `l` has, repeated ones included. `l` is a path `input.x` to a list with `of` (load `bad_type`), here and in the next two |
| `count_distinct(l)` **(1.1)** | how many different values it has |
| `has(l, x)` **(1.1)** | whether some value of `l` is equal to `x`, which must be of a type that `=` allows with it. `x` `null`: false |
| `day(t)`, `month(t)`, `year(t)`, `weekday(t)` | `t` is a `time` or a `day`. Types: `day`, `month`, `int`, and `choice` with options `mon tue wed thu fri sat sun` |
| `start_of(u, t)` | `day`: the first day of the `'week'` (Monday), `'month'` or `'year'` of `t`, a `time` or a `day`. With `'year'`, `t` can also be an `int`, the year itself |
| `minutes(n)`, `hours(n)`, `days(n)`, `months(n)` | a `duration`; `n` whole |
| `elapsed(a, b, unit, dir)` | whole number of `unit` (`'minute'`, `'hour'`, `'day'`, `'week'`, `'month'`, `'year'`) from `a` to `b`, both `time` or both `day` (then not `minute`, `hour`). If `b` is not later than `a`: 0. `'down'`: the largest `n` with `a` + `n` units ≤ `b`, adding by §4.3. `'up'`: that `n` if `a` + `n` units = `b`, else `n` + 1 |
| `next_open(c, t)`, `open_days(c, a, b)` | §9.9. `c` is the name of a Calendar, or `name(x)` if it is `per` a type |

The arguments `u`, `unit` and `dir` are text literals. A name in the place of `c` is always a Calendar, also if it is the name of a function. A wrong number of arguments or an unknown function: load `bad_expression`.

## 6. The order sheet

### 6.1 Document

One JSON object, UTF-8. `norm.schema.json` gives all keys. Top level:

| Key | Meaning |
| --- | --- |
| `norm` | `1`, or `"1.1"` **(1.1)** |
| `name` | text for people |
| `timezone` | IANA name |
| `language` | BCP 47 tag for sorting text. Default `en` |
| `records` | object, type name to Record (§9.1) |
| `actor` | §9.2, optional |
| `actions`, `views`, `calendars`, `rates` | objects, name to entry |
| `visibility`, `repeat_keys`, `lifecycles`, `guards`, `windows`, `uniques`, `tallies`, `intervals`, `assigns`, `stocks`, `balances`, `receivables`, `calcs`, `series`, `derived`, `follow_ons`, `codes`, `waitings` | arrays of entries, in the order of the sheet |
| `errors`, `error_body` | §7 |

Only `norm`, `name`, `timezone` and `records` are required. Names of types begin with a capital letter; names of entries, fields and inputs are `name` of the grammar, at most 63 characters. Names of `calcs`, `tallies`, `balances`, `receivables` and `waitings` are unique within their array, and `receivables` and `waitings` do not share a name (load `duplicate_name`).

**`roles` and `when`.** An entry that has `roles` applies only if the role of the caller is in the list; one that has `when`, only if the expression is true. Both missing: it always applies. The schema shows the entries that take them. Those that do not (Record, Actor, Repeat key, Unique key, Interval booking, Balance as a whole, Calendar, Rate table) state facts about data, which hold for every caller. A role that does not exist: load `bad_name`.

### 6.2 Load

Checks go in three groups: (1) `sheet_file`, `sheet_json`, `sheet_shape`; (2) `sheet_env`, `bad_zone`, `duplicate_name`, `bad_route`; (3) the others. The engine stops after the first group with a fault; so what the schema can catch is always `sheet_shape`, also where the text gives another code. For each fault it prints on standard error one line of JSON with at least `{"load":"<code>","at":"<JSON pointer into the sheet>"}`. When the sheet has one fault, every such line has the code of that fault. `at` helps people and is not binding.

| Code | The sheet is refused because |
| --- | --- |
| `sheet_file` | the file cannot be read |
| `sheet_json` | it breaks §3.2 |
| `sheet_shape` | it does not satisfy `norm.schema.json`, or a regular expression, date or number in it is not legal |
| `sheet_env` | §1.1 |
| `bad_zone` | unknown time zone |
| `duplicate_name` | two things of one kind have one name |
| `bad_route` | §2; or a path parameter that is not an input (§9.4) |
| `bad_name` | a type, field, state, option, role, action, or other name does not exist, or cannot be used in that place |
| `bad_expression` | grammar, unknown function, number of arguments |
| `too_complex` | the size limits of §5 |
| `bad_type` | a type does not fit, or a literal (`default`, `min`, a row of a Rate table …) is not a legal value of its type |
| `cycle` | live Derived fields, Calculations or Tallies that need each other |
| `missing_field` | a record would be created without a required field (§9.1) |
| `not_writable` | something writes a field that only the engine writes (§9.1) |
| `bad_key` | a `find` or `by` that is not a key (§9.4) |
| `bad_pair` | two settings that cannot be together; each case is written in its mechanism |

## 7. Refusals

A refused call has a status, a code and a message. The defaults: the code is the name of the reason, the status is in the table, the message is the code.

The sheet changes them in three places. For each of `status` (400 to 499), `code` and `message` the first that gives it wins: (a) the entry that refuses, with its keys `status`, `code`, `message`, for the reason named below the table; (b) `errors` of the action or view; (c) `errors` of the sheet. `errors` is an object from reason to `{status, code, message}`. An unknown reason: load `bad_name`. Between (a) and (b), an entry in which `error` is written gives the status of that word: `invalid` 400, `forbidden` 403, `not_found` 404, `conflict` 409. If a `code` was found and no `message`, the message is that code. The status of the reasons 500 and 503 cannot be changed.

The body is `error_body`, any JSON value in which each string that is exactly `$code`, `$message` or `$status` is replaced (`$status` by the number). Default: `{"error":"$code","message":"$message"}`.

| Step (§8) | Reason | Status | When |
| --- | --- | --- | --- |
| 0 | `test_clock_off`, `bad_clock` | 400 | §4.4 |
| 0 | `too_large` | 413 | §1.4 |
| 0 | `bad_request` | 400 | §1.4, §2, malformed HTTP or query |
| 0 | `no_route`, `no_method` | 404, 405 | §2 |
| 1 | `no_key`, `bad_key` | 401 | §9.2 |
| 2 | `forbidden_role` | 403 | the role is not in `roles` |
| 3 | `bad_json` | 400 | §3.2 |
| 3 | `repeat_key_missing`, `bad_repeat_key`, `repeat_differs` | 400, 400, 409 | §9.5 |
| 4 | `bad_input` | 400 | §9.1, §9.4 |
| 4 | `repeated_value` **(1.1)** | 400 | §9.4: a list of values with `repeats: refuse` has one twice |
| 5 | `not_found` | 404 | the target, or the record of a `one` |
| 5 | `unknown_ref` | 404 | a record named in the input |
| 7 | `out_of_order` | 409 | §9.4 |
| 7 | `bad_state`, `move_forbidden`, `too_many_times` | 409, 403, 409 | §9.6 |
| 8 | `outside_window` | 409 | §9.8 |
| 9 | `code_locked`, `wrong_code` | 409 | §9.22 |
| any | `rate_missing`, `overflow`, `too_many` | 409 | §9.18, §3.4, more than 1000 days or records; **(1.1)** more items than the `max` of the sheet or 1000 in one call (§9.1), more than 10 000 records in an answer (§9.23) |
| 11 | `invalid`, `forbidden`, `not_found`, `conflict` | 400, 403, 404, 409 | §9.7 |
| 12 | `bad_record` | 409 | a worked-out value breaks a rule of its Record |
| 12 | `rate_overlap` | 409 | §9.18 |
| 12 | `bad_stretch`, `no_room` | 409 | §9.12 |
| 12 | `no_unit`, `unit_taken` | 409 | §9.13 |
| 12 | `out_of_stock` | 409 | §9.14 |
| 12 | `below_floor` | 409 | §9.15 |
| 12 | `overpaid` | 409 | §9.16 |
| 12 | `bad_amount`, `no_value` | 409 | a forbidden negative amount; a `null` where an effect needs a value |
| 12 | `period_exists`, `closed_day` | 409 | §9.19 |
| 13 | `final_state` | 409 | §9.21 |
| 14 | `duplicate` | 409 | §9.10 |
| 14 | `over_limit` | 409 | §9.11 |
| 15 | `already_waiting` | 409 | §9.24 |
| any | `busy` | 503 | §8.4, §1.4 |
| any | `internal` | 500 | a fault of the engine |

The keys `status`, `code`, `message` of an entry apply to one reason only: Lifecycle `bad_state`; Window `outside_window`; Guard the reason that `error` names (`conflict` if it is missing); Code `wrong_code`; Rate table `rate_missing`; Interval `no_room`; Assignment `no_unit`; Stock `out_of_stock`; Balance entry `below_floor`; Receivable `payments` `overpaid`; Series `period_exists`; Unique key `duplicate`; Tally `limit` `over_limit`. All other reasons take them from `errors`.

## 8. One call

### 8.1 A write call

The steps go in this order. **The first check that fails refuses the call**, and inside a step the entry that comes first in the sheet goes first.

| Step | What happens |
| --- | --- |
| 0 | Transport, in this order: test clock; length and decoding of path and query; route; method; size of the body (not for `GET`). `now` is read |
| 1 | Actor: who calls (§9.2) |
| 2 | The role is in `roles` of the action |
| 3 | The body is parsed. Repeat key: a known key answers now (§9.5) |
| 4 | Input: unknown fields, types, cleaning, limits, list checks (§9.1, §9.4) |
| 5 | Visibility: first the target, then every other record named in the input (§9.4) |
| 6 | `as_is` answers now (§9.6) |
| 7 | `clock.in_order`, then the move of each Lifecycle, in the order of the sheet |
| 8 | Windows |
| 9 | Secret code |
| 10 | `new` is built: a) plain copies and the new states; if the record is created, `new.id` and `new.created` are known from here on; b) `set`, in code point order of the field names, none seeing another; then `make_items` (§9.1) **(1.1)**; c) stored Derived fields of this action and its moves, in the order of the sheet, each seeing those before; d) the expressions of the entries of step 12 that this call will apply: Stock `add`, Balance, Receivable, Series with their `when`, in the order of step 12. An entry that does not apply is not worked out further |
| 11 | Guards |
| 12 | Writes of the target (§8.2), then Series |
| 13 | Follow-ons |
| 14 | On the result of everything before: all Unique keys, then all Tally limits of this action |
| 15 | Waiting lists; then the answer is built, the repeat key stores it, commit |

- Steps 1 to 15 are one PostgreSQL transaction at level `SERIALIZABLE`. A refusal rolls it back. Two things survive a refusal: the wrong tries of a Secret code (§9.22), and a new place in a Waiting list, which is an accepted answer and not a refusal (§9.24).
- **Timed moves** that are due (§9.6) are applied before step 1, each in its own `SERIALIZABLE` transaction, which stays even if the call is refused later. If another call has meanwhile written a record with a move that is due at this `now`, the engine applies it first and begins the transaction again (but not for a move that was just refused). So no step ever reads a state that is out of date. A call refused at step 0 need not do it.
- **What the names see.** Steps 1 to 11 read the database as it was before the call wrote anything. In particular a `tally` in them does not count the record that the call is about to create, and counts a changed record with its old values. From step 12 on, an expression reads the database as it is at that moment, with all that the call has written so far. The expressions of 10 d) are worked out at step 10 and not again. In the whole call `rec` and `new` of the target keep the values of step 5 and of the end of step 12.
- **The answer** shows the target as it is at the end of step 15, with the shape of `answer` (§9.23) and the masks of §9.3. The target of an accepted write is shown to its caller even if Visibility gives them no such row. A refusal while the answer is worked out refuses the call.

### 8.2 STORE: what happens when any record is created or changed

The target of an action, a record changed or created by a Follow-on, one created by a Series, an item with its own type, and a record that makes a timed move all go through the same steps. `rec` is **that** record before the change, `new` the same record after it.

1. Lifecycle: if a state field changes, or stays equal by a move with `to` equal to the state, there is a *move*. The creation of a record is a move from `none` to its first state.
2. Stored Derived fields tied to that move are worked out, in the order of the sheet.
3. The expressions of the Balance and Receivable entries tied to that move are worked out (`when`, then holder or debtor, then amount and the rest).
4. Writes, in this order: a) the rules of the Record are checked on `new` (`bad_record`), `number` and Secret codes are given, the record is stored, then `rate_overlap`; items with their own type follow, each through STORE, in the order of the list; `opening` of the Balances of this type; b) Interval booking; c) Unit assignment; d) Stock: `claims`, then `add`; e) Balance; f) Receivable: charges, then payments. In each the entries go in the order of the sheet.

For the target of an action this is woven into steps 7, 10 and 12, and the entries tied to the action itself apply too. For any other record only the entries tied to a *move* apply, never those tied to the action that started it all.

**So a Balance, a Receivable, a Stock, an Interval, an Assignment and a Derived field react to a move in the same way whoever makes it: an action, a Follow-on, a Series or the clock.** Their entries read the record that moved, not the one that started the call. `actor` is the caller of the call. In a timed move `actor.id` and `actor.role` are `null`, an entry with `roles` does not apply, and `now` is the time of the move.

**Triggers.** An entry tied to an event names it in one of these forms:
- `{"action": "a"}`: action `a` was accepted (not by `as_is`), once for its target;
- `{"move": "T.f", "from": […], "to": […]}`: a record of `T` made a move of the Lifecycle field `f`, by whatever cause, from one of the states `from` to one of `to`. A missing list means any. `none` can be in `from`;
- `{"timed": "T.f", "from": […], "to": […]}`: the same, only if the clock made the move.

If a call satisfies two entries, both apply.

### 8.3 A read call

Steps 0, 1, 2; then timed moves are applied as above (before step 1 in effect); 4 (the parameters); 5 (`unknown_ref`); then the parts are read (`not_found`). All in one `SERIALIZABLE READ ONLY` transaction, so that the numbers of one answer belong to one moment.

### 8.4 Calls at the same moment

- The result is always one that some order of the calls, one after the other, could give.
- When PostgreSQL reports a serialization failure (40001) or a deadlock (40P01), or a constraint is broken that the engine's own check did not foresee (23505, 23P01, 23514: another call was faster), the engine rolls back, waits a random time between 5 and 100 milliseconds, and runs the call again from step 1 with the same `now`. When 5 seconds have passed since the first try: `busy`, nothing changed.
- To save retries the engine takes advisory locks before it opens the transaction, or as its first statements, in this order: repeat key, target, then others by kind and id. This is only for speed: the result must be right without them. Locks inside the transaction on several rows are taken in order of id.

## 9. The mechanisms

### 9.1 Record

`records.T.fields` is an object from field name to declaration. `id` and `created` exist in every type and cannot be declared (load `duplicate_name`); nor `key` in the actor type.

| Key | Meaning |
| --- | --- |
| `type` | a type of §3.1 |
| `to` | for `ref`: the type. `A.charge` (§9.16) and `W.entry` (§9.24) are types too |
| `required` | the value is not `null`. Default `false` |
| `default` | literal, used when a record is created and nothing gives the field |
| `min`, `max` | for numbers, `day`, `duration`; both included |
| `length` | `{min, max}` for `text`, either one optional |
| `clean` | for `text`, §3.3 |
| `options` | for `choice`, `choices`: words, all different (load `duplicate_name`) |
| `number` | `{per: [fields], start}`, for `int`: the engine gives it when the record is created |
| for `list` | `items` or `items_type`, `parent`, `min_items`, `max_items`, `unique_by`, `total`, `at_least`, `copy`, `position` **(1.1)** |

**Lists.** With `items` (an object of field declarations, no `list` and no `number` among them) the items are plain values of this record. With `items_type: "I"`, each item is a record of type `I`, with its own `id`; `parent` names the field of `I`, a required `ref` to this type, that the engine fills. The order of the items is the order in which they were sent. An item that is not an object is wrong. `min_items` is 0 and `max_items` 1000 by default.
- `unique_by`: a field of the item; two items with the same value that is not `null` are wrong, compared after cleaning.
- `total`: `{field, equals}` or `{field, min, max}` (one or both): the sum of the field over the items, `null` as 0.
- `at_least`: `{where, n, when}`: at least `n` items satisfy `where`; checked only if `when` is true or missing.
- `copy`: object from item field to a path that begins with a `ref` field of the item (`{"price": "dish.price"}`). The engine fills it when the list is stored, and it stays. The caller cannot send it.
- `position` **(1.1)**: a field of the item, of type `int` (load `bad_type`), without `number`, `default`, `min`, `max` (load `bad_pair`). The engine writes in it the place of the item in the list: 1, 2, 3 … without gaps, for every item however it came into the list. The caller cannot send it, and nothing else can write it (load `not_writable`).

**An item type** `I` can be target only of actions with mode `change`: it cannot be created by other actions, by Series or by Follow-ons, and a list with `items_type` cannot be an input of an action with mode `change`, nor of `replace` or `upsert` (load `bad_pair`): its items are fixed when the parent is created, except those that a Follow-on adds with `add_items` **(1.1)**. Nothing takes an item out of such a list.

**Items made by the engine (1.1).** A *maker* is `{list, times | for_each, max, fields, when}`. It stands in three places: in the array `make_items` of an action with mode `create` (load `bad_pair` for the others); in the array `make_items` of a Follow-on `create` (§9.21); and as `add_items` of a Follow-on (§9.21). Series have none.
- `list` is a `list` field of the record, with `items` or `items_type`. The item type cannot be the actor type, whose keys would be lost (load `bad_pair`; the same for `as_items`, §9.4).
- How many: without `times` and `for_each`, one item. `times` is an expression that gives a whole number: that many; 0 or less makes none; `null` is `no_value`. `for_each: {type, where, order}` (`type` can also be `A.charge` or `W.entry`) makes one item for each record that satisfies `where` (missing: all), in `order` (§9.23, default order of id); Visibility does not count, as in every filter of the engine.
- `max` is a literal from 1 to 1000 and must be written. If the maker would make more: `too_many`, nothing is made. It is known before the first item is made, so there is no loop without an end. In one call, all makers together, those of its Follow-ons too, make at most 1000 items, else `too_many`; items that were sent do not count. A timed move, and a try of a Waiting list, are counted each on its own.
- `fields`: object from item field to expression. The fields of `copy`, `position` and `parent` are not among them (load `not_writable`); a field that is not named takes its `default` or `null`. A required item field without `default` that is not named: load `missing_field`.
- `when` not true: this maker makes nothing.

The items go to the end of the list, after those that are there, were sent, or came from a maker written before. `copy` and `position` are filled when the item is made. The rules of the list (`max_items`, `unique_by`, `total`, `at_least`) and of the item fields are checked at step 12 on the whole list (`bad_record`). A maker without `when` is a source for a `list` with `min_items` above 0. Items with their own type go through STORE like the others and start no Follow-on.

In an action the makers run at step 10, after `set` and before the stored Derived fields, in the order of the array, on the database as it was before the call. So a Calculation or a `prior` that reads the list in `new` sees the items; items with their own type, made or sent, have there `id` and `created` `null`. These makers run before the Guards, so a `too_many` or `no_value` of theirs goes before a Guard.

**`number`.** The first in a group of equal `per` values gets `start` (default 1), each next one the highest + 1. `null` equals `null` here. Nothing can write the `per` fields after the creation (load `not_writable`). A refused call uses up no number.

**`id`** comes from the engine and grows in order of creation. Numbers can be missing, so nobody may count on the next one.

**Who writes a field.** The fields of a Lifecycle, Derived fields, `number`, the field of a Secret code, `copy`, `position` and `parent` fields are written only by the engine. A Stock `level` can be given only by actions with mode `create`, by Follow-on `create` and by Series, for the record they create; to all others it is a field that only the engine writes. Anything else is load `not_writable` for `set`, Follow-on `set`, `create` and Series `fields`; an input with such a name is legal, and is just not copied (§9.4). Every other required field without `default` must have a source in each action, Follow-on and Series that can create the type: an input that is required or has a default (for `upsert`, any input with that name), `set`, or a value in `fields` (load `missing_field`). A `list` with `min_items` above 0 counts as required. If that value is `null` when the call runs: `bad_record`.

**Checks.** In the input at step 4 (`bad_input`), on the final `new` at step 12 (`bad_record`): not `null` if `required`, legal value, `min`, `max`, `length`, `options`, list checks. A list check that follows a reference or reads a `copy` field is made at the end of step 5 instead of step 4, also with `bad_input`. Rules of a Record are checked only on records that the call writes.

An `into` of §9.13 that is `required` is checked after the unit was chosen.

*PostgreSQL:* a table for each type; `NOT NULL`, `CHECK` and foreign keys for all rules on one row. Records are never deleted.

### 9.2 Actor

`{type, role, role_field, admin_key, header, prefix, blocked_when}`. `type` is a record type. Either `role` (one word for all) or `role_field` (a `choice` field of the type, required; its options are the roles). `admin` and `public` are roles of the engine and cannot be among them (load `duplicate_name`).

- **The key** comes in the header `header` (default `Authorization`) after `prefix` (default `Bearer `, compared without looking at capitals; can be empty). Spaces around it are cut off.
- **Header missing or empty:** the caller is `public`, with `actor.id` `null`. If `public` is not written in `roles` of the action or view: `no_key`.
- **Header present:** the key of the back office gives the role `admin`; the key of a record of `type` gives that record and its role. Anything else, the header sent twice, and a record for which `blocked_when` is true, is `bad_key`, also where `public` may call.
- **`roles` missing** in an action or view: every caller with a key. `public` has to be written.
- **A sheet without `actor`:** nobody has a key and the header is not read. Every caller is `public`, `roles` missing means `public`, and `public` sees every row (§9.3).
- The role is read in each call; if `role_field` changes, the next call has the new role.

**Keys.** When an action creates a record of `type`, the engine makes 32 random bytes from a secure source and writes them as 43 characters of base64url without padding. The path `key` of the answer of that action gives it, once. Everywhere else `key` cannot be read (load `bad_name`); in a repeated answer, and when `replace` or `upsert` changed an existing record, it is `null`. A Series or Follow-on cannot create the actor type (load `bad_pair`), because the key would be lost.

*PostgreSQL:* only the SHA-256 of the key, in a unique index. The key of the back office is compared in constant time and never stored.

### 9.3 Visibility

Entries `{type, rows: [{roles, where}], hide: [{fields, roles, when}]}`, at most one for each type (load `duplicate_name`).

**Rows.** A caller reaches a row if one entry of `rows` has the caller's role and its `where` is true (missing: every row). `admin` without an entry in `rows` of that type reaches all its rows. Any other role without an entry reaches none, also when the type has no Visibility at all; except in a sheet without `actor`, where `public` without an entry reaches all.

A row out of reach does not exist for the caller: it is not in any list or total of a View, it is `not_found` as a target and `unknown_ref` in the input, and a path in an answer that goes through it is `null` (the reference itself is still shown).

**Hidden fields.** A field in `hide` is given as `null` when the caller has one of `roles` (missing: all) and `when` is true for the row (missing: true). This holds in every answer, also when the field is reached through a reference. If the field is a `list`, it is given as `[]`.

Rows and masks are worked out at the moment of the answer, with the state of the end of the call. Filters, sorting, totals and all rules of the sheet use the true value of a hidden field; whoever writes the sheet does not offer a filter on a field that has to stay secret.

*PostgreSQL:* row security with `FORCE ROW LEVEL SECURITY` on the types that have `rows`, with the caller set for the transaction. The queries for Views and for step 5 must run under a role that is subject to it (not a superuser, not `BYPASSRLS`); the engine creates that role if the one of `DATABASE_URL` is exempt. Where a filter reads other records, the policy may let more through, and the query applies the whole filter. Tallies, limits and checks run under a role that sees everything.

### 9.4 Action

| Key | Meaning |
| --- | --- |
| `route` | `"POST /hires/{id}"` |
| `roles` | §9.2 |
| `target` | `{type, mode, find}` |
| `reach` | `visible` (default) or `any`: the row filter of Visibility is not applied to the target |
| `input` | object from name to declaration |
| `unknown` | `ignore` (default) or `refuse`: fields of the body, at any depth, that are not declared |
| `set` | object from field to expression |
| `make_items` **(1.1)** | array of makers, §9.1; only with mode `create` |
| `clock` | `{input, in_order}`; missing: the clock of the server |
| `status` | 200 or 201. Default: 201 for `create`, 200 for the others |
| `answer` | shape, §9.23. Missing: the default shape of the type; with `key` if it creates an actor |
| `errors` | §7 |

**Input.** Each name in `input` is a field of the body, or a parameter of the path if the path has it. Every path parameter must be declared (load `bad_route`), except `{id}` in mode `change`, which without declaration is a required `ref` to the target type. The declaration has the keys of a Record field, except `number`, and two more:
- `wire`: the name of the field in the JSON of the body, if it is not the same (not for path parameters). Items of lists can have it too. Two equal ones: load `duplicate_name`;
- `by`, for `ref`: a field of the type `to`. The caller sends the value of that field and not the `id`. It must be the only field of a Unique key without `while` (load `bad_key`). The value is read by the type of that field and cleaned by its `clean`; its limits do not count. `input.x` is the record found; if there is none, `unknown_ref`. A value of the wrong type is `bad_input` in a body or a query and `unknown_ref` in a path.

A declaration without `type` takes all keys from the field with the same name of the target type (load `bad_name` if there is none), and its own keys win. In modes `change` and `upsert` it does not take `required` and `default`. In a list, it takes `items` or `items_type` as they are, without the `copy`, `position` and `parent` fields.

At step 4, a field of the body that has the name of a path parameter is unknown. A field that is missing gets the `default` of its declaration, in every mode; if it has none, it is wrong if it is `required`, and `null` if not. A field sent as `null` is `null` and gets no default; it is wrong if it is `required`, if its type is `list`, or if it is a plain copy to a required field. A missing `list` is empty. A path parameter of type `ref` that is not written as in §3.1 names no record: it is not wrong here but `not_found` or `unknown_ref` at step 5. If one field is wrong, the call gets `bad_input`, whatever other fields are.

**Lists of values (1.1).** An input declared `{"type": "list", "of": {…}, "repeats": …}` is an array of plain values: `["red", "blue", "red"]`. It keeps their order and the repeated ones.
- `of` declares one value: `type` `text`, `int`, `money`, `choice`, `day` or `ref`, with the keys of that type (`clean`, `length`, `min`, `max`, `options`, `to`, `by`), each with its usual meaning for each value. An element that is `null`, of another JSON type, or against these keys is `bad_input`.
- `min_items` (default 0) and `max_items` (default 100, at most 1000): `bad_input`. A list that was not sent is empty, one sent as `null` is wrong, as for every list.
- **`repeats` must be written: `keep` or `refuse`.** There is no default and no setting that drops them: with `refuse`, two equal values make the call `repeated_value`, and the caller learns of it. Values are compared after cleaning, `ref` by the record they name (with `by`, by the cleaned value of the key). It is looked at when all the rest of step 4 is right, so `bad_input` goes before it.
- A `ref` that does not exist or is out of reach is `unknown_ref` at step 5, as in any input.
- `items`, `unique_by`, `total` and `at_least` are not for it. It is an input of actions only, not of Views. `wire` is allowed.

*Reading it.* The functions `count`, `count_distinct` and `has` (§5.4) read it in every place that has `input`; `has(input.x, row.id)` in a Tally counts the records named that also satisfy something else, and `tally.t = count_distinct(input.x)` in a Guard asks it of all of them. In the step `lines` of a Calculation, `items: "input.x"` gives an item for each value, with the fields `item.value` and `item.position` (from 1); if the values are `ref`, `item.value.price` follows it. `prior` does not read it. Elsewhere a path to it is load `bad_type`.

*Storing it.* `as_items: {"list": "l", "field": "f"}` turns each value into one item of the list `l` of the target type: field `f` gets the value, and the engine fills `position` and `copy`. The type of the value must fit `f` (load `bad_type`). `f` cannot be a `copy`, `position` or `parent` field (load `not_writable`); the other fields of the item get their `default` or `null` (required without default: load `missing_field`). It counts as the input of the list `l`: it is copied as a plain copy of that list would be in this mode, takes the place of the whole list, is a source of it, and obeys the rule for `items_type` (§9.1: only with mode `create`). Two inputs for one list: load `bad_pair`. `repeats: keep` into a list whose `unique_by` is `f`: load `bad_pair`. An input with `as_items` is stored only there, also if its name is that of another field. Without `as_items` nothing is stored, and an input with the name of a field of the target type that the caller may write is load `bad_type`. The rules of `l` itself are checked at step 12 (`bad_record`), so the sheet writes the same limits in the input to get a 400.

*Showing it.* `{"$list": "l", "$fields": "f"}` (§9.23) gives the array of the plain values, in their order, with the repeated ones.

**Finding the target.** `find` is an object from fields of the target type to expressions. It must be `{"id": …}`, or have exactly the fields of a Unique key without `while` (load `bad_key`). Missing: `{"id": "input.id"}`.
- `change`: the record must exist and be in reach, else `not_found`. A `null` in `find` finds nothing.
- `replace`, `upsert`: `find` by a Unique key, not by `id` (load `bad_key`). A `null` part is `bad_input` at step 5. If the record does not exist, it is created with these values. If it exists and is out of reach: `not_found`. The fields of `find` are written only in this way (in `set`: load `not_writable`).
- `create`: no `find` (load `bad_pair`).

Text in `find` is cleaned by the declaration of the field before comparing. An input used as `find.id` is not checked a second time as an input. Every other `ref` in the input that is not `null`, also inside lists, must exist and be in reach (`unknown_ref`).

**Building `new`.** Begin with the present record, or with the defaults of the fields if it is created. Then **plain copies**: an input whose name is a field of the target type that the caller may write (§9.1), and that is not a key of `set` nor of `find`, is copied; the types must fit (load `bad_type`). In `create` and `replace` it is copied always, and a field that was not sent and has no input default takes the default of the field, or `null`. In `change` and `upsert` it is copied only if it was sent or has an input default; if an `upsert` creates the record and a required field has no value, `bad_input` at step 5. Then `set`. A field that is neither an input nor in `set` keeps its value, also in `replace`. A list that is sent takes the place of the whole list.

**Clock.** `clock.input` names a required input of type `time` or `day` (load `bad_type`). From step 5 on, `now` is that value, or the first instant of that day, and `today` its day. Steps 0 to 4, timed moves, the age of repeat keys and the lock of a Secret code keep the clock of §4.4 (the lock can be told otherwise, §9.22 **(1.1)**). With `in_order` the call is refused with `out_of_order` if the value is earlier than the last one accepted for the same target by any action with `clock.input`; equal is accepted. `in_order` with mode `create`, or `clock.input` on a type with `timed` moves: load `bad_pair`.

Every accepted write leaves a line in the table `engine.history` (actor, action, target, `now`, input as JSON). The API does not show it. An answer by `as_is` or by a repeat key leaves none.

### 9.5 Repeat key

Entries `{actions, header, required, scope, on_difference, keep}`. An action is in at most one (load `duplicate_name`). Defaults: `header` `Idempotency-Key`, `required` `false`, `scope` `action`, `on_difference` `refuse`, `keep` `forever`.

At step 3, after the body was parsed:
1. Header missing or empty: `repeat_key_missing` if `required`; else the call goes on without this mechanism. More than one such header, or a value that is not 1 to 200 characters from space to `~`: `bad_repeat_key`. Spaces at the ends are cut off.
2. Look for (caller, scope, key). The caller is the record of the actor, the back office, or `public`, which is one caller for all who have no key. The scope is the action, or this entry if `scope` is `all`.
3. Not found, or stored `keep` ago or longer: the call goes on, and at step 15 its status and answer are stored, in the place of an old one.
4. Found and the call is equal: the stored answer. Found and different: `repeat_differs` with `refuse`; the stored answer with `first_answer`.

Two calls are **equal** if they have the same action, the same path parameters as text after decoding, and bodies that are equal as JSON values before any cleaning: order of keys does not count, order of arrays does, numbers compare by value, unknown fields count.

**The stored answer** has the status of the first one. Its values are those of the moment of the first answer, kept without masks; the masks are worked out again: a value is `null` if, and only if, at this moment §9.3 or §9.22 hides it from this caller. `key` is `null`. **(1.1)** For the new parts of a shape (§9.23): whether a `$when` was true, and which records a `$records` gave to this caller, stay as they were at the first answer; an object with `$of` stands for the record that the reference named then, and is `null` if, and only if, it named none, or that record or a record on the way is out of reach or the reference is hidden at this moment (for this the engine keeps what is inside it also when it was given as `null`); and from the list of a `$records` the records are left out that are now out of reach or whose `by` is now hidden. So a repeat can take records out of a list and never put one in. Steps 4 to 15 do not run, nothing changes, and it does not matter if the target is no longer in reach.

Only an accepted answer is stored: 200, 201, an `as_is` answer and a place in a Waiting list. A refused call stores nothing: the same key can be sent again, also with another body. Of two equal calls at the same moment one runs and the other waits for it and gets its answer; if the first is refused, the second runs.

*PostgreSQL:* unique index on (caller, scope, key).

### 9.6 Lifecycle

Entries `{field: "T.f", states, initial, moves, timed, status, code, message}`. This declares the field `f`: it is a required `choice` with options `states`, and must not be among the `fields` of `T`, nor declared by another entry, and no state is called `none` (load `duplicate_name`). `none` in `timed` is load `bad_name`. A type can have several.

**`moves[]`** `{action, from, to, roles, when, max_times, as_is}`. The target type of `action` must be `T` (load `bad_name`).

At **step 6**, if the target exists, for each Lifecycle of the target type and each entry of this action that has `as_is`, in the order of the sheet and whatever its `from`, `roles` and `when`: if `as_is` is true, the answer is 200 with the record as it is, in the shape of `answer`. Nothing changes.

At **step 7**, for each Lifecycle of the target type:
1. If no entry names this action, the Lifecycle does not touch it: the action is allowed in every state, also a final one, the state stays, and a created record gets `initial`.
2. Take the entries of this action whose `from` has the present state (`none` if the record does not exist) and whose `when` is true or missing. None: `bad_state`.
3. Of those, take the entries whose `roles` has the caller's role or is missing. None: `move_forbidden`.
4. The first of them is the move. If it was already made `max_times` times on this record: `too_many_times`.

`none` can be in `from` only for actions with mode `replace` or `upsert`; an action with mode `create` cannot be in `moves` (load `bad_pair`). `to` can be equal to the state: that is a move too.

**`timed[]`** `{from, at, to}`. While a record is in one of `from` and `at` is not `null`, the move is due from the instant `at` on (`at` ≤ `now`). Before each call the engine takes, of all moves due in the whole database, the one with the earliest `at`; at equal `at`, by code point order of `T.f`, then id, then order in `timed`. It applies the move with `now` = `at`: STORE (§8.2), the Follow-ons tied to it, the Unique keys, and the Waiting lists. Then it looks again, because a move can make another one due, until none is left. Before one call, each record makes each entry of `timed` at most once, so a circle of moves in the past does not go on for ever. `at` is worked out from the present record; it can be in the past when the record enters the state, and then the move is made before the next call.

If a timed move is refused (an effect of it breaks a rule), it is undone alone, the record stays in its state, the fault goes to standard error, and the engine goes on with the others. It is tried again before each later call.

Follow-ons can also change the state (§9.21); nothing else can. A state that is in no `from` of `moves` or `timed` of its Lifecycle is **final**.

### 9.7 Guard

Entries `{actions, require, error, roles, when, status, code, message}`. For the actions named, if the entry applies and `require` is not true (false or `null`), the call is refused with the reason `error`.

### 9.8 Time window

Entries `{actions, value, from, to, from_included, to_included, calendar, whole_until, step, roles, when, error, …}`. `value` is a `day` or a `time`. All conditions given must hold, else `outside_window`. If `value` is `null` the entry checks nothing.

- `from`, `to`: `value` ≥ and ≤ the limit, or > and < if `from_included`, `to_included` is `false`. If `value` is a `time` and the limit a `day`, the local day of `value` is compared. A `day` against a limit of type `time`: load `bad_type`. A limit that is `null` is not checked.
- `calendar`: the name of a Calendar, or `name(expr)`. A `time` must be in an open moment, a `day` must be an open day (§9.9).
- `whole_until` (needs `calendar`, else load `bad_pair`; same type as `value`): every moment of the stretch from `value`, included, to `whole_until`, **not included**, is open, or for days every day of it. So a stretch that ends exactly at closing time passes. If `whole_until` is not later than `value`, the window fails; if it is `null` it is not checked.
- `step` (`min` or `h`, above 0): the local time of day of `value`, counted on the clock face from 00:00, is a whole multiple of it, with seconds and milliseconds 0. `value` must be a `time` (load `bad_type`).

### 9.9 Calendar

`{week, exceptions, per}`. `week` is an object with keys `mon` … `sun` or a range such as `mon-fri` (it can pass the end of the week: `sat-mon`), to a list of `"hh:mm-hh:mm"`. A weekday named twice: load `duplicate_name`. A weekday not named is closed. The opening is 00:00–23:59, the closing 00:00–24:00. If the closing is not later than the opening it is on the next day; equal: load `bad_type`.

The **stretches** of a day are those that begin on it: from its opening to its closing instant, by §4.2, opening included and closing not. The open moments are the union of the stretches of all days; stretches that touch or overlap make one without a break. If a jump of the clock leaves nothing between the two instants, the stretch has no open moment, but it still counts for an open day.

`exceptions: {type, day, open, close, of}` names a record type and its fields: `day` (`day`, required), `open` and `close` (`time`). If there are records for a day, the hours of `week` for that day are not used, and its stretches are `[open, close)` of those records. A record with `open` or `close` `null`, or `close` not later than `open`, adds no stretch; if it is the only one, the day is closed.

`per: "T"`: one Calendar for each record of `T`. `week` is common to all; `exceptions.of`, a required `ref` to `T`, says whose exception it is (`of` and `exceptions` with `per` go together: load `bad_pair`). Such a Calendar is always named with its record, `name(x)`, and the others never (load `bad_type`). If `x` is `null` everything is closed.

An **open day** is a day that has at least one stretch.
- `next_open(c, t)`, with a `time`: `t` if it is open. If the local day of `t` has no stretch: the same local time on the next open day, even if that moment is not open. Otherwise the first open instant after `t`. With a `day`: the first open day from `t` on, `t` included. If nothing is found within 366 days: `null`.
- `open_days(c, a, b)`: how many open days `d` there are with `a` ≤ `d` < `b`. `time` arguments are turned into their local days. 0 if `b` is not later than `a`. Over 1000 days: `too_many`.

### 9.10 Unique key

Entries `{type, fields, while, status, code, message}`. Two records of the type that satisfy `while` (missing: all) cannot be equal in all `fields`. A `null` in one of the fields is different from everything. `fields` are stored fields, not `list` or `choices` (load `bad_type`); a live field is load `bad_pair`.

It is checked at step 14 **on the result of the whole call**: a call may break it for a moment and repair it, for example when a Follow-on closes the old record. A constraint that is checked at each `INSERT` or `UPDATE` does not obey this.

*PostgreSQL:* an exclusion constraint `EXCLUDE USING btree (a WITH =, …) WHERE (…) DEFERRABLE INITIALLY DEFERRED`, which can be partial and deferred at the same time.

### 9.11 Tally

Entries `{name, over, where, fn, field, order, limit}`. `over` is a record type, `A.charge` or `W.entry`. It reads all records of the type that satisfy `where` (missing: all), also those that the caller does not reach.

| `fn` | Result | No match |
| --- | --- | --- |
| `count` | how many | 0 |
| `count_distinct` | how many different values of `field`, without `null` | 0 |
| `sum` | sum of `field` (number), without `null` | 0 |
| `min`, `max` | of `field` (number, `day`, `time`, `month`), without `null` | `null` |
| `first`, `last` | the record that is first or last in `order` | `null` |

`field` is needed for all but `count`, `first`, `last`, and forbidden for those (load `bad_pair`). `order` is a list as in §9.23, default `["created asc"]`. For `last` the order is turned round, with the tie by id too, but records with `null` in it still come at the end; so a record with a `null` is taken only if there is no other.

- `where` cannot use `tally`, `calc`, `rate`, nor a live field that needs one of them (load `cycle`).
- `outer`: when a Tally is used inside a filter or a `live` field, its `where` has its own `row`; `outer` is the `row` of the place that asked. In other places `outer` is load `bad_name`.

**`limit`** `{max | min, actions, roles, when, error, …}`: at step 14 of these actions, `max`, `min` and the Tally are worked out on the result of the call. Refused with `over_limit` if the Tally is above `max` or below `min`. A limit, or a Tally, that is `null` refuses nothing. The Tally must give a number (load `bad_type`). So a `max` of 5 accepts the fifth and refuses the sixth. A limit is not checked in calls of other actions nor in timed moves.

### 9.12 Interval booking

Entries `{type, resource, from, to, amount, capacity, before, after, counts_in, state_field, status, code, message}`. `resource` is a `ref` field. `from` and `to` are two fields, both `day` or both `time`. In `amount`, `row` is the booking; in `capacity`, the resource. `counts_in` is a list of states of the Lifecycle of the type; missing: the record always counts. `state_field` is needed only if states are given and the type has several Lifecycles (load `bad_pair` if missing); the same holds for Assignment and Stock.

A record **counts** if its state is in `counts_in` and `resource` and `from` are not `null`. It keeps the stretch from `from` − `before`, included, to `to` + `after`, not included; `to` `null` means without end. (So with `before` and `after`, two bookings need both times between them.) At no moment may the sum of `amount` (default 1) of the counting records of one resource be above `capacity` (default 1) of the resource.

When a record is stored that counts, and it is new, did not count before, or its `resource`, `from`, `to` or `amount` changed:
1. `from`, `to`, `amount` or `capacity` against sense: `to` not later than `from`: `bad_stretch`; `amount` or `capacity` `null`: `no_value`; `amount` below 0: `bad_amount`.
2. If at some moment of its stretch the sum with it is above `capacity`: `no_room`.

It is checked at that write and not at the end of the call: a Follow-on that would free the resource later does not help. A `capacity` that is lowered later refuses nothing by itself.

With `day` fields, `before` and `after` are in `d` or longer (load `bad_type`). `resource` cannot be the `into` of an Assignment (load `bad_pair`).

*PostgreSQL:* if `amount` and `capacity` are missing, `EXCLUDE USING gist (resource WITH =, stretch WITH &&) WHERE (…)`, not deferred.

### 9.13 Unit assignment

Entries `{type, into, pool: {type, where}, order, keep: {states, from, to}, state_field, actions, none_free, roles, when, status, code, message}`. `into` is a `ref` field to `pool.type`, not required if `none_free` is `leave_null` (load `bad_pair`). An `into` that is required has this entry as its source (§9.1) in the actions named.

A record **keeps** the unit in `into` while its state is in `keep.states`; with `keep.from` and `keep.to` (fields, both `day` or both `time`, `from` required) only for the stretch `[from, to)`, where `to` `null` means without end. Two records never keep one unit, at the same moment if there is a stretch. This is watched among the records of `type` in this entry; a unit that two entries give out is not protected between them.

At step 12 of the actions named, if the entry applies and the record after the action is in `keep.states`:
- if it kept a unit before the action too, nothing is chosen and `into` stays as the action left it;
- else the units of the pool that satisfy `where` (missing: all) are sorted by `order` (§9.23, default order of id), and the first that is free, for the whole stretch, is written in `into`. None: `no_unit`, or `into` is `null` with `leave_null`.

When a record leaves the states, it keeps no unit any more, but `into` still says which one it had. If any STORE makes a record keep a unit that another keeps: `unit_taken`. `to` not later than `from`: `bad_stretch`. Steps 10 and 11 do not see the unit that will be chosen.

*PostgreSQL:* a partial unique index on `into`, or an exclusion constraint with the stretch.

### 9.14 Stock

Entries `{level: "I.f", claims, add, status, code, message}`. `level` is an `int` field of the item type `I`, required, not below 0. Only the creation of the item (by its input or `set`) and this mechanism write it.

**`claims[]`** `{type, states, state_field, items, item, quantity, when}`. While a record of `type` is in one of `states`, it claims items. `items` is a path from `rec`, to a `list` or to one `ref`. For a list, `item` is the field of the list item that refers to `I` (it can be missing if there is only one; load `bad_pair` if there are more), and `quantity` is an expression over `rec` and `item`. For one `ref`, the claim is that record, `quantity` (default 1) reads `rec`, and `item` its fields. The same item twice in a list: the quantities add up. A `null` reference claims nothing; a `null` quantity is `no_value`, a negative one `bad_amount`.

At each STORE of a record of `type`, and only then, the engine works out what the record claims now, over all entries of this Stock, compares it with what it claimed after its last STORE (which it keeps), and moves the difference: more claimed lowers the level, less raises it. So the claims of a record do not change when another record does.

**`add[]`** `{action, item, quantity, can_reduce, roles, when}`: `item` is an expression of type `ref` to `I`; the level grows by `quantity`. Negative without `can_reduce: true`: `bad_amount`. `null` in either: `no_value`.

If a level would fall below 0, `out_of_stock`. First all claims of the call's record are added up for each item, then the levels are changed in order of the item's id.

*PostgreSQL:* `CHECK (level >= 0)`.

### 9.15 Balance

Entries `{name, of, unit, opening, expires, entries}`. `balance.B(x)` is a whole number, `x` a `ref` to `of`. `unit` (`money` or `count`) is information for people.

**`entries[]`** `{on, holder, amount, floor, roles, when, status, code, message}`, `on` a trigger (§8.2). When it fires and the entry applies: `amount` 0 writes nothing, whatever the holder; else `holder` or `amount` `null` is `no_value`; otherwise a signed line is written for the holder. A negative one is refused with `below_floor` if the balance after it would be below `floor` (included: equal is accepted). `floor` missing is 0, `null` is no limit. A positive one is never refused. Several lines in one call are written one after the other, each seeing those before.

`opening` (default 0) is worked out once, when the holder's record is created, and written as its first line; it can be negative. A line is never changed or deleted.

**`expires`**: worked out for each positive line of `entries` and of Follow-ons, not for `opening`; `null` means never. The balance at a moment is found by going through the lines in the order in which they were written, each with the `now` of its call:
- before each line, and at the end with the present `now`, what is left of positive lines with `expires` ≤ `now` is lost;
- a negative line uses what is left of the positive lines, the one that expires first before the others (never is last; at equal time the older first); what it cannot cover is a debt;
- a positive line first pays the debt; the rest stays.

The balance is what is left minus the debt. Without `expires` this is the sum of the lines.

*PostgreSQL:* a table of lines, only `INSERT`; the holder's row or an advisory lock on it is locked before the floor is checked.

### 9.16 Receivable

Entries `{name, of, kinds, charges, payments, apply, order, excess}`. It declares the read-only type `A.charge` (`A` is `name`), with the fields `id`, `created`, `debtor` (`ref` to `of`), `amount` (`money`), `due` (`day`), `month` (month of `due`), `kind` (`choice` with options `kinds`; `null` if a charge gives none; without `kinds` always `null`, and a `kind` in the sheet is load `bad_name`), `period` (`day`, `null` if no Series made it), `lines` (list of `{label: text, amount: money}`), and the live fields `paid`, `left` (`money`), `status` (`choice` `open`, `paid`). It can be used in `to` of a `ref`, in Views, Tallies, Visibility and `for_each`; no action writes it.

**`charges[]`** `{on, debtor, amount, due, kind, lines: [{label, amount}], roles, when}`. When the trigger fires, one charge is written. `debtor`, `amount` or `due` `null`: `no_value`. `amount` or the amount of a line below 0: `bad_amount`. `kind` and `label` are literals. The engine does not compare the lines with the amount.

**`payments`** `{on, debtor, amount, date, charge, counts_while}`: `on` is the name of an action with mode `create` (load `bad_pair`); its target is the payment. `debtor`, `amount`, `date` (a `day`) and `charge` are worked out once and kept. With `apply: named`, `charge` (type `ref` to `A.charge`) is needed and `debtor` forbidden, it is that of the charge; with `oldest_first` the reverse (load `bad_pair`). `amount` below 0: `bad_amount`; a `null`: `no_value`. A payment **counts** while `counts_while` is true (missing: always) and, on a given `today`, only if `date` ≤ `today`.

**Cover.** A charge is *due* when `due` ≤ `today`.
- `oldest_first`: take the sum of all payments of the debtor that count. Go through the due charges in `order` and cover each with what is left of the sum, the last one perhaps in part. `paid` is what covers a charge. A charge that is not due has `paid` 0. What remains is `credit`. It is worked out again at each read, so the result depends only on what exists, not on the order in which it was typed.
- `named`: `paid` is the sum of the counting payments that name the charge, due or not. `credit` is 0.

`order` is a list of fields of the charge (`due`, `month`, `kind`, `created`, `amount`), ascending, `null` last, then id; default `["due", "kind", "created"]`. It is only for `oldest_first` (load `bad_pair`).

`left` = `amount` − `paid`. `status` is `paid` if `left` is 0, so a charge of 0 is `paid` from the start. `account.A(x)` gives: `owed`, the sum of `left` of the due charges; `total_open`, that of all charges; `credit`; `open_due_count`, how many due charges are `open`. All use `today` of the call.

**`excess`** (default `refuse`): with `refuse`, a payment is `overpaid` if its amount is more than `owed` of the debtor, or with `named` more than `left` of the charge; for this check, the payments made before count whatever their `date`. With `credit` nothing is refused. `named` needs `refuse` (load `bad_pair`). A payment for which `counts_while` is false when it is created is not checked. With `named`, a later STORE of a payment that makes `paid` larger than `amount` is `overpaid` too.

*PostgreSQL:* charges and lines only `INSERT`; the debtor is locked when a payment is written.

### 9.17 Calculation

Entries `{name, steps}`. Each step is an object with one of these keys and an optional `when`; a step whose `when` is not true is passed over. The amount begins at 0.

| Step | Effect |
| --- | --- |
| `start: expr` | the amount is `expr`. Only as the first step (load `bad_pair`) |
| `add: expr` | adds |
| `lines: {items, quantity, unit_price: [expr, …]}` | for each item adds `quantity` × the first of `unit_price` that is not `null` |
| `time: {from, to, unit, round, rate}` or `{length, unit, round, rate}` | adds `elapsed(from, to, unit, round)` × `rate`; **0 units if `to` is not later than `from`**. `length` is a whole number of minutes: the units are `length`/1 or `length`/60, rounded `up` or `down`, 0 if negative; only with `minute` and `hour` (load `bad_type`) |
| `each_day: {from, to, rate}` | `rate` is the name of a Rate table. For each day from `from` until the day before `to`, adds its value with `period` = that day. Nothing if `to` is not later than `from`. Over 1000 days: `too_many` |
| `percent: expr` | the amount × (100 + `expr`) / 100 |
| `times: "a/b"` | the amount × that fraction of two whole numbers above 0 |
| `at_least: expr`, `at_most: expr` | not below, not above it. `null`: passed over |
| `round: mode`, `to: n` | to a multiple of `n` (default 1), by §3.4 |

The last step must be `round` without `when` (load `bad_pair`). The result is whole. A `null` in any other step makes the amount `null`, and it stays `null` until the end.

`items` is a path from `input`, `rec` or `new` (or `row`) to a `list`, or to one `ref`. For a `ref`, there is one item, that record, and `item.f` are its fields; a `null` reference is no item. `prior(l, item.f).g`, only here, is field `g` of the first item of the list `l` whose field `f` is equal to `item.f`, or `null` if there is none. `l` is any `list` reached by a path from `rec`, `new` or `input`, not necessarily the one of `items`; its items must have a field `f` of the same `ref` type (load `bad_type`).

A Calculation can use only those before it in the sheet (load `cycle`).

### 9.18 Rate table

`rates.R` is `{gives, keys, rows, mode, missing, status, code, message}`. `gives` is `int`, `money`, `decimal`, `bool`, `text` or `duration`. `keys` has 1 to 4 `{read, match}`, `match` `exact` (default) or `band`. A band is over a number, `day` or `time`.

**`rows`** is one of:
- a list of `{keys: […], value, valid_from}`, one element of `keys` for each key: the literal value for `exact`, `{from, to}` for `band`;
- `{type, keys: […], value, valid_from}`, with names of fields of a record type: a name for `exact`, `{from, to}` with two names for `band`. All records of the type are rows. The fields for `exact`, `from` and `value` must be `required` (load `bad_type`).

A row matches if every exact key is equal and every band has `from` ≤ key < `to`; `to` `null` or missing is no end. A key that is `null` matches nothing. `valid_from` is a `day`; `null` or missing means always. A row is valid if `valid_from` ≤ the reference day, which is `period` inside `each_day` and `today` elsewhere.

Two rows **overlap** if for each key the values are equal or the bands have a common point, and they have the same `valid_from` (missing equals missing). In a list: load `bad_pair`. In records: `rate_overlap` when the second is stored.

- `pick` (default): of the rows that match and are valid, the one with the latest `valid_from` (missing is the earliest); its `value` is the result.
- `graduated`: exactly one `band` key, over a number (load `bad_pair`), `gives` a number. Take the valid rows whose exact keys match, and of these only those with the latest `valid_from`. The result is the sum over them of `value` × the part of the key's value that lies between `from` and `to`. If the key is `null` or below 0, or some part of the way from 0 to it is in no row: missing. At 0 the result is 0. If the key is a `decimal`, the result is a `decimal`, and `gives` must be so too (load `bad_type`).

`missing`: `refuse` (default) refuses with `rate_missing`; `{"value": v}` gives `v`, which can be `null`.

### 9.19 Series

Entries `{on, for_each, every, first, count, until, calendar, creates, amount, leftover_to, past, on_conflict, roles, when, status, code, message}`. `on` is the name of an action.

**Periods.** `every` is `{unit, n, weekdays}`, `unit` `day`, `week`, `month` or `year`, `n` at least 1 (default 1). `first` is a `day`. The periods are `first` + i × `n` units for i = 0, 1, 2 …, always counted from `first` (from January 31 by months: January 31, February 28, March 31). With `weekdays` (only with `week`, load `bad_pair`): the named weekdays of the week of `first` and of every `n`-th week after it, without days before `first`. Either `count`, how many periods, or `until`, the last day that a period may begin on, **included** (exactly one, load `bad_pair`). `count` 0 or negative, or `until` before `first`: none. `first`, `count` or `until` `null`: `no_value`. `past: skip` then leaves out the periods before `today` (they were counted in `count`); default `keep`.

**Subjects.** With `for_each` `{type, where}`: each record that satisfies it, in order of id, is `row`. Without it there is one round without `row`.

**`creates`** is `{type, fields}`, a record with these fields as expressions; or `{charge: "A", debtor, due, kind}`, a charge (`due` default `period`). `amount` is `{same: calc}` or `{split: calc}`, the name of a Calculation, worked out once for each subject; needed for a charge. For a record, `amount.into` names the field that takes it. With `split`, the amount of the subject is divided among **its** periods: each gets the whole part, and `leftover_to` (the `first` or the `last` of the periods that are created, default `last`) gets the rest too. A `null` amount is `no_value`, a negative one with `split` or a charge is `bad_amount`.

All of this is worked out at step 10, before any write. Then the records are created at step 12, subject by subject, periods ascending, each through STORE with only its `initial` state (a move from `none`). They start no Follow-ons. More than 1000 periods × subjects: `too_many`, before anything is written.

**Conflicts**, looked at for each record when it is created, in this order:
- the target already has a record of this entry for this subject and period: `period_exists`;
- `calendar` is given (as in §9.8) and `period` is not an open day: `closed_day`;
- an Interval refuses it: its reason;
- only with `skip`: a Unique key of its type is broken at that moment: `duplicate`; then a Tally `limit` for this action whose `over` is its type is broken at that moment: `over_limit`. Without `skip` both wait for step 14.

With `on_conflict: refuse_all` (default) the call is refused. With `skip` that record alone is undone and left out. Any other refusal refuses the call in both cases. `skip` with `split`: load `bad_pair`, because the parts would not add up.

*PostgreSQL:* unique index on (entry, target, subject, period).

### 9.20 Derived field

Entries `{field: "T.f", value, worked_out, roles, when}`. The field is declared in `T`, with its type; at most one entry for each `live` field, and a field cannot be both live and stored (load `duplicate_name`).

- `worked_out: "live"`: never stored; its value at each read is `value` with `row` = the record. No `roles` or `when` (load `bad_pair`), no `required`, `default` or limits.
- `worked_out: {"on": [triggers]}`: worked out when one of the triggers fires for a record of `T` (load `bad_type` if it is about another type), then stored. If the entry does not apply, or no trigger fires, the field keeps its value (`null` or its default in a new record). It counts as a source of a required field if a trigger is the creating action, without `roles` and `when`, or the move from `none`.

**A live field can be used wherever a stored field of the same type can be read**: in expressions, filters, sorting, totals, shapes. Not in: Unique keys, `while`, `number.per`, the fields of Interval, Assignment and Stock, `counts_while`, record rows of a Rate table, `find` (load `bad_pair`); nor in `where`, `field` or `order` of a Tally if it needs a `tally`, `calc` or `rate` (load `cycle`).

### 9.21 Follow-on

Entries `{after, when, roles, each: {type, where}, do: […]}`. `after` is a trigger. It fires for the target of the action, or for a record that makes a timed move; never for records that a Follow-on or a Series wrote, nor for items with their own type. For a trigger `move` this means: a move of the target, or a timed move.

At step 13, for each entry in the order of the sheet: work out `when`; with `each`, find all records that satisfy `where` now, after the writes so far, and treat them in order of id (the list is fixed before the first one is changed); without `each`, run `do` once.

For one record reached, **`row` is that record as it is just before this entry changes it, and stays so for the whole `do`**; `rec` and `new` are the record that started the Follow-on, before and after. The elements of `do`:
1. All `{move: {field, to}}`, `{set: {f: expr}}` and `{add_items: maker}` **(1.1)** together make one change, one STORE of the record reached. The makers (§9.1) are worked out before that change, in their order, and add to the list as it is in `row`. In that STORE, and in the entries it sets off, `rec` and `new` are the record reached (§8.2). They need `each` (load `bad_pair`).
2. Then the others, in their order: `{create: {type, fields, make_items}}`, a new record through STORE, with the items of its makers **(1.1)**; `{entry: {balance, holder, amount, floor}}`, as §9.15; `{charge: {receivable, debtor, amount, due, kind}}`, as §9.16.

- `move`: `{"move": {"to": "cancelled"}}`, with `field` if the type has several Lifecycles. If the record is already in that state there is no move. If it is in a **final** state: `final_state`. Otherwise it moves, whether or not `moves` has such an entry; `roles`, `when` and `max_times` of `moves` do not count.
- No Guards, Windows, `roles` of actions or Visibility. All rules of STORE apply, and any refusal refuses the whole call. The Unique keys are checked at step 14.

### 9.22 Secret code

Entries `{field: "T.f", make_on, length, alphabet, valid_while, check: {action, input}, max_wrong, in_a_row, lock, lock_clock, status, code, message}`. `field` is a declared `text` field, not `required`, without `default` (load `bad_pair`). The target type of the actions in `make_on` is `T` (load `bad_name`). At step 12 of each action in `make_on` a new code is stored: `length` (4 to 64) characters, each drawn independently from a secure source, from `0`–`9` with `digits`, or from `A`–`Z` and `0`–`9` with `letters_digits`. The count of wrong tries becomes 0 and a lock ends.

No expression may read the field (load `bad_name`); a shape may. If `valid_while` (missing: true) is false for the record at the moment of the answer, it is given as `null`.

At step 9 of `check.action`, whose target type is `T`, with the input `check.input` (type `text`, load `bad_type`):
1. If the record is locked: `code_locked`. The try does not count.
2. If the record has no code or `valid_while` is false: `wrong_code`. The try does not count.
3. If the input is equal to the code: with `in_a_row: true` (default) the count becomes 0, if the call is accepted. Go on.
4. Otherwise the count grows by 1 and `now` is kept as the last wrong try: `wrong_code`. If the count is now `max_wrong`, the record is locked until that time + `lock`. The try that causes the lock still gets `wrong_code`.

**`lock_clock` (1.1)** says which clock the points above mean by `now`:
- `server` (default, and the only one in version 1.0): the clock of §4.4, also when the action has `clock.input`;
- `call`: here and in `code_matches`, the `now` of the call, that is, the value of `clock.input` of `check.action`. Without `clock.input` in that action: load `bad_pair`. If the `roles` of that action are not exactly `["admin"]` (also if it has none): load `bad_pair` (corrected on 2026-12-25). The time kept as the last wrong try is then the later of the present one and the one kept before, so a try with an earlier time does not shorten a lock. When a try with a time at or after the end of the lock is wrong, or is right and its call is accepted, the lock is gone for every later call, also for one with an earlier time. Tries at the same moment are judged one after the other, in some order, each with its own time. The end of a lock may lie after the year 2999; that is no `overflow`.

**Danger of `call`:** who chooses the time also chooses when the lock ends. A caller who may write any time writes one after the lock and goes on guessing, and the lock protects nothing; a wrong try with a time far ahead locks the record until then for the honest ones. That is why only the back office may have it, for what it types in afterwards. An inspector guessed without limit at a code that a customer sends with a time of their own; until then this was only a warning. A Window does not help: `now` in it is the same value.

When the lock ends (`now` ≥ that time) the count begins again at 0. With `in_a_row: false` a right code does not change the count.

Counting must happen in a transaction that is committed before the answer, also when the call is refused, exactly once for each call whatever the retries (a try inside a Waiting list never gets here), and none may be lost when many tries arrive at once: of n wrong tries at the same moment on an unlocked record with count 0, exactly min(n, `max_wrong`) get `wrong_code` and the others `code_locked`.

`code_matches`, in `as_is` of the checked action, is true if the record is not locked, has a code, and the input is equal to it; it does not look at `valid_while` and counts no try.

### 9.23 View, shapes and sorting

`views.V` is `{route, roles, params, unknown, part | parts, errors}`. `params` are declared as the `input` of an Action (without inheriting; `by` is allowed), and are read from the path if it has the name, else from the query. A name sent twice in the query: `bad_input`. `part` is one part, whose value is the whole body; `parts` is an object from name to part, and the body is an object with these names. The status is 200.

| Part | Value |
| --- | --- |
| `{"one": {type, find, fields}}` | the record in reach that `find` gives (as in §9.4; `find` must be given), else `not_found` for the whole View |
| `{"list": {over, where, latest_per, sort, fields, page}}` | an array of the rows in reach |
| `{"total": {over, where, fn, field}}` | one value: `fn` as in §9.11, without `first` and `last`, over the rows in reach |

- **A parameter that is not sent does not filter.** In a `list` and a `total`, `where` is cut at the `and`s that are outside all brackets, unless it has an `or` outside all brackets, and then it is one piece. A piece that names a parameter that was not sent and has no default counts as true.
- `latest_per: {by: [fields], order: […]}`: of the rows in reach, for each group with equal `by` (`null` equals `null`) only the last in `order` stays, as `last` in §9.11. After that comes `where`.
- `page: {size, param}`: at most `size` rows. The page is the query parameter `param` (default `page`), a whole number from 1; missing is 1, wrong is `bad_input`; past the end the list is empty. Without `page` all rows are given. `param` cannot be a name of `params` (load `duplicate_name`).

**Sorting.** `sort`, and every `order`, is a list of `"path"`, `"path asc"` or `"path desc"`, over stored or live fields, through at most 3 references. `asc` is the default. Numbers, `day`, `time`, `month` by value; `false` before `true`; `choice` by rank; text by §3.3; `ref` by id; `created` by id. **`null` always comes last, with `asc` and with `desc`.** `choices`, `duration` and `list` cannot be sorted (load `bad_type`). The last tie is broken by id, ascending.

**Shape** (`fields` of a part, `answer` of an action): a JSON value made of
- a string: a path from the record, `id`, `created`, `price`, `kayak.name`; its value;
- an object: an object with the same keys and the value of each shape;
- `{"$list": "path", "$fields": shape}`: the array of the items of a list, each with the shape, whose paths begin at the item. **(1.1)** With a path as `$fields`, `{"$list": "stops", "$fields": "name"}`, it is an array of plain values (this was already so in version 1.0).

**Shapes over other records (1.1).** Three more forms. They can stand only as the value of a key of an object, not as the whole `answer` or `fields`, nor as the whole `$fields` of something else (load `sheet_shape`). *The record at that place* is the one from which the paths around it begin.
- `{"$of": "path", "$fields": {…}}`: the object `$fields` for the record that the `ref` at `path` points to; the paths in it begin at that record. The whole is `null` if the reference is `null`, if a `ref` on the way is, if a record on the way or the record itself is out of reach, or if `hide` hides one of these `ref` fields from this caller. `path` must end in a `ref` (load `bad_type`).
- `{"$when": expr, "$fields": {…}}`: the object, or `null` as a whole if the expression is not true. With `$of` in the same object, `$when` is looked at first and reads the record at that place, not the one of `$of`. `$when` gives form and does not protect: it reads true values, also of hidden fields, and what must stay secret goes in `hide`.
- `{"$records": {over, by, where, sort, max}, "$fields": shape}`: the array of the records of type `over` (a record type, `A.charge` or `W.entry`) whose `ref` field `by` points to the record at that place, that are in reach of the caller, and that satisfy `where` (missing: all). `by` is a stored field, a `ref` to the type of that record (load `bad_type`). A record whose `by` is hidden from the caller is not in it. `sort` as below, default order of id. With `max` (1 to 1000) only the first `max` in that order, and nothing in the answer says that there are more; without it all. `$fields` missing: the default shape of `over`. None: `[]`.

In them:
- The record at a place can be the one of the answer, of a row of a `list`, of a `$of`, of a `$records`, or an item with its own type; not a plain item, which has no `id` (`$records` there: load `bad_type`; `$of` and `$when` are allowed, with paths and `item` from the item).
- **Depth.** The references of `$of` count together with those of the paths inside it: at most 3 from the record where the shape begins, or from the nearest `$records` or `$list` around. A `$records` can stand inside another, and no deeper. Beyond: load `too_complex`.
- **Visibility.** The rows and masks of §9.3 hold for each record at every depth, for this caller. `$records` over an item type obeys the `rows` of that type, while a path to the `list` shows the items with their parent; hiding the `list` field does not hide them from a `$records`. A path without `$of` that goes through a hidden `ref` works as in version 1.0: the mask is that of the last field of the path.
- **Size.** All `$records` of one answer together give at most 10 000 records, counted after `max`; more: `too_many`. In an action this refuses the call and undoes it, so a list that grows for ever has a `max` in the answer of an action.
- In the answer of an action they show the state of the end of step 15, like the rest. `key` (§9.2) cannot be read inside them (load `bad_name`). As keys of an object, `$list`, `$fields`, `$of`, `$when` and `$records` make only these forms; any other key is an ordinary one.

A path to a `list` gives its items with all their fields (for an `items_type`, also `id`, without the `parent`). Items with their own type are shown whenever their parent is, whatever the `rows` of their type; its `hide` applies. The default shape is an object with `id`, all fields declared in the type, and its Lifecycle fields; not `created`. Values that a shape cannot name (balances, accounts, tallies) come through live fields. Other top values than an object are legal: the shape `"code"` gives a bare string.

### 9.24 Waiting list

Entries `{name, for, group, order, max_length, give, if_refused, status, answer}`. `for` is an action. It declares the read-only type `W.entry` (`W` is `name`), with the fields `id`, `created`, `person` (`ref` to the actor type), `group` (type of the expression `group`, not `list`, `choices` or `decimal`: load `bad_type`), `state` (`choice` `waiting`, `offered`, `given`, `lapsed`) and `offer_until` (`time`). It can be used like `A.charge`. A sheet without `actor`, an action in two Waiting lists, or a `for` that a Secret code checks: load `bad_pair`.

**Entering.** When a call of `for` is refused with `over_limit`, `out_of_stock`, `no_room` or `no_unit`, everything it did is undone, and then, in the same transaction (from a savepoint, so that no place can become free in between):
- the caller has no record (`admin`, `public`), or `group` is `null`: the refusal stands;
- the caller already has an entry `waiting` or `offered` for this group: `already_waiting`;
- `max_length` entries (`null` or missing: no limit) of this group are `waiting`: the refusal stands;
- otherwise an entry `waiting` with the input (lists of values included) is stored, and the call is accepted with `status` (200, 201 or 202; default 202) and the shape `answer` of the entry (default: `id`, `created`, `group`, `state`).

**Giving.** After step 14 of each accepted write call (not one that entered a list, nor an `as_is` or repeated answer), and after each timed move, in the same transaction, for each Waiting list in the order of the sheet and each group that has `waiting` entries, by its lowest entry id: go through these entries in `order` (paths from the entry, default arrival) and **try** each one. To try is to run `for` as that person, with the role they have now, the stored input (path parameters included, after cleaning, with the records that it named) and the present `now`, steps 1, 2, 5 to 14, inside a savepoint, without repeat key and without entering or giving again. Accepted (an `as_is` counts): with `at_once` it stays, and the entry is `given`. Refused for any reason: it is undone, the entry stays `waiting`; with `if_refused: skip` (default) the next one is tried, with `stop` this group is finished.

If the person themself calls `for` again for the group and is accepted, their entry becomes `given`.

**`give: {"offer": duration}`**: the try is undone also when it is accepted, and the entry becomes `offered` with `offer_until` = `now` + duration. An offer holds the place in this way: while there are offers in a group, a call or a try of `for` by another person for that group is accepted only if after it the stored calls of all persons with an offer in the group could still be accepted one after the other, in the order of their offers; the engine tries them in a savepoint and undoes it. If not, the call is refused with the reason that the failing try had, and enters the list if it can. The person accepts by calling `for`. At `offer_until` the entry becomes `lapsed`; this is a timed move, ordered as `W.entry.state`, and giving follows it. An offer does not hold the place against other actions.

*PostgreSQL:* partial unique index on (list, person, group) for `waiting` and `offered`.

## 10. Examples

The sheets of version 1.0 stay as they were (`"norm": 1`) and an engine of version 1.1 answers them the same. Each example is a sheet, `examples/<name>.sheet.json`, and its calls, `examples/<name>.calls.json`. A calls file has `admin_key`, used as the value of the environment variable of the sheet, and `calls`, to be sent in order to an engine in test mode that began with an empty database. Each call has `now` (sent as `X-Engine-Now`), `as` (missing: no key; `admin`; or a name saved before, whose value is the key), `method`, `path`, `headers`, `body`, and the exact `status` and `answer`. In `answer`, `{"$save": "x"}` accepts any value and keeps it; later `{"$is": "x"}` stands for it, and `<x>` in `path` or alone in a string of `body` too (with its JSON type). Answers are compared as JSON values, with all keys.

| Sheet | Business | Mechanisms |
| --- | --- | --- |
| `kayaks` | hires kayaks by the hour on a canal | Record, Actor, Visibility, Action, Repeat key, Lifecycle, Window, Calendar, Unique key, Interval, Calculation, Rate table, Derived field, View |
| `pottery` | evening classes paid with credits | Tally, Balance, Follow-on, Waiting list, Guard, live fields, moves made by others |
| `trails` **(1.1)** | night walks for teams, typed in the next morning | lists of values, items made by the engine, `$of`, `$when`, `$records` in two levels, lock with the clock of the call |
| `allotments` | rents garden plots, sells compost; no keys | Series, Receivable, Stock, Secret code, timed moves, graduated Rate table, reference by natural key, input clock |

