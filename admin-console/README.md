# Arrakis interaction console

A separate local admin app for inspecting persisted post interactions. Run from the repository root:

```sh
npm install
npm run dev:admin
```

Open **http://localhost:3333**. Node.js 22 is required. The feed app does not need to be running.

The server loads `admin-console/.env.local` if present, then falls back to `apps/web/.env.local`. Existing shell variables take precedence. No credentials reach the browser. To use another database, copy this folder's `.env.example` to `.env.local` and set `DATABASE_URL`.

The server binds only to `127.0.0.1`, validates Host and Origin, and has no write endpoints. Queries run in read-only transactions with an eight-second statement timeout. This local console has no login; do not expose it through a public proxy or tunnel. Add admin authentication before remote deployment. A dedicated SELECT-only database role is recommended for that deployment.

## Explore

- Select 24 hours, 7 days, 30 days, or all time. Refresh manually for new data.
- Search posts by title, builder, or category; sort by activity, views, previews, or publication date.
- Select a post to see event counts, distinct event actors, feed and preview dwell, social activity, exit feedback, engagement tiers, and reported preflight checks.
- Preview exits include unanswered prompts. The overview and each post show an explicit **No feedback selected** count; these records still contain saved activity. Filter the timeline to **Preview exit** and expand a record to see its `quick_feedback_tag: null`. A missing tag can come from the prompt timeout or opening another preview before responding; it does not mean Buggy.
- Compare daily activity in UTC, filter the timeline by event type, and inspect the exact stored JSON. Timeline times use your browser's timezone.
- Load older events in pages of 50. Export downloads **only the loaded events** with window and filter metadata.

## Meaning and limitations

Counts use the selected event window except published-post counts and explicitly labeled current likes/comments, which are lifetime state. Posts with zero events remain visible. A dash means no measurements, not zero dwell. Distinct actors are calculated per post; the app does not sum them into a misleading platform-wide unique-user count.

Tracking currently covers signed-in users. Feed views are dwell estimates, not video watches or detail-page visits. Try attempts come from the CLI/API Run form, not web preview opens. A preview record is an exit snapshot, not a verified trial. Feedback is optional. Health results are reported preflight outcomes, not verified uptime. Delivery is best effort. Do not interpret these independent counts as a conversion funnel.

The console reads existing data without changing tracking, ranking, or database schema. Its HTTP contracts live in `packages/contracts/src/admin-console.ts`; database queries, routes, and the browser view are separate files.

## Checks

```sh
npm --workspace @arrakis/admin-console run typecheck
npm --workspace @arrakis/admin-console run lint
npm --workspace @arrakis/admin-console test
# With the console running and a reachable, migrated database:
npm --workspace @arrakis/admin-console run test:smoke
```

The smoke check exercises the real database through HTTP without inserting events. It checks post detail, aggregate consistency, event filtering, pagination when available, and local access restrictions. Browser accessibility and layout should also be reviewed before remote deployment.
