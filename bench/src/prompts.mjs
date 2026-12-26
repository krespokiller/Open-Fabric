// Builds the messages for one model call. Every call is stateless: it carries the task,
// the arm's context, the current project files and the feedback from the previous attempt.
// This keeps the context bounded for small models and makes arms comparable.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './util.mjs';
import { FORMAT_RULES } from './protocol.mjs';
import { listFiles, snapshot } from './workspace.mjs';

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

export const ARMS = ['bare', 'docs', 'tests', 'of-spec', 'of-code'];
// Arms run when --arms is not given. `tests` is the control for the piece: same public-test feedback, no piece.
export const DEFAULT_ARMS = ['bare', 'docs', 'tests', 'of-spec', 'of-code'];

// Kit arms: the tool installs the whole reference service and leaves one slot (a single rule
// function) for the model. `kit-bare` gets the task and the slot contract; `kit-tests` also gets
// the public tests and their results. A kit arm id carries its slot: `kit-tests.discount`.
export const KIT_ARMS = ['kit-bare', 'kit-tests'];

// Agent arms: for coding agents that run commands. All get the same task and environment. `workshop` builds the service
// from the starting project. `line` also has a local catalog of verified pieces (the `pieces` command). `checklist` has
// what the piece knows and not its code: the list of risks it covers. It is the cheap rival of the catalog.
// The arms that end in -gauge also have the `gauge` command: checks of this service written by somebody else, which the
// agent can run as often as it wants. The gauge is never the judge: another author wrote that one.
// The arms that end in -contract have the same command, but nobody wrote its checks: an agent like the one under test wrote the
// rules from the same brief, before the run, and the kit of gauge-lab/ makes the checks from them. Each run has its own contract.
// `workshop-mixed` adds checks that another agent like it wrote by hand from the same brief; the contracts throw out the wrong ones.
// `workshop-list` is the cheap rival of all of them: one page of what usually breaks, for any service, and no command.
// `workshop-answers` and `workshop-told` (E06) add what the client said after the brief: the answers to the questions that somebody
// asked before the build, or everything that the brief left out, asked or not, which is the most that asking could give.
// `workshop-chosen` (E23) has the answers to the questions that somebody chose among many.
// `workshop-late` (E25) does not start from the empty project but from a service that another run built, and the client, who has used it,
// says what is missing. `workshop-nobrief-late` (E27) is the same without the text that the service was built from.
// `workshop-chassis` (E30) starts with a sealed library that does what is the same in every business, and `workshop-page` has the page
// that says those same things, and no code. One author wrote both from one list. `workshop-sentence` (E33) has only one sentence, about
// the one mistake that the chassis was seen to avoid: its cheapest rival.
export const AGENT_ARMS = ['workshop', 'checklist', 'line', 'workshop-gauge', 'line-gauge', 'workshop-contract', 'line-contract', 'workshop-list', 'workshop-mixed', 'workshop-answers', 'workshop-chosen', 'workshop-told', 'workshop-late', 'workshop-nobrief-late', 'workshop-page', 'workshop-chassis', 'workshop-sentence'];
export const usesChassis = (arm) => arm.endsWith('-chassis');
export const usesCatalog = (arm) => arm.startsWith('line');
export const usesGauge = (arm) => arm.endsWith('-gauge');
export const usesContract = (arm) => arm.endsWith('-contract') || arm.endsWith('-mixed');
export const usesHand = (arm) => arm.endsWith('-mixed');
export const usesClient = (arm) => /-(answers|chosen|told|late)$/.test(arm);
export const usesStart = (arm) => arm.endsWith('-late');
export const usesBrief = (arm) => !arm.includes('-nobrief');
const CATALOG_TEXT = 'This machine has a local catalog of verified pieces of code, reached with the command `pieces` (`pieces list`, `pieces show NAME`, `pieces add NAME`). Look there before writing. When a piece covers part of the task, install it instead of writing that part again, and then change or add only what the task asks for and the piece does not do.';
const GAUGE_TEXT = 'This machine has an independent gauge for this service, reached with the command `gauge`. It sends real requests to your running service (by default at http://127.0.0.1:8080; `gauge --url URL` for another address) and says what fails. Run it when the service works, fix what it finds and run it again until everything passes. It does not cover everything the task asks for.';
const CONTRACT_TEXT = `${GAUGE_TEXT} Its checks come from the business rules that somebody else wrote from this same task, so the rules can hold a mistake: when a failure contradicts the task, the task is right.`;
const EXTRA = {
  line: CATALOG_TEXT,
  'workshop-gauge': GAUGE_TEXT,
  'line-gauge': `${CATALOG_TEXT}\n\n${GAUGE_TEXT}`,
  'workshop-contract': CONTRACT_TEXT,
  'line-contract': `${CATALOG_TEXT}\n\n${CONTRACT_TEXT}`,
  'workshop-mixed': CONTRACT_TEXT.replace('Its checks come from the business rules that somebody else wrote from this same task, so the rules can hold a mistake', 'Its checks come from this same task: some from the business rules that somebody else wrote, some written by hand. They can hold a mistake'),
  'workshop-list': () => `Services like this one fail in production in known ways. Whatever the task says or leaves out, try each of these on your running service before you finish, and correct what fails:\n\n${read('arms/hazards.md').trim()}`,
  'workshop-page': () => read('arms/chassis/page.md').trim(),
  'workshop-sentence': () => read('arms/sentence.md').trim(),
  'workshop-chassis': () => `This project comes with a verified library, \`lib/chassis/\`, that does what every sound service does without being told. Build on it. It cannot be changed: what you change in it is thrown away.\n\n${read('arms/chassis/usage.md').trim()}`,
  checklist: () => `Services like this one fail in production in known ways. Whatever the task says or leaves out, the result must hold against these risks:\n\n${read('arms/checklist.md').trim()}`,
};

