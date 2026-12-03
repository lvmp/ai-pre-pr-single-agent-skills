---
name: sql-review
description: Loaded ONLY when git diff touches *Repository*.java, *Dao*.java, or *.sql files.
---

# SQL & Spring Data JPA Review Skill

## Checklists (BLOCKER if violated)
1. **SQL_UNBOUNDED_SCAN**: Flag any `findAll()` or query returning `List<...>` without pagination (`Pageable`, `limit`, `safeSize`) on business entities.
2. **SQL_N_PLUS_ONE_LOOP**: Flag repository/database calls executed inside a `for`, `while`, or `.stream().map(...)` loop.
3. **SQL_STRING_CONCAT**: Flag raw SQL concatenated with `+` instead of bound parameters (`?` / `:param`).

## Non-Goals (Do NOT report)
- Do not comment on Java variable naming, import order, or Javadoc formatting.
