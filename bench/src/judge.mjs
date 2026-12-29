import fs from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { makeCtx, runSuite } from '../suites/lib.mjs';
import { health, tests as smoke } from '../suites/smoke.mjs';
import { tests as pub } from '../suites/public.mjs';
import { tests as hidden } from '../suites/hidden.mjs';
import { tests as hidden2 } from '../suites/hidden2.mjs';
import { tests as hidden3 } from '../suites/hidden3.mjs';
import { functional, hazards } from '../suites/brief.mjs';
import * as booking from '../suites/booking.mjs';
import * as giftcards from '../suites/giftcards.mjs';
import * as dispatch from '../suites/dispatch.mjs';
import { tests as stock } from '../gauge-lab/heldout/stock/judge.mjs';
import { tests as rental } from '../gauge-lab/heldout/rental/judge.mjs';
import { tests as invoices } from '../gauge-lab/heldout/invoices/judge.mjs';
import { tests as classes } from '../gauge-lab/heldout/classes/judge.mjs';
import { tests as timesheets } from '../gauge-lab/heldout/timesheets/judge.mjs';
import { tests as takeaway } from '../gauge-lab/heldout/takeaway/judge.mjs';
import { tests as vet } from '../gauge-lab/ask/vet/judge.mjs';
import { tests as lockers } from '../gauge-lab/ask/lockers/judge.mjs';
import { tests as building } from '../gauge-lab/ask/building/judge.mjs';
import { tests as library } from '../gauge-lab/ask/library/judge.mjs';
import { tests as garage } from '../gauge-lab/ask/garage/judge.mjs';
import { tests as canteen } from '../gauge-lab/ask/canteen/judge.mjs';
import { tests as campsite } from '../gauge-lab/ask/campsite/judge.mjs';
import { tests as driving } from '../gauge-lab/ask/driving/judge.mjs';
import { tests as laundry } from '../gauge-lab/ask/laundry/judge.mjs';
import { tests as theatre } from '../gauge-lab/ask/theatre/judge.mjs';
import { tests as foodbank } from '../gauge-lab/ask/foodbank/judge.mjs';
import { tests as lending } from '../gauge-lab/ask/lending/judge.mjs';
import { tests as collections } from '../gauge-lab/ask/collections/judge.mjs';
import { tests as payouts } from '../gauge-lab/ask/payouts/judge.mjs';
import { tests as marketplace } from '../gauge-lab/ask/marketplace/judge.mjs';
import { tests as salon } from '../gauge-lab/ask/salon/judge.mjs';
import { tests as rides } from '../gauge-lab/ask/rides/judge.mjs';
import { tests as courier } from '../gauge-lab/ask/courier/judge.mjs';
import { tests as daycare } from '../gauge-lab/ask/daycare/judge.mjs';
import { tests as florist } from '../gauge-lab/ask/florist/judge.mjs';
import { tests as gym } from '../gauge-lab/ask/gym/judge.mjs';
import { tests as pharmacy } from '../gauge-lab/ask/pharmacy/judge.mjs';
import { tests as hostel } from '../gauge-lab/ask/hostel/judge.mjs';
import { tests as repairs } from '../gauge-lab/ask/repairs/judge.mjs';
import { tests as coworking } from '../gauge-lab/ask/coworking/judge.mjs';
import { tests as catering } from '../gauge-lab/ask/catering/judge.mjs';
import { tests as schoolbus } from '../gauge-lab/ask/schoolbus/judge.mjs';
import { tests as libraryHazards } from '../gauge-lab/ask/library/hazards.mjs';
import { tests as campsiteHazards } from '../gauge-lab/ask/campsite/hazards.mjs';
import { tests as drivingHazards } from '../gauge-lab/ask/driving/hazards.mjs';
import { tests as laundryHazards } from '../gauge-lab/ask/laundry/hazards.mjs';
import { tests as theatreHazards } from '../gauge-lab/ask/theatre/hazards.mjs';
import { tests as foodbankHazards } from '../gauge-lab/ask/foodbank/hazards.mjs';
import { tests as canteenHazards } from '../gauge-lab/ask/canteen/hazards.mjs';
import { tests as garageHazards } from '../gauge-lab/ask/garage/hazards.mjs';
import { tests as lockersHazards } from '../gauge-lab/ask/lockers/hazards.mjs';
import { tests as buildingHazards } from '../gauge-lab/ask/building/hazards.mjs';
import { tests as vetHazards } from '../gauge-lab/ask/vet/hazards.mjs';
import { tests as courierHazards } from '../gauge-lab/ask/courier/hazards.mjs';
import { tests as daycareHazards } from '../gauge-lab/ask/daycare/hazards.mjs';
import { tests as floristHazards } from '../gauge-lab/ask/florist/hazards.mjs';
import { tests as gymHazards } from '../gauge-lab/ask/gym/hazards.mjs';
import { tests as pharmacyHazards } from '../gauge-lab/ask/pharmacy/hazards.mjs';
import { tests as hostelHazards } from '../gauge-lab/ask/hostel/hazards.mjs';
import { tests as repairsHazards } from '../gauge-lab/ask/repairs/hazards.mjs';
import { tests as coworkingHazards } from '../gauge-lab/ask/coworking/hazards.mjs';
import { tests as cateringHazards } from '../gauge-lab/ask/catering/hazards.mjs';
import { tests as schoolbusHazards } from '../gauge-lab/ask/schoolbus/hazards.mjs';
import { tests as lendingHazards } from '../gauge-lab/ask/lending/hazards.mjs';
import { tests as collectionsHazards } from '../gauge-lab/ask/collections/hazards.mjs';
import { tests as payoutsHazards } from '../gauge-lab/ask/payouts/hazards.mjs';
import { tests as marketplaceHazards } from '../gauge-lab/ask/marketplace/hazards.mjs';
import { tests as salonHazards } from '../gauge-lab/ask/salon/hazards.mjs';
import { tests as ridesHazards } from '../gauge-lab/ask/rides/hazards.mjs';
import { ROOT, sha256File } from './util.mjs';
import { SECRETS } from './runner.mjs';

