# Homepage cleanup and service connections

Written against: `4752c9def40d6228638fe87f62ee8da8858ea38b` plus the existing uncommitted workspace changes, 2026-11-29.

Source audit only. No browser inspection, live database verification, or product source changes. Statements about persistence describe the implemented query path, not deployment health.

## Design language

- Audited surface: `/`, from `app/page.tsx` through `HomeFeed`, `ReelCard`, the desktop context rail, and Try/Share/discussion dialogs.
- Design sources: `AGENTS.md`, `DESIGN.md`, `PLANS.md`; the user reports that the posts are cluttered.
- Documented decisions: desert palette; demo and Try as the primary task; one project per post; persistent data; explicit unavailable responses for unfinished services.
- Governing owners and consumers: `apps/web/src/app/page.tsx` loads data; `components/home-feed.tsx` composes the surface; `components/reel-card.tsx` owns the post presentation; `lib/data.ts` supplies feed contracts; `lib/db.ts` maps persistent records.
- Explicit exceptions: None documented.

## Findings

| # | Problem | Evidence | Proposed change | Scope | Confidence |
| --- | --- | --- | --- | --- | --- |
| 1 | The reel shows a fabricated usability score alongside actual likes. | `reel-card.tsx:196` substitutes `1.45`; `db.ts:143–165` never supplies usabilityScore. Persistent truth is required by AGENTS.md. | Remove the Use/Pop score pill from the reel. | ReelCard | High |
| 2 | Homepage copy describes a ranking mechanism that is not running. | `home-feed.tsx:208` claims zero clout bias; `:344` claims hands-on ranking. `db.ts:262–263` orders the feed by likes and recency; `:307–340` ranks by likes or ledger points. | Remove the promotional header badge and Community Standings explainer card. The Standings navigation remains available. | HomeFeed | High |
| 3 | Every Try button promises an in-app browser although posts support distinct modes. | `reel-card.tsx:364–367` always says Try Live Demo / In-App Browser, while `:29–34` distinguishes Web App and Desktop App. PLANS.md explicitly supports desktop download links. | Keep the primary label “Try it” and derive its supporting label from the actual demo mode. | ReelCard | High |

## Improve first

Remove the unsupported score pill. It is a concrete source of both clutter and misleading information on each desktop reel.

## What is real, and what remains unfinished

Paths below are relative to `apps/web/src/` unless otherwise specified.

