# The engine (prototype of E29)

A sealed program that runs the server of a small business from an order sheet, with no code for each business. It is an instrument of [E29](../../experiments/E29-idea-to-application/README.md), stage 1, and not the product.

| Folder | Holds |
| --- | --- |
| [`norm/`](norm/) | The exact form of an order and of every answer: `norm.md`, its schema, three examples, and the wishes that were left out. Written by an agent on 2026-12-24 from the 24 frozen mechanisms, with no ability added |
| [`norm-1.1/`](norm-1.1/) | The norm with the four abilities that stage 1 showed to be missing. `changes.md` has them on one page |
| [`orders/`](orders/) | The orders of five businesses, written from their briefs before any engine existed, with the walk of each rule and the gaps |
| [`orders-1.1/`](orders-1.1/) | The same five for the norm 1.1. Building and canteen did not change |
| [`go/`](go/) | The engine in Go, by an agent that had only the norm and the public half of the gauge |
| [`rust/`](rust/) | The engine in Rust, by another agent that had the same and never saw the one in Go |
| `exam.mjs` | Runs an engine with the order of a business and gives it the exam of that business. Counts only |

This folder does not enter the hash of the experiments: no campaign uses it yet.