// hidden is the primary judge. hidden2 was written independently, from task/task.md only,
// without seeing the piece or hidden.mjs; it is reported as a separate score.
// hidden3 judges task/extension.md only, and was written from the task text alone. It runs only for the extended task.
// functional and hazards judge task/brief.md, and were written from the brief alone: what it says, and what it leaves out.
// booking, giftcards and dispatch are the same for their own brief, each written by an author who saw neither the pieces nor
// the gauge of arms/gauge/.
export const SUITES = {
  smoke, health, public: pub, hidden, hidden2, hidden3, functional, hazards,
  'booking-functional': booking.functional, 'booking-hazards': booking.hazards,
  'giftcards-functional': giftcards.functional, 'giftcards-hazards': giftcards.hazards,
  'dispatch-functional': dispatch.functional, 'dispatch-hazards': dispatch.hazards,
  'stock-exam': stock, 'rental-exam': rental, 'invoices-exam': invoices, 'classes-exam': classes, 'timesheets-exam': timesheets, 'takeaway-exam': takeaway,
  'vet-exam': vet, 'lockers-exam': lockers, 'building-exam': building,
  'library-exam': library, 'garage-exam': garage, 'canteen-exam': canteen, 'campsite-exam': campsite,
  'driving-exam': driving, 'laundry-exam': laundry, 'theatre-exam': theatre, 'foodbank-exam': foodbank,
  'library-dangers': libraryHazards, 'campsite-dangers': campsiteHazards, 'driving-dangers': drivingHazards, 'laundry-dangers': laundryHazards, 'theatre-dangers': theatreHazards, 'foodbank-dangers': foodbankHazards,
  'canteen-dangers': canteenHazards, 'garage-dangers': garageHazards, 'lockers-dangers': lockersHazards, 'building-dangers': buildingHazards, 'vet-dangers': vetHazards,
  'courier-exam': courier, 'courier-dangers': courierHazards, 'daycare-exam': daycare, 'daycare-dangers': daycareHazards, 'florist-exam': florist, 'florist-dangers': floristHazards, 'gym-exam': gym, 'gym-dangers': gymHazards,
  'pharmacy-exam': pharmacy, 'pharmacy-dangers': pharmacyHazards, 'hostel-exam': hostel, 'hostel-dangers': hostelHazards, 'repairs-exam': repairs, 'repairs-dangers': repairsHazards, 'coworking-exam': coworking, 'coworking-dangers': coworkingHazards, 'catering-exam': catering, 'catering-dangers': cateringHazards, 'schoolbus-exam': schoolbus, 'schoolbus-dangers': schoolbusHazards,
  'lending-exam': lending, 'collections-exam': collections, 'payouts-exam': payouts, 'marketplace-exam': marketplace, 'salon-exam': salon, 'rides-exam': rides,
  'lending-dangers': lendingHazards, 'collections-dangers': collectionsHazards, 'payouts-dangers': payoutsHazards, 'marketplace-dangers': marketplaceHazards, 'salon-dangers': salonHazards, 'rides-dangers': ridesHazards,
};

