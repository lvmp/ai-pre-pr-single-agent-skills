import { estimateTokens, loadDiff } from './lib/diff-utils.js';

/**
 * Step 01 (01-problema-multi-agentes): 4-agent sequential chain running on every pre-commit.
 * Demonstrates token explosion via repeated system prompts, tool schemas, inline policies,
 * full diff, and lossy inter-agent handoffs ("telephone game") + high commit latency.
 */
const INLINE_ALL_POLICIES = `
[SECURITY POLICY] Check IDOR, missing tenantId, PII in logs, auth headers, SQL injection, secrets.
[SQL POLICY] Check unbounded findAll(), N+1 queries inside loops, missing pagination, raw SQL concat.
[CLEAN CODE POLICY] Check method naming, Javadoc, import order, variable names, SOLID principles.
[VERDICT POLICY] Output JSON with severity BLOCKER or WARNING and exact file/line references.
`.repeat(4);

export function runMultiAgentHook(diffArg) {
  const { source, content } = loadDiff(diffArg);

  const sharedToolAndContextEnvelope = `
  [TOOL_SCHEMAS: read_file, grep_code, run_shell, git_blame, post_handoff_message]
  [REPO_CONVENTIONS: Spring Boot 3.5.6, Java 21, Multi-tenant Order API, strict OWASP + JPA rules]
  `.repeat(12);

  const agents = [
    { name: 'SecuritySubagent', rolePrompt: 'You are the Security Specialist Agent. Audit everything and write a full handoff memo for the next agent.' },
    { name: 'CleanCodeSubagent', rolePrompt: 'You are the Clean Code Specialist Agent. Re-read the diff and previous memo, critique naming/style, and hand off.' },
    { name: 'PerformanceSubagent', rolePrompt: 'You are the Performance & SQL Specialist Agent. Re-read the diff and all prior memos, audit queries, and hand off.' },
    { name: 'OrchestratorAgent', rolePrompt: 'You are the Lead Orchestrator. Synthesize all 3 specialist memos, resolve contradictions, and emit final verdict.' },
  ];

  let accumulatedHandoff = '';
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  const trace = [];

  for (const agent of agents) {
    const prompt = [
      agent.rolePrompt,
      sharedToolAndContextEnvelope,
      INLINE_ALL_POLICIES,
      content,
      accumulatedHandoff,
    ].join('\n');

    const inputTokens = estimateTokens(prompt);
    const simulatedHandoffMemo = `[${agent.name} Handoff] Analyzed ${source}. Summarized findings, caveats, style remarks, and confidence notes for downstream agent.`.repeat(4);
    const outputTokens = estimateTokens(simulatedHandoffMemo);

    totalInputTokens += inputTokens;
    totalOutputTokens += outputTokens;
    accumulatedHandoff += `\n${simulatedHandoffMemo}`;

    trace.push({ agent: agent.name, input_tokens: inputTokens, output_tokens: outputTokens });
  }

  return {
    architecture: 'multi-agent 4-step chain (pre-commit)',
    source,
    llm_calls: agents.length,
    input_tokens: totalInputTokens,
    output_tokens: totalOutputTokens,
    total_tokens: totalInputTokens + totalOutputTokens,
    estimated_latency_s: 18.4,
    noise_warnings: 5,
    handoff_risk: 'HIGH (repeated context + telephone-game distortion + --no-verify fatigue)',
    trace,
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('multi-agent-hook.js')) {
  const diffFlagIdx = process.argv.indexOf('--diff');
  const diffArg = diffFlagIdx !== -1 ? process.argv[diffFlagIdx + 1] : null;
  console.log(JSON.stringify(runMultiAgentHook(diffArg), null, 2));
}
