#!/usr/bin/env bash
# All the tests of the chassis, with one command:  test/run.sh
# Needs a PostgreSQL where databases can be created: PG_ADMIN_URL. Uses the port 18430 for the example.
set -euo pipefail
cd "$(dirname "$0")/../example"
export PG_ADMIN_URL="${PG_ADMIN_URL:-postgres://postgres@127.0.0.1:55433/postgres}" NEXT_TELEMETRY_DISABLED=1
rm -rf lib/chassis && cp -r ../lib lib/chassis
[ -d node_modules ] || npm ci --no-audit --no-fund
echo '== types: the misuses of test/misuse.ts do not compile'
cp ../test/misuse.ts lib/misuse.ts && trap 'rm -f lib/misuse.ts' EXIT
npx tsc --noEmit -p .
rm -f lib/misuse.ts
echo '== the library, against PostgreSQL'
node --import ../test/loader.mjs --test --test-reporter=spec --test-concurrency=1 ../test/unit.test.ts ../test/repairs.test.ts ../test/second.test.ts
echo '== the example, built and served by Next.js without a database at build time'
env -u DATABASE_URL npx next build >/dev/null
node --import ../test/loader.mjs --test --test-reporter=spec ../test/example.test.ts