export function parseArm(arm) {
  const [base, slot] = arm.split('.');
  return KIT_ARMS.includes(base) ? { base, slot: slot || null, kit: true } : { base: arm, slot: null, kit: false };
}

export function isKnownArm(arm) {
  return ARMS.includes(arm) || AGENT_ARMS.includes(arm) || parseArm(arm).kit;
}

// `kit-bare` becomes one arm per slot of the stack; other arms are returned as they are.
export function expandArm(stack, arm, slots = null) {
  const { base, slot, kit } = parseArm(arm);
  if (!kit || slot) return [arm];
  const all = Object.keys(stack.kit?.slots || {});
  return all.filter((s) => !slots || slots.includes(s)).map((s) => `${base}.${s}`);
}

// Why this selection of arms and slots cannot run, or null when it can. Without this check a slot
// that no selected stack has would run nothing and still end without an error.
export function kitSelectionProblem(stacks, arms, slots = null) {
  const kitArms = arms.map(parseArm).filter((a) => a.kit);
  if (slots && !kitArms.some((a) => !a.slot)) return '--slots only applies to the arms kit-bare and kit-tests given without a slot';
  if (!kitArms.length) return null;
  const known = [...new Set(stacks.flatMap((s) => Object.keys(s.kit?.slots || {})))];
  if (!known.length) return `none of the selected stacks (${stacks.map((s) => s.name).join(', ')}) has kit slots`;
  const asked = [...(slots || []), ...kitArms.filter((a) => a.slot).map((a) => a.slot)];
  const unknown = [...new Set(asked.filter((s) => !known.includes(s)))];
  return unknown.length ? `unknown slot ${unknown.join(', ')} (slots in the selected stacks: ${known.join(', ')})` : null;
}

