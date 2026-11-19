# Arrakis

Arrakis is a project feed for discovering useful indie tools, trying demos, and sharing feedback. One project is one feed post. Both names refer to the same record in `arrakis.projects`.

## Local development

Use Node.js 22 and a Supabase Postgres database for development.

1. Install dependencies with `npm install`.
2. If `apps/web/.env.local` is missing, copy `.env.example` to that path.
3. Set `DATABASE_URL` to the PostgreSQL URI from the Supabase Connect panel. A password containing URI delimiters needs percent encoding. Keep credentials in the env file.
4. Run `npm run db:migrate` and `npm run db:seed-dev`.
5. Set `NEXT_PUBLIC_DEFAULT_USER_ID` to the numeric ID printed by the seed command, then run `npm run dev`.

The seed command creates one development user and can be rerun. The development user is shared by the app until custom sign-in is implemented. Run the app locally or behind private access while writes are open.

### Project media

Publish accepts a YouTube link or an MP4 or WebM upload up to 40 MiB. You can add a custom thumbnail and up to eight screenshots as JPEG, PNG, or WebP files up to 5 MiB each. YouTube supplies the thumbnail when you leave it blank.

For local uploads, set `SUPABASE_URL` to the project HTTPS URL and `SUPABASE_SECRET_KEY` to a server-side secret from the Supabase dashboard. Set `SUPABASE_STORAGE_BUCKET` to your public bucket name if it differs from `post-media`. Allow the listed formats and sizes on the bucket. Use `http://localhost:3000` for development until upload authorization is implemented. Postgres stores the URLs and Supabase Storage holds the files.

## Current features

- Publish, browse, search, and share projects. The default feed sorts by likes and recency, and the Following feed reads the follow graph.
- View and edit profiles, follow users, and create hackathon listings with a start and end time.
- Record project views, shares, and Try clicks. The leaderboard reads stored likes and reward points.
- The schema supports likes, threaded comments, media references, and custom auth credentials and sessions. See [the task board](./TODOS.md) for the remaining app work.

## Repository layout

| Path | Purpose |
|---|---|
| `apps/web` | Next.js app, API routes, and Postgres queries |
| `packages/contracts` | Shared types, OpenAPI, Drizzle schema, and migrations |
| `services/recommender` | FastAPI recommender service |
| `services/sandbox` | Planned demo runner |
| `services/scoring` | Scoring code and service |

See [PLANS.md](./PLANS.md) for the development plan and [AGENTS.md](./AGENTS.md) for the working agreement.
