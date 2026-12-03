import { performance } from 'node:perf_hooks';
import { loadDiff, parseAddedLines } from './lib/diff-utils.js';

const SECRET_PATTERNS = [
  { id: 'DET_SECRET_LIVE_KEY', regex: /\bsk_(live|test)_[a-zA-Z0-9_]{12,}\b/, msg: 'Hardcoded payment/API secret key detected.' },
  { id: 'DET_AWS_ACCESS_KEY', regex: /\bAKIA[0-9A-Z]{16}\b/, msg: 'Hardcoded AWS Access Key detected.' },
  { id: 'DET_PRIVATE_KEY', regex: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/, msg: 'Private key material detected in diff.' },
];

export function runDeterministicPreCommit(diffArg) {
  const t0 = performance.now();
  const { source, content } = loadDiff(diffArg);
  const addedLines = parseAddedLines(content);
  const findings = [];

  for (const item of addedLines) {
    for (const rule of SECRET_PATTERNS) {
      if (rule.regex.test(item.text)) {
        findings.push({
          severity: 'BLOCKER',
          rule: rule.id,
          file: item.file,
          line: item.line,
          message: rule.msg,
          fix: 'Move credential to environment variable / secret manager and rotate the exposed key.',
        });
      }
    }
  }

  const elapsedMs = Number((performance.now() - t0).toFixed(2));
  const verdict = findings.some((f) => f.severity === 'BLOCKER') ? 'BLOCK' : 'PASS';

  return {
    stage: 'pre-commit (deterministic)',
    source,
    verdict,
    llm_calls: 0,
    tokens_used: 0,
    latency_ms: elapsedMs,
    findings,
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('pre-commit-deterministic.js')) {
  const diffFlagIdx = process.argv.indexOf('--diff');
  const diffArg = diffFlagIdx !== -1 ? process.argv[diffFlagIdx + 1] : null;
  const result = runDeterministicPreCommit(diffArg);
  console.log(JSON.stringify(result, null, 2));
  if (result.verdict === 'BLOCK') process.exitCode = 1;
}
