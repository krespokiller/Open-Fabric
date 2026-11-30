# Prompt given to the author of the service mutants (2026-11-30)

Kept word for word. The author is an AI agent that has not read the hidden suites.

---

You write a catalog of mutants of the reference checkout service, one per rule of the task that lives outside the five slots, for Next.js and for Django. A later run, with no model, installs each mutant and asks which gauges catch it. The question is whether the hidden judge sees every rule of the full task.

## Never open

`bench/suites/hidden.mjs`, `bench/suites/hidden2.mjs`, any `metrics.json`, anything under `bench/results/`.

## Read

- `CLAUDE.md` (repository root).
- `bench/task/task.md`, whole. It is the only source of rules.
- `bench/controls/mutants/rules.json`: the 27 rules of the five slots, already measured. Do not repeat them.
- The references: `bench/stacks/nextjs/gold/` and `bench/stacks/django/gold/`. The slot files are `lib/of/{cart,discount,ledger,signature,webhook}.ts` and `core/{cart,discount,ledger,signature,webhook}.py`. Your mutants edit any other file of the reference, never a slot file.

## What to write

One file: `bench/controls/mutants/service-rules.json`.

```json
{
  "ID1": {
    "area": "idempotency",
    "description": "One line: what the mutant does wrong.",
    "task": "The sentence of task.md that states the rule, copied word for word.",
    "edits": {
      "nextjs": [{ "file": "lib/of/handlers.ts", "find": "exact text", "replace": "new text" }],
      "django": [{ "file": "core/views.py", "find": "exact text", "replace": "new text" }]
    }
  }
}
```

- **The rule list.** Every rule of `task.md` that a client of the service could observe and that is not one of the 27 slot rules: every status code and error code, every field of a response, stock reservation and return, idempotency, the call to the payment provider, event de-duplication, the ledger summary, authentication, validation of the other endpoints, ordering and anything else the text states. One rule per entry. Be exhaustive: a rule missing from the list is not measured.
- **IDs.** Two capital letters for the area and a number: `ID1`, `ST2`. Do not use `S`, `W`, `D`, `C`, `L` followed by a digit.
- **One rule per mutant.** The mutant removes or inverts exactly that rule and nothing else. The smallest edit that does it.
- **`find` is exact text that occurs exactly once in the file.** `file` is relative to the `gold` folder of the stack. Several edits are allowed when one rule needs them.
- **The mutant must build and start,** and behave like the reference for every other rule.
- **Both stacks get the same rule.** If a rule cannot be mutated in one stack (the framework enforces it), leave that stack out of `edits` and say why in a `"note"` field.
- **A rule a client cannot observe** over HTTP (only visible in the database) still gets its entry, with `"note": "not visible over HTTP: ..."`.

Check every edit yourself: for each one, the `find` text occurs exactly once in the file, and after the replacement the file is still valid code (`node --check` does not read TypeScript; read the result carefully, and for Python run `python -m py_compile` on a copy outside the repository).

## Constraints

- Create `bench/controls/mutants/service-rules.json` and nothing else. Do not edit the references.
- Do not run Docker or a model. Do not commit. Do not run repository-wide formatters or installs.
- English, plain short sentences. No usernames, absolute paths or hostnames.

## Report

- The number of rules, per area, and how many have both stacks.
- The list of IDs with their one-line descriptions.
- Rules of the task you left out, and why.
- Any sentence of the task that can be read two ways.
