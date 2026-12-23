#!/bin/sh
# place.sh RUN_DIR: puts next to an author's file the kit that it imports, so score.mjs can load it.
lab="$(cd "$(dirname "$0")/.." && pwd)"; mkdir -p "$1/kit"
cp "$lab"/kit/*.mjs "$1/kit/"; cp "$lab/../suites/lib.mjs" "$1/kit/lib.mjs"; cp "$lab/../src/psp.mjs" "$1/kit/psp.mjs"
