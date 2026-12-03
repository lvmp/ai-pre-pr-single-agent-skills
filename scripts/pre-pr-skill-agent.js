import fs from 'node:fs';
import path from 'node:path';
import { estimateTokens, extractChangedFiles, globMatch, loadDiff, parseAddedLines } from './lib/diff-utils.js';

function evaluateWithLoadedSkills(loadedSkillIds, addedLines) {
  const findings = [];

  if (loadedSkillIds.includes('sql-review')) {
    let insideLoop = false;
    for (const item of addedLines) {
      if (/\bfindAll\s*\(\s*\)/.test(item.text)) {
        findings.push({
          severity: 'BLOCKER',
          rule: 'SQL_UNBOUNDED_SCAN',
          file: item.file,
          line: item.line,
          message: 'Unbounded findAll() scan without pagination risks OOM and latency spikes in production.',
          fix: 'Replace with paginated query (Pageable or explicit limit/safeSize scoped by tenantId).',
        });
      }
      if (/\bfor\s*\(/.test(item.text)) insideLoop = true;
      if (insideLoop && /Repository\.\w+\s*\(/.test(item.text)) {
        findings.push({
          severity: 'BLOCKER',
          rule: 'SQL_N_PLUS_ONE_LOOP',
          file: item.file,
          line: item.line,
          message: 'Repository query invoked inside a loop triggers N+1 SQL queries.',
          fix: 'Fetch child items in a single batched query (IN clause or @EntityGraph / JOIN FETCH).',
        });
      }
    }
  }

  if (loadedSkillIds.includes('security-review')) {
    for (const item of addedLines) {
      if (/repository\.findById\s*\(\s*id\s*\)/.test(item.text)) {
        findings.push({
          severity: 'BLOCKER',
          rule: 'SEC_IDOR_MISSING_TENANT',
          file: item.file,
          line: item.line,
          message: 'Direct findById(id) in Controller without tenantId/ownerId scope exposes cross-tenant IDOR.',
          fix: 'Use repository.findByIdAndTenant(id, tenantId) binding the authenticated tenant header/JWT claim.',
        });
      }
      if (/System\.out\.println|log\.info\s*\(.*(token|password|authorization)/i.test(item.text)) {
        findings.push({
          severity: 'BLOCKER',
          rule: 'SEC_PII_IN_LOGS',
          file: item.file,
          line: item.line,
          message: 'Potential sensitive credential or PII written directly to application logs.',
          fix: 'Remove sensitive fields or mask them before logging.',
        });
      }
    }
  }

  return findings;
}

async function callLiveLlm(systemPrompt, userPrompt) {
  // Provider-agnostic: supports Anthropic (Claude), OpenAI/Ollama (GPT/local), or Google (Gemini)
  if (process.env.ANTHROPIC_API_KEY) {
    const model = process.env.LLM_MODEL || 'claude-sonnet-4-20250514';
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 700,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!resp.ok) throw new Error(`Anthropic API HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const text = data.content?.map((c) => c.text || '').join('\n') || '';
    return {
      provider: `live-anthropic (${model})`,
      raw: text,
      input_tokens: data.usage?.input_tokens ?? estimateTokens(systemPrompt + userPrompt),
      output_tokens: data.usage?.output_tokens ?? estimateTokens(text),
    };
  }

  if (process.env.OPENAI_API_KEY || process.env.LLM_BASE_URL) {
    const baseUrl = (process.env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = process.env.LLM_MODEL || 'gpt-4.1-mini';
    const headers = { 'content-type': 'application/json' };
    if (process.env.OPENAI_API_KEY) headers.authorization = `Bearer ${process.env.OPENAI_API_KEY}`;
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    if (!resp.ok) throw new Error(`OpenAI-compatible API HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const text = data.choices?.[0]?.message?.content || '';
    return {
      provider: `live-openai-compatible (${model})`,
      raw: text,
      input_tokens: data.usage?.prompt_tokens ?? estimateTokens(systemPrompt + userPrompt),
      output_tokens: data.usage?.completion_tokens ?? estimateTokens(text),
    };
  }

  if (process.env.GEMINI_API_KEY) {
    const model = process.env.LLM_MODEL || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      }),
    });
    if (!resp.ok) throw new Error(`Gemini API HTTP ${resp.status}: ${await resp.text()}`);
    const data = await resp.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n') || '';
    return {
      provider: `live-gemini (${model})`,
      raw: text,
      input_tokens: data.usageMetadata?.promptTokenCount ?? estimateTokens(systemPrompt + userPrompt),
      output_tokens: data.usageMetadata?.candidatesTokenCount ?? estimateTokens(text),
    };
  }

  return null;
}

