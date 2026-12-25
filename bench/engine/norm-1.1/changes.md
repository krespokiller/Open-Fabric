# From version 1.0 to 1.1

A sheet with `"norm": 1` loads and answers as before; the schema checks it with the definitions of 1.0. The new parts need `"norm": "1.1"` (a string). Nothing was taken away. All calls below are in `examples/trails.*.json`, except where "not in the example" is written.

| # | Change | Sections of norm.md | In the schema |
| --- | --- | --- | --- |
| 0 | `norm` is `1` or `"1.1"`; an engine 1.1 starts on the data of its own 1.0 with an equal sheet | top, 1.2, 6.1 | `Sheet`, `Sheet11` |
| 1 | list of plain values in the input; `position` of an item | 3.1, 5.4, 9.1, 9.4, reason `repeated_value` in 7 | `ValueList11`, `Value11`, `Field11` |
| 2 | object that is `null` as a whole: `$of`, `$when` | 5.2, 9.23, repeat in 9.5 | `ShapeValue11` |
| 3a | records that point to the one shown: `$records` | 5.2, 9.23, 9.5, limits in 7 | `ShapeValue11` |
| 3b | items made by the engine: `make_items`, `add_items` | 5.2, 8.1 (step 10), 9.1, 9.21 | `Maker11` |
| 4 | `lock_clock` | 9.22, 9.4 (Clock) | `Code11` |

## 1. A list of plain values

```json
"input": {"members": {"type": "list", "of": {"type": "text", "clean": ["trim"]}, "repeats": "refuse", "min_items": 1, "max_items": 6,
                      "as_items": {"list": "members", "field": "name"}}},
"answer": {"members": {"$list": "members", "$fields": "name"}}
```

- `{"members": ["Una", "Per"]}` gives 201 `{"members": ["Una", "Per"]}`; `["Ana", "Bo", " Ana"]` gives 400 `{"error": "repeated_value", "message": "repeated_value"}`.
- With `"repeats": "keep"`, `["Lighthouse", " Old crane", "Lighthouse"]` is stored as three items and shown as `["Lighthouse", "Old crane", "Lighthouse"]`. `repeats` has no default.
- To do: parse it at step 4 (`repeated_value` only if nothing gives `bad_input`), check references at step 5, copy as items at step 10 a), fill `position`; the functions `count`, `count_distinct`, `has`; `item.value`, `item.position` in `lines` of a Calculation. The shape with a path in `$fields` is of 1.0.

## 2. An object that is null as a whole

```json
"leader": {"$of": "leader_id", "$fields": {"name": "name"}},
"finished": {"$when": "row.status = 'finished'", "$fields": {"at": "finished_at"}}
```

- With a leader who is in reach: `"leader": {"name": "Siv"}`. Without one, or out of reach: `"leader": null`, not `{"name": null}`. Before the end: `"finished": null`.
- To do: also in a repeated answer. `$when` stays as it was; reach is looked at again.

## 3a. Records inside an answer

```json
"teams": {"$records": {"over": "Team", "by": "trail_id", "where": "row.created > now - 1y", "sort": ["name"]},
          "$fields": {"name": "name", "cheers": {"$records": {"over": "Cheer", "by": "team_id", "sort": ["created desc"], "max": 3}, "$fields": "words"}}}
```

- `GET /trails/1` as Siv, who reaches one of the two teams: `"teams": [{"name": "Owls", "cheers": ["Hoot!"]}]` (the example shows one more key).
- To do: rows and masks of the caller at each depth, two levels at most, 10 000 records in one answer. A repeated answer can lose records and never gains one.

## 3b. Items made by the engine

```json
"make_items": [{"list": "card", "for_each": {"type": "Post", "where": "row.trail_id = input.trail_id", "order": ["place"]}, "max": 10, "fields": {"post": "each.name"}}]
"do": [{"add_items": {"list": "honours", "max": 1, "fields": {"team": "rec.id"}}}]
```

- `POST /teams` gives `"card": [{"box": 1, "post": "Lighthouse"}, {"box": 2, "post": "Old crane"}, {"box": 3, "post": "Lighthouse"}]`; after the first team has finished, the trail has `"honours": [{"place": 1, "team": "Owls"}]`.
- Not in the example: `{"list": "tickets", "times": "input.how_many", "max": 50, "fields": {"number": "turn"}}` with `how_many` 51 gives 409 `too_many`, and nothing is stored.
- To do: `make_items` of an action after `set` and before the stored Derived fields; `add_items` in the same change as `move` and `set`; the rules of the list on the whole list at step 12; at most 1000 made items in one call.

## 4. The clock of the lock

```json
"clock": {"input": "at"}
"codes": [{"field": "Team.pin", "max_wrong": 1, "lock": "30min", "lock_clock": "call", "…": "…"}]
```

- All sent the next morning: wrong pin with `at` 20:00Z gives 409 `wrong_code`; the right one with 20:10Z gives 409 `code_locked`; with 20:30Z it gives 200.
- To do: keep the later of the two times as the last wrong try. The default `server` is the behaviour of 1.0. **Who chooses the time can end the lock, or lock the record far into the future: only for callers trusted with the clock.**

## Correction of 2026-12-25

`lock_clock: "call"` loads only if the `roles` of the checked action are exactly `["admin"]`; else `bad_pair`. An inspector showed that a customer who sends the time can guess at a code without end.
