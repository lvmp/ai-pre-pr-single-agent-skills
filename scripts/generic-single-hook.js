import { estimateTokens, loadDiff } from './lib/diff-utils.js';

/**
 * Step 02 (02-agente-generico-monolitico): 1 generic agent without Progressive Disclosure,
 * dumping every guideline into one monolithic prompt on every pre-commit.
 */
const MONOLITHIC_GUIDELINES = `
[SECURITY POLICY] Check IDOR, missing tenantId, PII in logs, auth headers, SQL injection, secrets.
[SQL POLICY] Check unbounded findAll(), N+1 queries inside loops, missing pagination, raw SQL concat.
[CLEAN CODE POLICY] Check method naming, Javadoc, import order, variable names, SOLID principles.
[EXTRA UNRELATED GUIDELINES] Frontend React rules, CSS naming, Terraform style, Docker linting, Javadoc formatting.
`.repeat(6);

export function runGenericSingleHook(diffArg) {
  const { source, content } = loadDiff(diffArg);
  const monolithicPrompt = [
    'Review this diff for EVERYTHING: security, SQL, naming, comments, formatting, SOLID, tests, Docker, and architecture.',
    MONOLITHIC_GUIDELINES,
    content,
  ].join('\n');

  const inputTokens = estimateTokens(monolithicPrompt);
  const outputTokens = 320;

  return {
    architecture: 'single-agent generic monolithic (pre-commit)',
    source,
    llm_calls: 1,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_tokens: inputTokens + outputTokens,
    estimated_latency_s: 5.9,
    noise_warnings: 4,
    risk: 'MEDIUM (loads irrelevant rules, noisy nitpicks on WIP commits)',
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('generic-single-hook.js')) {
  const diffFlagIdx = process.argv.indexOf('--diff');
  const diffArg = diffFlagIdx !== -1 ? process.argv[diffFlagIdx + 1] : null;
  console.log(JSON.stringify(runGenericSingleHook(diffArg), null, 2));
}
