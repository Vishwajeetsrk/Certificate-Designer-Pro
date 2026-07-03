---
name: OpenAPI/DB schema drift causes silent 500s
description: When a response field is required in the OpenAPI spec (and generated Zod schema) but missing from the Drizzle DB table, insert routes fail late with a confusing ZodError.
---

If an OpenAPI schema (e.g. `Certificate`) requires a field like `issueDate` in its response, but the corresponding Drizzle table doesn't have that column, POST/insert routes that do `ResponseSchema.parse(row)` will throw a `ZodError: invalid_date` (or similar) at the response-parsing step — not at request validation. The request body itself can be perfectly valid and still 500.

**Why:** Codegen (Orval/Zod from OpenAPI) and the Drizzle schema are maintained separately in this stack; nothing enforces they stay in sync. A field added to the OpenAPI contract silently drifts from the DB until an actual insert is attempted and the returned row is validated against the response schema.

**How to apply:** When a POST/insert endpoint throws a Zod parse error mentioning a field name that "should" exist, check whether that field is actually a column in the corresponding `lib/db/src/schema/*.ts` table before assuming a request-payload bug. Add the missing column (with a sensible default, e.g. `defaultNow()` for timestamps) and re-run `pnpm --filter @workspace/db run push`.
