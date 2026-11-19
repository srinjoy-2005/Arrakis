CREATE SCHEMA "arrakis";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."auth_credentials" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_credentials_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "auth_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."comments" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "arrakis"."comments_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"project_id" integer NOT NULL,
	"author_id" integer NOT NULL,
	"parent_id" integer,
	"body" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "comments_project_id_unique" UNIQUE("project_id","id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."follows" (
	"follower_id" integer NOT NULL,
	"followee_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "follows_follower_id_followee_id_pk" PRIMARY KEY("follower_id","followee_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."hackathons" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "arrakis"."hackathons_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"description" text,
	"theme" text,
	"organizer_id" integer NOT NULL,
	"location" text,
	"start_date" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."interaction_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"event_type" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"payload_version" integer DEFAULT 1 NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" integer NOT NULL,
	"uploaded_by" integer NOT NULL,
	"bucket" text NOT NULL,
	"object_key" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_bucket_key_unique" UNIQUE("bucket","object_key")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."project_likes" (
	"user_id" integer NOT NULL,
	"project_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "project_likes_project_id_user_id_pk" PRIMARY KEY("project_id","user_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."projects" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "arrakis"."projects_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"title" text NOT NULL,
	"tagline" text,
	"body" text,
	"repo_url" text,
	"demo_url" text,
	"tech_stack" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"user_id" integer NOT NULL,
	"hackathon_id" integer,
	"is_winner" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."reward_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" integer NOT NULL,
	"source_event_id" uuid NOT NULL,
	"reward_type" text NOT NULL,
	"points" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reward_ledger_source_award_unique" UNIQUE("user_id","source_event_id","reward_type")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "arrakis"."users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "arrakis"."users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"username" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."auth_credentials" ADD CONSTRAINT "auth_credentials_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "arrakis"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_auth_credentials_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "arrakis"."auth_credentials"("user_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."comments" ADD CONSTRAINT "comments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "arrakis"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."comments" ADD CONSTRAINT "comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "arrakis"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."comments" ADD CONSTRAINT "comments_parent_same_project_fk" FOREIGN KEY ("project_id","parent_id") REFERENCES "arrakis"."comments"("project_id","id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."follows" ADD CONSTRAINT "follows_follower_id_users_id_fk" FOREIGN KEY ("follower_id") REFERENCES "arrakis"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."follows" ADD CONSTRAINT "follows_followee_id_users_id_fk" FOREIGN KEY ("followee_id") REFERENCES "arrakis"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."hackathons" ADD CONSTRAINT "hackathons_organizer_id_users_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "arrakis"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."interaction_events" ADD CONSTRAINT "interaction_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "arrakis"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."interaction_events" ADD CONSTRAINT "interaction_events_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "arrakis"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."media_assets" ADD CONSTRAINT "media_assets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "arrakis"."projects"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."media_assets" ADD CONSTRAINT "media_assets_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "arrakis"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."project_likes" ADD CONSTRAINT "project_likes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "arrakis"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."project_likes" ADD CONSTRAINT "project_likes_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "arrakis"."projects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."projects" ADD CONSTRAINT "projects_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "arrakis"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."projects" ADD CONSTRAINT "projects_hackathon_id_hackathons_id_fk" FOREIGN KEY ("hackathon_id") REFERENCES "arrakis"."hackathons"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."reward_ledger" ADD CONSTRAINT "reward_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "arrakis"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "arrakis"."reward_ledger" ADD CONSTRAINT "reward_ledger_source_event_id_interaction_events_id_fk" FOREIGN KEY ("source_event_id") REFERENCES "arrakis"."interaction_events"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auth_sessions_user_idx" ON "arrakis"."auth_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "auth_sessions_expiry_idx" ON "arrakis"."auth_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "comments_project_parent_created_idx" ON "arrakis"."comments" USING btree ("project_id","parent_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "comments_author_idx" ON "arrakis"."comments" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "follows_followee_idx" ON "arrakis"."follows" USING btree ("followee_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hackathons_organizer_idx" ON "arrakis"."hackathons" USING btree ("organizer_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interaction_events_actor_time_idx" ON "arrakis"."interaction_events" USING btree ("actor_id","occurred_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "interaction_events_project_time_idx" ON "arrakis"."interaction_events" USING btree ("project_id","occurred_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "media_assets_project_idx" ON "arrakis"."media_assets" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "project_likes_user_idx" ON "arrakis"."project_likes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "projects_feed_idx" ON "arrakis"."projects" USING btree ("created_at","id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "projects_author_idx" ON "arrakis"."projects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "projects_hackathon_idx" ON "arrakis"."projects" USING btree ("hackathon_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reward_ledger_source_idx" ON "arrakis"."reward_ledger" USING btree ("source_event_id");
--> statement-breakpoint
-- Drizzle Kit 0.24 does not emit PostgreSQL CHECK constraints.
ALTER TABLE "arrakis"."auth_credentials" ADD CONSTRAINT "auth_credentials_normalized_email"
  CHECK ("email" <> '' AND "email" = lower(btrim("email")));
--> statement-breakpoint
ALTER TABLE "arrakis"."auth_sessions" ADD CONSTRAINT "auth_sessions_valid_expiry"
  CHECK ("expires_at" > "created_at");
--> statement-breakpoint
ALTER TABLE "arrakis"."follows" ADD CONSTRAINT "follows_no_self_follow"
  CHECK ("follower_id" <> "followee_id");
--> statement-breakpoint
ALTER TABLE "arrakis"."hackathons" ADD CONSTRAINT "hackathons_valid_dates"
  CHECK ("end_date" > "start_date");
--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD CONSTRAINT "projects_winner_has_hackathon"
  CHECK (NOT "is_winner" OR "hackathon_id" IS NOT NULL);
--> statement-breakpoint
ALTER TABLE "arrakis"."comments"
  ADD CONSTRAINT "comments_no_self_reply" CHECK ("parent_id" <> "id"),
  ADD CONSTRAINT "comments_body_or_tombstone" CHECK (
    ("deleted_at" IS NULL AND "body" IS NOT NULL AND btrim("body") <> '')
    OR ("deleted_at" IS NOT NULL AND "body" IS NULL)
  );
--> statement-breakpoint
ALTER TABLE "arrakis"."media_assets" ADD CONSTRAINT "media_assets_positive_size"
  CHECK ("size_bytes" > 0);
--> statement-breakpoint
ALTER TABLE "arrakis"."interaction_events"
  ADD CONSTRAINT "interaction_events_valid_version" CHECK ("payload_version" > 0),
  ADD CONSTRAINT "interaction_events_object_details" CHECK (jsonb_typeof("details") = 'object');
