// Solver adapter for any server that speaks the OpenAI chat protocol (Docker Model Runner, Ollama, vLLM, hosted APIs).
// One stateless call per attempt: the whole project goes in the prompt and file blocks come back.
import { chat } from '../model.mjs';
import { buildMessages } from '../prompts.mjs';
import { parseAnswer } from '../protocol.mjs';
import { applyChanges } from '../workspace.mjs';

export function chatSolver({ modelConfig }) {
  return {
    name: 'chat',
    kind: 'chat',
    describe: async () => ({ solver: 'chat' }),
    async attempt({ stack, arm, workspace, feedback, attempt, budget, history, seed, readOnly, slotFile }) {
      const messages = buildMessages({ stack, arm, workspace, feedback, attempt, budget, history });
      const answer = await chat({ ...modelConfig, messages, seed }); // throws InfraError
      const parsed = parseAnswer(answer.content);
      const applied = applyChanges(workspace, parsed, { readOnly, writable: slotFile ? [slotFile] : null });
      return {
        content: answer.content, finishReason: answer.finishReason, ms: answer.ms, applied, parsed,
        usage: {
          promptTokens: answer.promptTokens, completionTokens: answer.completionTokens, promptEstimate: answer.promptEstimate,
          estimated: answer.estimated, suspicious: answer.suspicious, cacheReadTokens: null, costUsd: null, turns: 1,
        },
        audit: [],
        record: { attempt, messages, answer },
      };
    },
  };
}
