# 1 Agente + Skills vs. Multi-Agentes: Revisão Local Antes do Commit/PR

> Guia Técnico Prático dos canais **[Na Prática, Dev (`@NaPraticaDev`)](https://www.youtube.com/@NaPraticaDev)** e **[In Practice, Dev (`@InPracticeDev`)](https://www.youtube.com/@InPracticeDev)**.  
> Stack: **Java 21 + Spring Boot 3.5.6 (Gradle)** + **Hooks/Agente em Node.js** + **Docker-first** (zero necessidade de instalar JDK, Gradle ou Node na sua máquina).

---

## Como Rodar

### Opção 1 — 1 Comando via Docker (Sem Instalar JDK, Gradle ou Node)

Pré-requisito único: **Docker**.

```bash
# 1. Rodar os 3 cenários reais + benchmark comparativo completo
docker compose run --rm lab npm run demo

# 2. Rodar os testes JUnit 5 do projeto Java 21 / Spring Boot dentro do container
docker compose run --rm lab gradle test --no-daemon

# 3. Testar cada estágio isoladamente
docker compose run --rm lab node scripts/pre-commit-deterministic.js --diff sample_diffs/01-secret-leak.diff
docker compose run --rm lab node scripts/pre-pr-skill-agent.js --diff sample_diffs/02-sql-n-plus-1.diff
docker compose run --rm lab node scripts/pre-pr-skill-agent.js --diff sample_diffs/03-idor-security.diff
```

### Opção 2 — Rodar Localmente (Se Você Já Tem Java 21, Gradle e Node 20+)

```bash
# 1. Rodar os 3 cenários reais + benchmark comparativo
npm run demo

# 2. Rodar os testes JUnit 5 do projeto Java 21 / Spring Boot
gradle test

# 3. Testar cada estágio isoladamente
node scripts/pre-commit-deterministic.js --diff sample_diffs/01-secret-leak.diff
node scripts/pre-pr-skill-agent.js --diff sample_diffs/02-sql-n-plus-1.diff
node scripts/pre-pr-skill-agent.js --diff sample_diffs/03-idor-security.diff
```

### Modo LLM Real vs. Modo Didático Offline (Agnóstico de Provedor)
Você tem **2 formas** de rodar o mesmo catálogo `.agents/skills/` com IA real:

1. **Zero `API_KEY` extra (se você já usa IDE ou CLI autenticado):**
   - **Na IDE (GitHub Copilot, Cursor, Antigravity):** peça ao agente *"revise meu `git diff --staged` seguindo `.agents/skills/skills_registry.json`"* — ele aplica Progressive Disclosure e devolve `PASS`/`BLOCK` usando a assinatura que você já tem.
   - **No terminal via CLI:** `claude -p` (Claude Code) ou `gemini -p` (Gemini CLI) usam seu login autenticado sem precisar de chave paga por token.

2. **Via `API_KEY` ou Ollama local (ideal para Docker / CI headless):**
   - `ANTHROPIC_API_KEY` (Claude)
   - `OPENAI_API_KEY` (GPT)
   - `GEMINI_API_KEY` (Google Gemini)
   - `LLM_BASE_URL` (endpoint OpenAI-compatible local, como **Ollama**)

**Modo didático sem chave:** apenas para fins didáticos — para que você possa clonar e testar o guia localmente sem precisar criar conta ou gastar créditos de API — deixamos uma análise de demonstração fixada no repositório para os 3 diffs de exemplo. **Recomendamos fortemente plugar uma LLM ativa (via IDE/CLI ou `.env`) e rodar o teste real para ver o agente analisando ao vivo!**

---

## Como Destruir o Ambiente (Máquina 100% Limpa)

```bash
docker compose down --rmi local -v
```

Remove container, imagem local e volume de cache do Gradle sem deixar nenhum resíduo no seu sistema.

---

## Evolução Passo a Passo (Branches do Vídeo)

Acompanhe cada etapa da arquitetura trocando de branch com `git checkout <branch>`:

| Passo | Branch | O que você vê nesta etapa |
| :---: | :--- | :--- |
| **01** | `01-problema-multi-agentes` | Pipeline com **4 agentes encadeados** no `pre-commit`: explosão de tokens por repetição de contexto/handoffs, latência alta e fadiga de `--no-verify`. |
| **02** | `02-agente-generico-monolitico` | Troca para **1 agente genérico** com prompt monolítico no `pre-commit`: reduz chamadas, mas ainda carrega regras irrelevantes e gera ruído em commits WIP. |
| **03** | `03-pre-commit-deterministico` | **Fronteira de Ouro:** separa o que é determinístico (`pre-commit` em `< 1s`, zero LLM, pegando secrets vazados) do que exige raciocínio. |
| **04** | `04-skills-progressive-disclosure` | Introdução da pasta `.agents/skills/` com **Progressive Disclosure** (carrega apenas `sql-review` ou `security-review` conforme os arquivos do `git diff`) + contrato estrito `BLOCKER` vs `WARNING`. |
| **05** | `05-benchmark-e-solucao-final` | Solução completa + **benchmark reproduzível** (`npm run demo`) comparando todas as arquiteturas nos 3 cenários reais (`01-secret-leak`, `02-sql-n-plus-1`, `03-idor-security`). |

---

## Fontes Oficiais

- Anthropic Engineering — *Building Effective Agents*: https://www.anthropic.com/engineering/building-effective-agents
- Anthropic Engineering — *How we built our multi-agent research system*: https://www.anthropic.com/engineering/multi-agent-research-system
- Anthropic Engineering — *Equipping agents for the real world with Agent Skills*: https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills
- Git Documentation — *Customizing Git (Git Hooks)*: https://git-scm.com/book/en/v2/Customizing-Git-Git-Hooks