function parseLiveLlmVerdict(rawText) {
  if (!rawText) return null;
  const fenced = rawText.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText.trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    if (Array.isArray(parsed.findings)) {
      return {
        verdict: parsed.verdict === 'BLOCK' || parsed.findings.some((f) => f.severity === 'BLOCKER') ? 'BLOCK' : 'PASS',
        findings: parsed.findings,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export async function runPrePrSkillAgent(diffArg) {
  const registryPath = path.resolve('.agents/skills/skills_registry.json');
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const { source, content } = loadDiff(diffArg);
  const changedFiles = extractChangedFiles(content);
  const addedLines = parseAddedLines(content);

  // Level 1 Progressive Disclosure: match triggers from lightweight metadata only
  const matchedSkills = registry.skills.filter((skill) => {
    if (skill.always_load) return true;
    return changedFiles.some((f) => skill.file_patterns.some((p) => globMatch(f, p)));
  });

  // Level 2 Progressive Disclosure: load ONLY matched SKILL.md bodies
  const loadedDocs = matchedSkills.map((s) => ({
    id: s.id,
    content: fs.readFileSync(path.resolve(s.path), 'utf8'),
  }));

  const systemPrompt = [
    'You are a focused Single-Agent Local Pre-PR Reviewer.',
    'Apply ONLY the loaded Skills below and output strict JSON.',
    ...loadedDocs.map((d) => `\n--- SKILL: ${d.id} ---\n${d.content}`),
  ].join('\n');

  const userPrompt = `Changed files: ${changedFiles.join(', ')}\n\nGit diff:\n${content}`;

  const liveResult = await callLiveLlm(systemPrompt, userPrompt);
  const loadedSkillIds = loadedDocs.map((d) => d.id);
  const liveParsed = liveResult ? parseLiveLlmVerdict(liveResult.raw) : null;
  const findings = liveParsed ? liveParsed.findings : evaluateWithLoadedSkills(loadedSkillIds, addedLines);
  const verdict = liveParsed
    ? liveParsed.verdict
    : (findings.some((f) => f.severity === 'BLOCKER') ? 'BLOCK' : 'PASS');

  const inputTokens = liveResult?.input_tokens ?? estimateTokens(systemPrompt + userPrompt);
  const outputTokens = liveResult?.output_tokens ?? estimateTokens(JSON.stringify(findings));

  return {
    architecture: 'single-agent + progressive-skills (pre-pr)',
    mode: liveResult ? liveResult.provider : 'didactic-offline-fixture (no live LLM — set API key or Ollama to run real inference)',
    source,
    changed_files: changedFiles,
    loaded_skills: loadedSkillIds,
    skipped_skills: registry.skills.map((s) => s.id).filter((id) => !loadedSkillIds.includes(id)),
    llm_calls: 1,
    input_tokens: inputTokens,
    output_tokens: outputTokens,
    total_tokens: inputTokens + outputTokens,
    estimated_latency_s: 2.8,
    noise_warnings: 0,
    verdict,
    findings,
  };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('pre-pr-skill-agent.js')) {
  const diffFlagIdx = process.argv.indexOf('--diff');
  const diffArg = diffFlagIdx !== -1 ? process.argv[diffFlagIdx + 1] : null;
  const result = await runPrePrSkillAgent(diffArg);
  console.log(JSON.stringify(result, null, 2));
  if (result.verdict === 'BLOCK') process.exitCode = 1;
}
