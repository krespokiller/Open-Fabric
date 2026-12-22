// Claude Code, headless. Customizations are off (--safe-mode): no CLAUDE.md, skills, plugins, hooks or MCP servers of
// the person who runs the bench reach the agent, so every machine tests the same thing.
import { InfraError } from '../util.mjs';

const TOOLS = 'Bash,Read,Write,Edit,Glob,Grep'; // no web tools: the repository of the bench is public

export const claudeCode = {
  name: 'claude-code',
  versionCommand: ['claude', '--version'],
  // Only these variables of the host reach the agent, on top of the project's own.
  hostEnv: ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_OAUTH_TOKEN'],
  command: ({ model, maxCostUsd }) => [
    'claude', '-p', '--model', model, '--output-format', 'stream-json', '--verbose', '--safe-mode', '--strict-mcp-config',
    '--no-session-persistence', '--tools', TOOLS, '--allowedTools', TOOLS, '--max-budget-usd', String(maxCostUsd),
  ],
  // events: the parsed lines of stdout, in order.
  readResult(events) {
    const result = events.findLast((e) => e.type === 'result');
    if (!result) return null;
    const cutByBudget = /max_budget|max_turns/.test(result.subtype || '');
    if (result.is_error && !cutByBudget) throw new InfraError('model', `claude-code failed: ${String(result.result || result.subtype).slice(0, 300)}`);
    const models = Object.entries(result.modelUsage || {});
    const sum = (key) => models.reduce((total, [, u]) => total + (u[key] || 0), 0);
    return {
      text: String(result.result || ''),
      finishReason: cutByBudget ? 'cost_cap' : 'done',
      models: models.map(([name]) => name),
      promptTokens: sum('inputTokens') + sum('cacheReadInputTokens') + sum('cacheCreationInputTokens'),
      cacheReadTokens: sum('cacheReadInputTokens'),
      completionTokens: sum('outputTokens'),
      costUsd: result.total_cost_usd ?? null,
      turns: result.num_turns ?? null,
    };
  },
  // What the agent asked its tools to do, as text, for the audit.
  toolInputs: (events) => events
    .filter((e) => e.type === 'assistant')
    .flatMap((e) => e.message?.content || [])
    .filter((c) => c.type === 'tool_use')
    .map((c) => JSON.stringify(c.input)),
};
