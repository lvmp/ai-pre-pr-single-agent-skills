---
name: pr-diff-gate
description: Base verdict contract for local Pre-PR AI review. Prevents noisy nitpicks by separating BLOCKER from WARNING.
---

# PR Diff Gate — Output & Severity Contract

## Objective
Evaluate ONLY the provided `git diff` using the dynamically loaded domain skills. Never rewrite unrelated code and never block on formatting/style (that belongs to deterministic `pre-commit` linters).

## Severity Rules
- **BLOCKER**: Real production risk (security breach/IDOR, unbounded query/N+1, data loss, broken contract). Causes exit code `1` (`BLOCK`).
- **WARNING**: Maintainability or minor performance note. Printed to terminal, NEVER blocks push/PR (`PASS`).

## Strict JSON Output Schema
```json
{
  "verdict": "PASS | BLOCK",
  "loaded_skills": ["pr-diff-gate", "..."],
  "findings": [
    {
      "severity": "BLOCKER | WARNING",
      "rule": "RULE_ID",
      "file": "relative/path/File.java",
      "line": 42,
      "message": "Objective explanation of the production risk.",
      "fix": "Minimal actionable change to resolve the issue."
    }
  ]
}
```