| Component or claim | Current truth | Connection needed |
| --- | --- | --- |
| Main feed and Following | Real projects from Postgres. Default ordering is likes then recency; Following uses the follow graph. `lib/data.ts:75–97`, `lib/db.ts:256–263`. | Keep these paths. A personalized recommender is a separate future integration; `services/recommender/app/main.py` currently returns 503. |
| Likes and comments | Durable routes and UI exist: `components/project-like-button.tsx`, `components/project-discussion.tsx`, `app/api/posts/[id]/likes/route.ts`, `app/api/posts/[id]/comments/route.ts`. | Preserve. Verify with authenticated browser interactions and reloads when implementing cleanup. |
| Share | Actual project URLs, clipboard/native share, and event emission exist in `components/share-sheet.tsx`. | Preserve. Event tracking requires an authenticated session scope (`lib/events.ts:29`); public sharing itself works without it. |
| Save | Permanently disabled in `components/reel-card.tsx:224–243`; no bookmark persistence exists. | Hide on the reel for now. To enable: define authenticated bookmark read/write contracts, add persistent user/project bookmarks, implement idempotent save/delete with ownership checks, hydrate saved state, then expose the button and a place to retrieve saved projects. |
| Use / Pop | Use is a hardcoded 1.45 fallback; Pop falls back to actual like count under an unexplained label. | Remove from the reel. Before restoring elsewhere, define the metric and observation window and derive it from persisted verified outcomes. Missing metrics must be unavailable, not invented defaults. |
| Uptime ring / Verified Demo | Fresh Builds announces 0% uptime because `lib/db.ts:159` hardcodes every health metric to zero. Verified badges are inactive under current mappings. | Remove health semantics until measured. Later persist timestamped server observations and aggregate a defined window. One preflight request is not uptime, and iframe loading is not a verified trial. |
| Fresh Builds | Real recent projects, ordered newest first. No zero-follower guarantee or emerging-builder selection is implemented (`lib/db.ts:256`). | Can remain as a compact “Latest builds” list. Use project thumbnails/titles; remove unsupported health text and emerging-builder claims. A cold-start guarantee requires explicit selection and exposure accounting. |
| Builders to Follow | Real users, excluding self and already-followed accounts; sorted by follower count (`lib/db.ts:211–218`). Follow writes persist. | No service connection needed. Optional to move to Explore to reduce homepage density. Do not describe the current selection as personalized or anti-clout. |
| Follow on the reel | Writes persist, but initial state reads `item.viewerState?.followingAuthor` (`reel-card.tsx:44`), which `lib/data.ts` never supplies. | Hydrate followingAuthor from the authenticated viewer's follow graph. Share successful follow changes across cards and suggestions for the same author; handle self and pending states. |
| Recommendation chip | Default feed gives a real “Ordered by likes and recency” reason, but `components/reason-chip.tsx` replaces it with “Community Pick.” Following becomes “Recommended via” despite a direct follow. | Show truthful mode-specific reason text now. Only show taste/cold-start reasons after the ranking source actually selects for those reasons. |
| Web Try preview | External URL preview, preflight, and sizing controls are implemented in `components/in-app-browser.tsx`. | Keep. Opening it does not currently emit the `try` event: emission is inside the container submit handler in `components/try-sheet.tsx:337`. Add a single event at the intended launch action and avoid duplicate emission. Describe this as a Try click, not successful usage. |
| Container/API tab | UI and proxy routes exist; `services/sandbox/src/index.ts` returns 503 for runs and streams. | Hide unavailable modes in ordinary web/desktop flows. A future integration needs validated mode-specific inputs, authenticated run ownership, server-created persistent run IDs/status, and the isolated runner with all AGENTS.md limits. The current POST proxy does not forward submitted inputs. |
| Structured feedback / trial XP / Tested by you | `app/api/reviews/route.ts` always returns 503. Browser preview never reaches the succeeded run state required by the form. The sheet initializes a local run ID; that is not proof. | Hide the structured review form until a server-confirmed completed trial exists. Then validate viewer/project/run ownership and terminal status, persist the review, and grant rewards idempotently. Hydrate tried state from those outcomes, never clicks. |
| Exit feedback toast | `components/try-sheet.tsx` sends quick feedback through `/api/telemetry`; `lib/db.ts:295–304` persists sandbox_telemetry events. | This is already connected as client-reported telemetry. It does not create a structured review, grant XP, or verify utility. Keep that distinction if retaining the toast. |
| Standings | Builder/project likes and reward ledger totals are real queries. Trial-based breakdowns and rank history are placeholders (`lib/db.ts:307–340`). | Use accurate copy now. Verified utility needs completed trials; tester points need actual reward grants; rank changes need stored historical snapshots. The scoring HTTP service currently returns 503. |

## Proposed simplified post

Based on the user's clutter report, retain the demo, builder handle, linked title, short problem statement, one prominent Try it action, and working Like/Comment/Share controls. Keep one concise, truthful attribution as required by DESIGN.md. Move tags, hackathon attribution, mode details, and diagnostics to the project page. Hide Save and unimplemented verification/review surfaces. Keep moderation information discoverable on the project page; do not turn technical duplicate warnings into decorative badges.

The desktop rail is optional discovery content, not a dependency of trying a project. Prefer one small Latest builds list and move builder discovery to Explore. This layout recommendation needs browser validation; source review alone cannot establish the final spacing or media proportions.

## Connection order

1. Presentation cleanup: remove unsupported metrics/copy and unavailable controls; retain persistent social actions and current media playback.
2. Repair existing integration gaps: viewer follow state, truthful recommendation labels, mode-specific Try labels, and web Try-click recording.
3. Add bookmarks as a complete feature with contracts, persistence, authenticated handlers, hydrated state, and retrieval.
4. Build verified trial persistence and isolated execution. Only then enable structured reviews, utility badges, trial ranking, and reward grants.
5. Evaluate recommendation signals on actual interaction history before exposing personalization claims.

Use `packages/contracts` first for any new API/data shape, then database access, route handlers, and UI in separate layers. Do not reconnect retired runtime mock feeds. `packages/contracts/src/mocks/seed-data.ts` still exists and scoring test/engine code uses it, but the traced homepage reads the persistent query layer. The scoring HTTP entrypoint does not expose that engine.

## Validation for implementation

- Run the fixing-accessibility checklist for changed UI and fixing-motion-performance for changes to feed playback or scrolling.
- Check narrow mobile, short landscape, and desktop: content and Try remain reachable; long titles and missing thumbnails are usable.
- Check guest and signed-in states, empty/error feeds, mode switching, and both web and desktop project targets.
- Verify persistent likes, comments, and follows after reload. Confirm a web Try emits one click event and never grants verified-trial status.
- Check dialog keyboard/focus behavior and reduced motion.
- Run `npm run lint`, `npm run typecheck`, `npm test`, and an e2e happy path for the changed feature. Update TODOS.md with completed work; update PLANS.md only if accepted scope changes.
- No implementation checks were run for this source-only audit. No dependencies or schema changes are proposed as part of the immediate presentation cleanup.
