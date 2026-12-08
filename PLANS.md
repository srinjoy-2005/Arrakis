# Arrakis development plan

## Projects and the feed

Use the `arrakis` schema in Supabase Postgres. A project and its feed post are one `projects` row. The UI can call it a post while the database uses project IDs. Validate the publish, detail, search, follow, and hackathon flows against a migrated development database.

Keep Arrakis focused on whether a project solves a real problem. The feed should make the demo and the Try action easy to find. Keep video controls, dialogs, and forms accessible on mobile and desktop.

## Identity

Custom email and password sign-in uses Postgres sessions and secure cookies over HTTPS. Participation requires sign-in. Browsing and external Try previews are public. A server-side command can attach credentials to an existing development user ID. Rate limiting, email verification, and password recovery are follow-up work.

## Interactions and media

Store current likes, follows, and threaded comments in their own tables. Use versioned interaction events for activity history. Persist state changes and their events in the same transaction.

Keep project media and profile photos in Supabase Storage and reference them by URL or bucket and object key. Public feed media is uploaded through authenticated server routes. Replacing or removing a profile photo removes its previous object; deleting a project removes its attached Storage objects after the database record is deleted.

## Recommendations and rewards

Use the separate local admin console in `admin-console/` on port 3333 to inspect stored per-post events before choosing new recommendation signals. Keep its queries read-only and distinguish observed engagement from verified trials. Remote admin access requires authentication before deployment.

Start with likes and recency in the feed. Evaluate new signals independently using actual interactions. Add finer event details such as impressions or watch progress as needed. Record reward grants in the ledger with a source event and a uniqueness rule.

## Try and reviews

Publish starts with web app links and supports desktop download links. Container demos and streamed interfaces are planned for a later release.

Keep Try clicks distinct from verified trial outcomes. Build the isolated runner and persist the outcome before allowing structured reviews or awarding trial XP. Follow the sandbox limits and URL validation requirements in [AGENTS.md](./AGENTS.md).