// What a kit run may read of a build or runtime log. The installed code is hidden from the prompt, but a build error
// can quote it: Next.js prints a code frame of the file that fails, and a Python traceback prints the source line of
// every frame. Only the lines that concern the slot file are kept, plus one note when errors in other files were left out.
// A line that names a source location (`file:line`, `file(line,col)` or `File "file", line N`) starts a part that belongs
// to that file until the next location or a blank line; the code frame and the source line under it follow their owner.
const LOCATION = /[\w./\-]+\.(?:tsx?|jsx?|mjs|cjs|py|php|java)(?::\d+|\(\d+,\d+\)|", line \d+)/;
const BACKSLASH = String.fromCharCode(92);
const LOG_PREFIX = /^(?:#\d+\s+)?\d+\.\d+\s?/; // docker build lines: "#11 10.83 text"
export function kitFeedbackText(text, slotFile) {
  if (!text) return text;
  const slot = slotFile.replaceAll(BACKSLASH, '/');
  let owner = null; // null: before any location; true: the slot file; false: another file
  let dropped = false;
  const kept = [];
  for (const line of text.split('\n')) {
    const body = line.replace(LOG_PREFIX, '');
    if (body.trim() === '') owner = null;
    else if (LOCATION.test(body)) owner = body.replaceAll(BACKSLASH, '/').includes(slot);
    if (owner === false) dropped = true;
    else kept.push(line);
  }
  if (dropped) kept.push('Note: errors in other files (installed code) are not shown. Keep the names and signatures of the slot contract.');
  return kept.join('\n');
}

export function armApplies(stack, arm) {
  const { slot, kit } = parseArm(arm);
  if (kit) return Boolean(slot && stack.kit?.slots?.[slot]);
  if (arm === 'of-code') return Boolean(stack.codePiece);
  if (usesCatalog(arm)) return fs.existsSync(path.join(ROOT, 'arms', 'catalog', stack.name));
  if (arm === 'docs') return fs.existsSync(path.join(ROOT, 'arms', 'docs', `${stack.name}.md`));
  return true;
}

export function armSeesPublicTests(arm) {
  return arm === 'tests' || arm === 'of-spec' || arm === 'of-code' || parseArm(arm).base === 'kit-tests';
}

function publicTestsContext() {
  const tests = read('arms/openfabric/piece.md').split('## 3. Public tests')[1] || '';
  return `# Automatic tests\n\nAfter every attempt, these public tests run against your app and you will see their results.${tests.replace('These run against your app after every attempt. Their values differ from the examples above on purpose.', '')}`;
}

function armContext(stack, arm) {
  const { base, slot, kit } = parseArm(arm);
  if (kit) {
    const file = stack.kit.slots[slot];
    const job = `# Your job: one function\n\nThis service is already assembled from verified code: the routes, the database access, authentication and every other rule in the task are installed and working. That code is read-only and its contents are not shown. One function is left for you: the slot in \`${file}\`, shown in the project files below with its contract. Implement it so the service follows the task. Write only that file; changes to any other file are rejected.`;
    return base === 'kit-tests' ? `${job}\n\n${publicTestsContext()}` : job;
  }
  if (arm === 'bare') return '';
  if (arm === 'docs') {
    return `# Reference documentation\n\nDocumentation for the frameworks and libraries used in this project.\n\n${read(`arms/docs/${stack.name}.md`)}\n\n${read('arms/docs/_postgres.md')}`;
  }
  const piece = read('arms/openfabric/piece.md');
  if (arm === 'tests') return publicTestsContext();
  if (arm === 'of-spec') {
    return `# OpenFabric piece to implement\n\nThis project uses OpenFabric. Implement the task by following this verified piece. Its public tests run after every attempt.\n\n${piece}`;
  }
  if (arm === 'of-code') {
    // The code is installed, so the agent only needs the rules (for the slot) and the public tests,
    // not the reference design: that is the compact-index idea being measured.
    // Cut by position: splitting on '## 1.' also matches inside '### 1.1' and returned an empty rules section.
    const rules = piece.slice(piece.indexOf('## 1. '), piece.indexOf('## 2. Reference design'));
    const tests = piece.split('## 3. Public tests')[1] || '';
    return `# OpenFabric piece (installed)\n\nThe verified code of this piece is already installed in the project under lib/of/ (see lib/of/MOUNT.md in the project files). Do not rewrite it. Mount it and fill its slot. Its public tests run after every attempt.\n\n${rules.trim()}\n\n## Public tests${tests}`;
  }
  throw new Error(`unknown arm ${arm}`);
}

// Files of the reference that a kit arm installs, without the slot the model has to write.
export function kitInstalledFiles(stack, arm) {
  const { slot, kit } = parseArm(arm);
  if (!kit) return [];
  return listFiles(path.join(stack.dir, 'gold')).filter((f) => f !== stack.kit.slots[slot]);
}

export function buildMessages({ stack, arm, workspace, feedback, attempt, budget, history = [] }) {
  const hidden = arm === 'of-code' ? stack.codePiece.hideFromPrompt || [] : kitInstalledFiles(stack, arm);
  const snap = snapshot(workspace, { ignore: stack.snapshotIgnore || [], hidden });
  const readOnly = (stack.readOnly || []).join(', ');
  const kit = parseArm(arm);
  const system = [
    `You are an expert software engineer working inside an existing ${stack.label} project.`,
    'You cannot run commands. After each answer, the files you write are applied to the project; then the project is built with its Dockerfile, started with an empty PostgreSQL database, and checked automatically. You will see the results in the next message.',
    // A kit run rejects every write outside the slot, so its prompt must not invite a manifest change.
    kit.kit
      ? `Read-only files (do not write them): every file except ${stack.kit.slots[kit.slot]}.`
      : `Read-only files (do not write them): ${readOnly || 'none'}. You may change dependency manifests if you need a library.`,
    FORMAT_RULES,
  ].join('\n\n');
  const user = [
    read('task/task.md'),
    armContext(stack, arm),
    `# Project files\n\nTree:\n${snap.tree}\n\n${snap.contents}`,
    history.length > 1
      ? `# Earlier attempts in this run\n\nThe project files above already contain what you wrote. If the result has not changed between attempts, change your approach.\n\n${history.join('\n')}`
      : '',
    `# Status\n\nThis is attempt ${attempt} of ${budget}.\n\n${feedback || 'This is the first attempt. Nothing has been built yet.'}`,
    'Write the files now. Every file goes in its own <<<FILE relative/path ... >>>FILE block, as described in the output format. Do not write step-by-step explanations or code outside those blocks: only the blocks are applied to the project.',
  ]
    .filter(Boolean)
    .join('\n\n---\n\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

// The prompt of a coding agent. What separates the arms is one part, EXTRA.
export function buildAgentPrompt({ stack, arm, task, feedback, client = null }) {
  if (usesClient(arm) !== Boolean(client)) throw new Error(`the arm ${arm} ${client ? 'does not take' : 'needs'} the words of the client`);
  return [
    usesStart(arm)
      ? `You are working in an existing ${stack.label} project, in the current directory. It holds a service that ${usesBrief(arm) ? 'was built for the task below' : 'is in use'}. The client has used it and says what has to change. Make every change that the client asks for, and keep everything else working as it does now. Nobody can answer questions: decide by yourself, following the text.`
      : `You are working in an existing ${stack.label} project, in the current directory. Implement the task below completely. Nobody can answer questions: decide by yourself, following the text.`,
    typeof EXTRA[arm] === 'function' ? EXTRA[arm]() : EXTRA[arm],
    usesBrief(arm) ? task.texts.join('\n\n') : '',
    client && usesStart(arm) ? `# What the client says\n\n${usesBrief(arm) ? 'What follows is part of the task, and it wins where the task says something else.\n\n' : ''}${client.trim()}`
    : client ? `# What the client said after writing the task\n\nBefore you started, the client was asked about the task. These answers are part of it, and they win where the task says something else.\n\n${client.trim()}` : '',
    [
      '# Environment',
      task.psp
        ? 'You can run commands. `DATABASE_URL` points to an empty PostgreSQL database that is yours to use, `PSP_URL` to a running mock of the payment provider, and `ADMIN_KEY` and `WEBHOOK_SECRET` are set.'
        : 'You can run commands. `DATABASE_URL` points to an empty PostgreSQL database that is yours to use, and `ADMIN_KEY` is set.',
      `The finished project is installed with \`${stack.native.install}\`${stack.native.build ? `, built with \`${stack.native.build}\`` : ''} and started with \`${stack.native.start}\` against another empty database and with other secrets. It is then judged only through its HTTP API.`,
      `Do not change these files: ${(stack.readOnly || []).join(', ') || 'none'}. Work only inside the current directory. Finish when ${usesBrief(arm) ? 'the whole task' : 'everything'} works.`,
    ].join('\n\n'),
    feedback ? `# Result of the previous attempt\n\nThe project already holds what was written before. Fix what this says:\n\n${feedback}` : '',
  ].filter(Boolean).join('\n\n---\n\n');
}