export function suiteHashes() {
  return Object.fromEntries(['lib', 'smoke', 'public', 'hidden', 'hidden2', 'hidden3', 'brief', 'booking', 'giftcards', 'dispatch'].map((n) => [n, sha256File(path.join(ROOT, 'suites', `${n}.mjs`))]));
}

// A text file is hashed with CRLF turned into LF, so one commit gives one hash on a checkout with LF and on one with
// CRLF (Windows with core.autocrlf). A file with a NUL byte is binary and is hashed as it is.
function hashableBytes(buf) {
  if (buf.includes(0)) return buf;
  return Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1');
}

// One hash over everything that can change results: task, arm contexts, suites, harness, starting projects and the
// reference implementations (stacks/*/gold), because the kit arms install the reference into the workspace.
// Only dependency and build folders are skipped. `root` is the bench folder; tests pass a small copy of it.
export function experimentHash(root = ROOT) {
  const h = createHash('sha256');
  const files = [];
  const walk = (rel) => {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) return;
    if (fs.statSync(abs).isDirectory()) {
      for (const e of fs.readdirSync(abs).sort()) {
        if (['node_modules', '.venv', '__pycache__', '.next', 'target', 'vendor'].includes(e)) continue;
        walk(path.join(rel, e));
      }
    } else files.push(rel);
  };
  for (const d of ['task', 'arms', 'suites', 'src', 'stacks', 'gauge-lab/kit', 'gauge-lab/heldout', 'gauge-lab/ask']) walk(d);
  for (const f of files) {
    h.update(f.split(path.sep).join('/'));
    h.update(hashableBytes(fs.readFileSync(path.join(root, f))));
  }
  return h.digest('hex');
}

// With stopAtFirstFailure the judge ends at the first failing test of any suite: later suites do not run.
export async function judge(baseUrl, psp, suiteNames, { stopAtFirstFailure = false } = {}) {
  const run = randomBytes(3).toString('hex').toUpperCase();
  const results = [];
  for (const name of suiteNames) {
    const r = await runSuite(name, SUITES[name], (testId, signal) =>
      makeCtx({ base: baseUrl, adminKey: SECRETS.ADMIN_KEY, webhookSecret: SECRETS.WEBHOOK_SECRET, psp, prefix: `T${run}${testId}`, signal }),
      { stopAtFirstFailure },
    );
    results.push(...r);
    if (stopAtFirstFailure && r.some((t) => !t.pass)) break;
  }
  return results;
}

// The hidden judgement of one attempt, recorded in metrics.json and never shown to the model. It runs on the app
// instance the visible checks just used (the same order validate-gold runs, so the reference passes), after the
// logs for the model were read. A missing app is a failed judgement that ran nothing.
export const NOT_JUDGED = Object.freeze({ judgeCorrect: false, judgeTestsRun: 0, judgeFirstFail: null, judgeMs: 0 });

export async function judgeAttempt(app, suites = ['hidden', 'hidden2']) {
  if (!app.ok) return { ...NOT_JUDGED };
  const started = Date.now();
  await app.psp.reset();
  const results = await judge(app.baseUrl, app.psp, suites, { stopAtFirstFailure: true });
  const failed = results.find((r) => !r.pass);
  return {
    judgeCorrect: !failed,
    judgeTestsRun: results.length,
    judgeFirstFail: failed ? { suite: failed.suite, id: failed.id } : null,
    judgeMs: Date.now() - started,
  };
}

// Run-level view of the per-attempt judgement. `finalCorrect` is whether the final judgement (fresh build, empty
// database, every test) passed every test of both hidden suites; the judge gave two answers on the same code when the
// last attempt disagrees with it.
export function runLevelJudgement(attempts, finalCorrect) {
  const first = attempts.find((a) => a.judgeCorrect);
  return {
    firstAttemptCorrect: Boolean(attempts[0]?.judgeCorrect),
    firstCorrectAttempt: first ? first.attempt : null,
    lastAttemptAgreesWithFinal: attempts.length ? Boolean(attempts[attempts.length - 1].judgeCorrect) === Boolean(finalCorrect) : null,
  };
}
