# Arrakis task board

## Database and web

- [x] Define the `arrakis` schema and generate Drizzle migrations.
- [x] Create a repeatable command to seed one development user.
- [x] Move Next.js project, feed, profile, follow, event, hackathon, and leaderboard queries to the new schema.
- [x] Apply both migrations to the Supabase development database and verify the feed, hackathon, and leaderboard APIs.
- [ ] Verify publish and other browser flows against the Supabase development database.
- [ ] Wire durable likes, threaded comments, and bookmarks to the UI.
- [x] Add local browser uploads for videos, thumbnails, and screenshot galleries.
- [x] Simplify Publish to Web App and Desktop App links.
- [ ] Verify file uploads against the configured Storage bucket and add authorization and media deletion.

## Identity and permissions

- [x] Define custom credential and session tables.
- [ ] Implement sign-in, session handling, and ownership checks before exposing write routes publicly.

## Try, recommendations, and rewards

- [x] Store Try clicks and project interaction events.
- [ ] Implement the isolated demo runner and persist verified trial outcomes.
- [ ] Enable reviews tied to completed trials.
- [ ] Add recommendation signals and evaluate ordering against real interaction data.
- [ ] Award points idempotently and calculate verified utility and rank history.
