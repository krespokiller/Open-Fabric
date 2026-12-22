// Codex, headless. It can also drive a local model: --model local:NAME starts it with its open-source provider (Ollama).
// Written against the help of codex-cli 0.179.0. It has not run a real task yet.
import { InfraError } from '../util.mjs';

const LOCAL = 'local:';

export const codex = {
  name: 'codex',
  versionCommand: ['codex', '--version'],
  hostEnv: ['CODEX_API_KEY', 'OPENAI_API_KEY', 'OPENAI_BASE_URL', 'CODEX_HOME'],
  // Its own sandbox is off because the harness already runs it inside one. It has no cost cap: only the time limit applies.
  command: ({ model }) => [
    'codex', 'exec', '--json', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--skip-git-repo-check',
    '--dangerously-bypass-approvals-and-sandbox',
    ...(model.startsWith(LOCAL) ? ['--oss', '--local-provider', 'ollama', '--model', model.slice(LOCAL.length)] : ['--model', model]), '-',
  ],
  readResult(events) {
    const failed = events.findLast((e) => e.type === 'turn.failed');
    if (failed) throw new InfraError('model', `codex failed: ${String(failed.error?.message || 'no reason given').slice(0, 300)}`);
    const turns = events.filter((e) => e.type === 'turn.completed');
    if (!turns.length) return null;
    const sum = (key) => turns.reduce((total, t) => total + (t.usage?.[key] || 0), 0);
    const messages = events.filter((e) => e.type === 'item.completed' && e.item?.type === 'agent_message');
    return {
      text: String(messages.at(-1)?.item.text || ''), finishReason: 'done', models: [],
      promptTokens: sum('input_tokens'), cacheReadTokens: sum('cached_input_tokens'), completionTokens: sum('output_tokens'),
      costUsd: null, // codex reports tokens, not money
      turns: turns.length,
    };
  },
  toolInputs: (events) => events
    .filter((e) => e.type === 'item.completed' && e.item?.type === 'command_execution')
    .map((e) => String(e.item.command)),
};
