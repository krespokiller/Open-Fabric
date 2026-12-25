#!/bin/sh
# Runs the 40 calls of ../norm11/examples against the engine: a process and an
# empty database for each sheet. TEST_DATABASE_URL names the PostgreSQL to use.
set -eu
cd "$(dirname "$0")"
CGO_ENABLED=0 GOMAXPROCS=2 exec nice -n 19 go test -p 1 -count=1 -v -run '^TestExamples$' .
