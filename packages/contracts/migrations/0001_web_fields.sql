ALTER TABLE "arrakis"."hackathons" ADD COLUMN "slug" text;--> statement-breakpoint
ALTER TABLE "arrakis"."hackathons" ADD COLUMN "tag" text;--> statement-breakpoint
ALTER TABLE "arrakis"."hackathons" ADD COLUMN "website_url" text;--> statement-breakpoint
ALTER TABLE "arrakis"."hackathons" ADD COLUMN "banner_url" text;--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD COLUMN "category" text DEFAULT 'Uncategorized' NOT NULL;--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD COLUMN "video_url" text;--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD COLUMN "thumb_url" text;--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD COLUMN "duration_sec" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD COLUMN "demo_mode" text;--> statement-breakpoint
ALTER TABLE "arrakis"."projects" ADD COLUMN "demo_config" jsonb;--> statement-breakpoint
ALTER TABLE "arrakis"."users" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "arrakis"."users" ADD COLUMN "avatar_url" text;--> statement-breakpoint
ALTER TABLE "arrakis"."users" ADD COLUMN "bio" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "arrakis"."users" ADD COLUMN "github_url" text;--> statement-breakpoint
ALTER TABLE "arrakis"."users" ADD COLUMN "cofounder_open" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "arrakis"."hackathons" ADD CONSTRAINT "hackathons_slug_unique" UNIQUE("slug");--> statement-breakpoint
ALTER TABLE "arrakis"."hackathons" ADD CONSTRAINT "hackathons_tag_unique" UNIQUE("tag");