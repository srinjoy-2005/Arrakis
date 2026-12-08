# Arrakis

Arrakis is a project feed for discovering useful indie tools, trying demos, and sharing feedback. One project is one feed post. Both names refer to the same record in `arrakis.projects`.

## Local development

Use Node.js 22 and a Supabase Postgres database for development.

1. Install dependencies with `npm install`.
2. If `apps/web/.env.local` is missing, copy `.env.example` to that path.
3. Set `DATABASE_URL` to the PostgreSQL URI from the Supabase Connect panel. A password containing URI delimiters needs percent encoding. Keep credentials in the env file.
4. Run `npm run db:migrate`.
5. Run `npm run dev` and open `https://localhost:3000`. Next.js sets up a local HTTPS certificate. Register from the Sign in screen.

To sign in as an existing development user and keep its projects, run `npm run db:claim-dev -- <numeric-user-id> <email>` from a terminal. The command prompts for the password and refuses to replace an existing login. You can still run `npm run db:seed-dev` to create a development user before claiming it.

Set `ARRAKIS_ORIGIN` to the exact HTTPS origin of your deployment (without a trailing slash). The app uses a host-only cookie over HTTPS. Email verification, password recovery, and auth rate limiting are tracked in the task board.

### Project media

Publish accepts a YouTube link or an MP4 or WebM upload up to 40 MiB. You can add a custom thumbnail and up to eight screenshots as JPEG, PNG, or WebP files up to 5 MiB each. YouTube supplies the thumbnail when you leave it blank.

For uploads, set `SUPABASE_URL` to the project HTTPS URL and `SUPABASE_SECRET_KEY` to a server-side `sb_secret_` key from the Supabase dashboard in `apps/web/.env.local`. Set `SUPABASE_STORAGE_BUCKET` if the bucket name differs from `post-media`, then run `npm run storage:setup`. The command creates a public bucket with a 40 MiB limit and allows only MP4, WebM, JPEG, PNG, and WebP. It verifies configuration, uploads and publicly downloads a tiny test image, then deletes it. Re-running verifies an existing bucket without changing its settings; a configuration mismatch fails explicitly.

Uploads go through the app's authenticated API, which checks file contents and enforces the lower 5 MiB image limit. Keep the secret key server-side; no browser write policies are needed for this custom-session flow. Public media URLs are accessible to anyone with the link. Restart the development server after adding the env settings. Postgres stores the URLs and Supabase Storage holds the files.

Profile owners can upload, replace, or remove a JPEG, PNG, or WebP photo (up to 5 MiB) from Edit Profile. Removing a project also removes its media objects from the configured bucket. If Storage cleanup fails after a database deletion, the API reports that cleanup did not complete.

## Current features

- Publish, browse, search, and share projects. The default feed sorts by likes and recency, and the Following feed reads the follow graph.
- View and edit profiles, follow users, and create hackathon listings with a start and end time.
- Record project views, shares, and Try clicks. The leaderboard reads stored likes and reward points.
- Like projects from the feed or project page and post comments or replies in the project discussion. See [the task board](./TODOS.md) for the remaining app work.

## Repository layout

For a separate local view of stored per-post interactions, run `npm run dev:admin` and open `http://localhost:3333`. See [the admin console guide](./admin-console/README.md) for setup and metric definitions.

| Path | Purpose |
|---|---|
| `apps/web` | Next.js app, API routes, and Postgres queries |
| `admin-console` | Local read-only interaction explorer on port 3333 |
| `packages/contracts` | Shared types, OpenAPI, Drizzle schema, and migrations |
| `services/recommender` | FastAPI recommender service |
| `services/sandbox` | Planned demo runner |
| `services/scoring` | Scoring code and service |

See [PLANS.md](./PLANS.md) for the development plan and [AGENTS.md](./AGENTS.md) for the working agreement.
