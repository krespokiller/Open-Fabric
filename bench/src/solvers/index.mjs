// The solver port: who writes the code. The core (matrix.mjs) prepares a workspace, asks a solver for one attempt and
// judges the result. It does not know whether a local model, Claude Code or Codex did the work.
//
// A solver is { name, kind, describe(), attempt(ctx) }.
//   kind 'chat'   the model answers with file blocks and cannot run commands. The harness applies the blocks
//   kind 'agent'  a coding agent edits the files and runs commands by itself, in a sandbox that cannot see the judge
//   ctx           { stack, arm, task, workspace, runDir, feedback, history, attempt, budget, seed, readOnly, slotFile }
//   attempt()     changes `workspace` and resolves with one turn:
//     { content, finishReason, ms, applied: { written, deleted, rejected }, parsed: { truncated, malformed },
//       usage: { promptTokens, completionTokens, promptEstimate, estimated, suspicious, cacheReadTokens, costUsd, turns },
//       audit: [strings], record }     `record` goes to transcript.jsonl as it is
//   It throws InfraError when the environment failed (model server, login, sandbox): such a run is not counted.
//
// To add one: write an adapter and add a line to ADAPTERS. Nothing else in the harness changes.
import { chatSolver } from './chat.mjs';
import { agentSolver } from './agent.mjs';
import { claudeCode } from './claude-code.mjs';
import { codex } from './codex.mjs';

const ADAPTERS = {
  chat: (config) => chatSolver(config),
  'claude-code': (config) => agentSolver(claudeCode, config),
  codex: (config) => agentSolver(codex, config),
};

export const SOLVERS = Object.keys(ADAPTERS);

export function createSolver(name, config) {
  if (!Object.hasOwn(ADAPTERS, name)) throw new Error(`unknown solver "${name}" (known: ${SOLVERS.join(', ')})`);
  return ADAPTERS[name](config);
}
