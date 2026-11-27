<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Moderation upgrade (2026-11-27)
- Apply `../supabase/migrations/0013_caption_moderation.sql` before deployment. `/admin/moderation` provides a ranked queue, vote-window/sample filters, caption evidence, keep/hide/restore decisions and an append-only decision history. All pages/actions require an admin; the RPC verifies admin status, derives actor/time, locks the caption and rejects stale revisions. Its request UUID deduplicates retries.
- Hidden captions remain available to staff and keep their votes; restrictive RLS hides them from non-admins. The consumer app also filters them explicitly in galleries, caption pages and Reels, including when viewed by an admin.
- `../supabase/seed-admin-demo.sql` writes one explicitly synthetic document to `admin_demo_datasets`: 48 fictional identities and 768 votes, using reserved example.invalid addresses and past UTC dates. It never inserts Auth accounts, real profiles, real votes, or invented human reviews. Stats/Users/Votes/Moderation support `?dataset=demo`, show a persistent disclosure, and preserve the mode across those sections. Demo moderation is read-only.
- Use `npm test` for authorization, real PostgreSQL/PostgREST moderation, idempotency, stale writes and isolated demo-data tests; `node tests/preview.mjs` provides a disposable localhost fixture with a flagged caption. No production credentials are read by fixtures.
- The PM's documented feedback concerned broken sign-in and administrator access. The moderation workflow is a new proposed improvement, not a claim of additional PM feedback or approval. See `../docs/admin-moderation-upgrade.md`.
