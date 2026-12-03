---
name: security-review
description: Loaded ONLY when git diff touches *Controller*.java, *Auth*.java, or *Security*.java files.
---

# Spring Controller Security & IDOR Review Skill

## Checklists (BLOCKER if violated)
1. **SEC_IDOR_MISSING_TENANT**: Flag any endpoint fetching or mutating a resource by `@PathVariable` ID (`findById(id)`) without scoping by authenticated `tenantId` or `ownerId`.
2. **SEC_PII_IN_LOGS**: Flag `log.info(...)` / `System.out.println(...)` printing tokens, passwords, CPF/SSN, or full authorization headers.
3. **SEC_PERMIT_ALL_MUTATION**: Flag `POST`/`PUT`/`DELETE` endpoints missing authentication/authorization checks.

## Non-Goals (Do NOT report)
- Do not duplicate deterministic secret regex checks already enforced in `pre-commit`.
