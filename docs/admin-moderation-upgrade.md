# Admin moderation upgrade

## User problem and scope

Persona: a Caption Lab content moderator who needs to find poorly received captions, understand the evidence and make a reversible decision quickly. The old vote log showed individual responses but made staff manually assemble a caption-level picture and offered no moderation decision history.

The dashboard now links directly to a ranked moderation queue. Its default is the last 14 days, at least three votes, and at least 50% negative feedback. Staff can change the time window, minimum sample, status and sorting; search for text; inspect the complete image and caption; compare weekly rates with sample counts; and review model-level feedback. A low score is a signal for human review, not an automatic content violation.

Keep-visible, hide and restore decisions require a reason. The database records the signed-in moderator, timestamp, caption snapshot and revision atomically. Concurrent changes return a refresh message, and request UUIDs make retries idempotent. Hide preserves the source image and votes; non-admin reads/votes and consumer browsing exclude hidden captions. New negative feedback can reopen a previously reviewed caption.

## Data integrity

Live data always means real saved accounts and votes. The separate Demo mode contains 48 fictional participants, 24 caption examples, 12 source images and 768 simulated votes over fourteen past UTC days. These are stored in an admin-only `admin_demo_datasets` document, not the Auth/profiles/vote tables. Identities use `example.invalid`, and no friends' emails are used. The UI labels every relevant demo page; demo moderation is read-only. Timing charts describe current votes by saved first-cast/last-change timestamps, not a complete clickstream or measured engagement duration.

## Feedback attribution

Documented Sharika feedback: sign-in led to an unavailable server, preventing review, and the reviewer needed administrator access. Backend/authentication and role repairs address that feedback.

Proposed point for the next PM review (not a quote or prior approval): “Help staff turn negative feedback into an actionable moderation workflow: prioritize captions with enough downvotes, show the evidence, and make every decision reversible and traceable.” Request a real review before describing this as Sharika's feedback.

## Revised 3–5 minute script

- **0:00–0:30 — Persona and problem.** “I am a Caption Lab content moderator. My goal is to find captions that need attention and improve the content without losing user feedback. The old vote log showed individual votes, but I had to work out which captions were drawing consistent negative reactions.”
- **0:30–1:10 — Dashboard to queue.** Open the deployed admin app, select Demo, and follow Open moderation queue. “This is a clearly labeled synthetic scenario with 48 fictional participants and 768 votes, not evidence of actual adoption. The queue turns those signals into caption-level priorities, showing counts and downvote rates.”
- **1:10–2:00 — Inspect evidence.** Change time window/minimum sample/sort, then open a caption. “I can examine the whole image, wording, unique-voter count and two-week trend. Sample-size safeguards help me avoid overreacting to one vote. Model feedback helps identify patterns worth investigating.”
- **2:00–3:10 — Make and verify a real decision.** Switch to Live, choose a disposable caption you own, enter a reason, and hide it. Show the persisted hidden state and decision history, then restore it with a reason. “A moderation decision is separate from deleting content. Hiding preserves the image and votes, and restoring brings the caption back. The history records who acted, when, and why.” Demo mode intentionally cannot mutate real data.
- **3:10–3:45 — Feedback and outcome.** “Sharika reported that sign-in led to an unavailable server and requested administrator access. I repaired that access problem. Building on the need for a usable staff application, I added this moderation workflow; it is my proposed upgrade, which I will ask her to review. Staff can now move from feedback to a reasoned, reversible decision with a traceable record.”
- **3:45–4:15 — Explain the next evaluation.** “I will ask whether the default thresholds surface useful candidates and whether the review screen provides enough context. I will use that feedback to adjust prioritization and reduce unnecessary steps.” Close with the matching deployed URL and label the synthetic demonstration accurately.

## Verification and rollout

Apply migration 0013, then the isolated demo seed, before deploying both the admin app and consumer app from the same repository commit. `npm test` inside admin-app checks routes/roles and database behavior. Root admin/vote tests protect existing flows. Build both apps. Browser checks should cover hide/restore and refresh, a stale moderator tab preserving its reason, demo read-only behavior, filters, and live/demo navigation. Use the production URLs only after hosted builds succeed; exact deployment URLs also need their Supabase callback allowlisted.
