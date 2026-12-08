# Arrakis task board

## Database and web

- [x] Define the `arrakis` schema and generate Drizzle migrations.
- [x] Create a repeatable command to seed one development user.
- [x] Move Next.js project, feed, profile, follow, event, hackathon, and leaderboard queries to the new schema.
- [x] Apply both migrations to the Supabase development database and verify the feed, hackathon, and leaderboard APIs.
- [ ] Verify publish and other browser flows against the Supabase development database.
- [x] Wire durable likes and threaded comments to the UI.
- [x] Open feed discussions in a modal and show actionable browser preview errors.
- [x] Load external HTTPS web apps in the preview and let viewers adjust its width and height.
- [ ] Let post creators suggest default width and height for in-app views.
- [ ] Add persistent bookmarks.
- [x] Show homepage scores and uptime only when supplied by the backend.
- [x] Use a consistent frame for reel videos and posters and open the YouTube player on demand.
- [x] Collapse reel captions and exclude the viewer’s own projects from home discovery.
- [x] Add local browser uploads for videos, thumbnails, and screenshot galleries.
- [x] Simplify Publish to Web App and Desktop App links.
- [ ] Verify authenticated file uploads against the configured Storage bucket and add media deletion.
- [x] Add a repeatable Storage bucket setup command with configuration and upload/read/delete verification.
- [x] Upload, replace, and remove profile photos in Supabase Storage; remove stored project media when deleting a post.

## Identity and permissions

- [x] Define custom credential and session tables.
- [x] Implement sign-in, server-side sessions, and ownership checks.
- [ ] Add rate limits to auth endpoints.
- [ ] Add email verification and password recovery.

## Try, recommendations, and rewards

- [x] Store Try clicks and project interaction events.
- [x] Add a separate local admin console on port 3333 for per-post interaction summaries and event inspection.
- [ ] Implement the isolated demo runner and persist verified trial outcomes.
- [ ] Enable reviews tied to completed trials.
- [ ] Make the Try web-preview feedback form usable and persist Worked/Buggy, Would use again, and written notes; distinguish unverified browser feedback from verified trial reviews, replace the unavailable `/api/reviews` path, and show save success or failure.
- [ ] Add recommendation signals and evaluate ordering against real interaction data.
- [ ] Award points idempotently and calculate verified utility and rank history.
