import { runDeterministicPreCommit } from './pre-commit-deterministic.js';
import { runMultiAgentHook } from './multi-agent-hook.js';
import { runGenericSingleHook } from './generic-single-hook.js';
import { runPrePrSkillAgent } from './pre-pr-skill-agent.js';

const showScenarios = process.argv.includes('--scenarios');

async function main() {
  console.log('======================================================================');
  console.log(' Na Pratica, Dev — Benchmark Real: Multi-Agentes vs 1 Agente + Skills');
  console.log('======================================================================\n');

  if (showScenarios) {
    console.log('--- CENARIO 1: Secret Leak no pre-commit (Camada Deterministica) ---');
    const c1 = runDeterministicPreCommit('sample_diffs/01-secret-leak.diff');
    console.log(`Veredito: ${c1.verdict} | LLM calls: ${c1.llm_calls} | Tokens: ${c1.tokens_used} | Latencia: ${c1.latency_ms}ms`);
    console.log(`Regra acionada: ${c1.findings.map((f) => `${f.rule} (L${f.line})`).join(', ')}\n`);

    console.log('--- CENARIO 2: SQL N+1 / Unbounded Scan no pre-pr (Skill: sql-review) ---');
    const c2 = await runPrePrSkillAgent('sample_diffs/02-sql-n-plus-1.diff');
    console.log(`Veredito: ${c2.verdict} | Skills carregadas: [${c2.loaded_skills.join(', ')}] | Ignoradas: [${c2.skipped_skills.join(', ')}]`);
    console.log(`Tokens totais: ${c2.total_tokens} | Regras: ${c2.findings.map((f) => `${f.rule} (L${f.line})`).join(', ')}\n`);

    console.log('--- CENARIO 3: IDOR em Controller no pre-pr (Skill: security-review) ---');
    const c3 = await runPrePrSkillAgent('sample_diffs/03-idor-security.diff');
    console.log(`Veredito: ${c3.verdict} | Skills carregadas: [${c3.loaded_skills.join(', ')}] | Ignoradas: [${c3.skipped_skills.join(', ')}]`);
    console.log(`Tokens totais: ${c3.total_tokens} | Regras: ${c3.findings.map((f) => `${f.rule} (L${f.line})`).join(', ')}\n`);
  }

  const targetDiff = 'sample_diffs/02-sql-n-plus-1.diff';
  const multi = runMultiAgentHook(targetDiff);
  const generic = runGenericSingleHook(targetDiff);
  const skillAgent = await runPrePrSkillAgent(targetDiff);

  const reductionVsMulti = (((multi.total_tokens - skillAgent.total_tokens) / multi.total_tokens) * 100).toFixed(1);
  const reductionVsGeneric = (((generic.total_tokens - skillAgent.total_tokens) / generic.total_tokens) * 100).toFixed(1);

  console.log('--- COMPARATIVO DE ARQUITETURA (Diff: OrderRepository.java) ---');
  console.table([
    {
      Arquitetura: '01: Multi-Agentes (4 agentes)',
      LLM_Calls: multi.llm_calls,
      Tokens_Totais: multi.total_tokens,
      Latencia_Est_s: multi.estimated_latency_s,
      Ruido_Warnings: multi.noise_warnings,
    },
    {
      Arquitetura: '02: 1 Agente Generico (sem Skill)',
      LLM_Calls: generic.llm_calls,
      Tokens_Totais: generic.total_tokens,
      Latencia_Est_s: generic.estimated_latency_s,
      Ruido_Warnings: generic.noise_warnings,
    },
    {
      Arquitetura: '04: 1 Agente + Progressive Skills',
      LLM_Calls: skillAgent.llm_calls,
      Tokens_Totais: skillAgent.total_tokens,
      Latencia_Est_s: skillAgent.estimated_latency_s,
      Ruido_Warnings: skillAgent.noise_warnings,
    },
  ]);

  console.log(`Economia de tokens (Skills vs Multi-Agentes): -${reductionVsMulti}%`);
  console.log(`Economia de tokens (Skills vs 1 Agente Generico): -${reductionVsGeneric}%`);
}

main();
