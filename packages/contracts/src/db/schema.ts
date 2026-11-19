import { sql } from "drizzle-orm";
import type { DemoConfig, DemoMode } from "../types.ts";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const arrakis = pgSchema("arrakis");
const time = (name: string) => timestamp(name, { withTimezone: true });

export const users = arrakis.table("users", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  username: text("username").notNull().unique(),
  displayName: text("display_name"),
  avatarUrl: text("avatar_url"),
  bio: text("bio").notNull().default(""),
  githubUrl: text("github_url"),
  cofounderOpen: boolean("cofounder_open").notNull().default(false),
  role: text("role").notNull().default("member"),
  createdAt: time("created_at").notNull().defaultNow(),
});

// Custom sign-in can attach credentials to an existing application user.
export const authCredentials = arrakis.table("auth_credentials", {
  userId: integer("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  emailVerifiedAt: time("email_verified_at"),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  normalizedEmail: check("auth_credentials_normalized_email",
    sql`${table.email} <> '' AND ${table.email} = lower(btrim(${table.email}))`),
}));

export const authSessions = arrakis.table("auth_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: integer("user_id").notNull().references(() => authCredentials.userId, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: time("created_at").notNull().defaultNow(),
  expiresAt: time("expires_at").notNull(),
  revokedAt: time("revoked_at"),
}, (table) => ({
  userIndex: index("auth_sessions_user_idx").on(table.userId),
  expiryIndex: index("auth_sessions_expiry_idx").on(table.expiresAt),
  expiryAfterCreation: check("auth_sessions_valid_expiry", sql`${table.expiresAt} > ${table.createdAt}`),
}));

export const follows = arrakis.table("follows", {
  followerId: integer("follower_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  followeeId: integer("followee_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.followerId, table.followeeId] }),
  followeeIndex: index("follows_followee_idx").on(table.followeeId),
  noSelfFollows: check("follows_no_self_follow", sql`${table.followerId} <> ${table.followeeId}`),
}));

export const hackathons = arrakis.table("hackathons", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  slug: text("slug").unique(),
  tag: text("tag").unique(),
  websiteUrl: text("website_url"),
  bannerUrl: text("banner_url"),
  description: text("description"),
  theme: text("theme"),
  organizerId: integer("organizer_id").notNull().references(() => users.id),
  location: text("location"),
  startDate: time("start_date").notNull(),
  endDate: time("end_date").notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  organizerIndex: index("hackathons_organizer_idx").on(table.organizerId),
  validDates: check("hackathons_valid_dates", sql`${table.endDate} > ${table.startDate}`),
}));

export const projects = arrakis.table("projects", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  title: text("title").notNull(),
  tagline: text("tagline"),
  body: text("body"),
  category: text("category").notNull().default("Uncategorized"),
  videoUrl: text("video_url"),
  thumbUrl: text("thumb_url"),
  screenshotUrls: text("screenshot_urls").array().notNull().default(sql`ARRAY[]::text[]`),
  durationSec: integer("duration_sec").notNull().default(0),
  demoMode: text("demo_mode").$type<DemoMode>(),
  demoConfig: jsonb("demo_config").$type<Omit<DemoConfig, "mode" | "target" | "repoUrl">>(),
  repoUrl: text("repo_url"),
  demoUrl: text("demo_url"),
  techStack: text("tech_stack").array().notNull().default(sql`ARRAY[]::text[]`),
  userId: integer("user_id").notNull().references(() => users.id),
  hackathonId: integer("hackathon_id").references(() => hackathons.id),
  isWinner: boolean("is_winner").notNull().default(false),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  feedIndex: index("projects_feed_idx").on(table.createdAt, table.id),
  authorIndex: index("projects_author_idx").on(table.userId),
  hackathonIndex: index("projects_hackathon_idx").on(table.hackathonId),
  winnerHasHackathon: check("projects_winner_has_hackathon", sql`NOT ${table.isWinner} OR ${table.hackathonId} IS NOT NULL`),
}));

export const projectLikes = arrakis.table("project_likes", {
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.projectId, table.userId] }),
  userIndex: index("project_likes_user_idx").on(table.userId),
}));

export const comments = arrakis.table("comments", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => users.id),
  parentId: integer("parent_id"),
  body: text("body"),
  createdAt: time("created_at").notNull().defaultNow(),
  editedAt: time("edited_at"),
  deletedAt: time("deleted_at"),
}, (table) => ({
  projectComment: unique("comments_project_id_unique").on(table.projectId, table.id),
  parentInProject: foreignKey({
    name: "comments_parent_same_project_fk",
    columns: [table.projectId, table.parentId],
    foreignColumns: [table.projectId, table.id],
  }),
  parentCreatedIndex: index("comments_project_parent_created_idx").on(table.projectId, table.parentId, table.createdAt),
  authorIndex: index("comments_author_idx").on(table.authorId),
  noSelfReply: check("comments_no_self_reply", sql`${table.parentId} <> ${table.id}`),
  bodyOrTombstone: check("comments_body_or_tombstone", sql`
    (${table.deletedAt} IS NULL AND ${table.body} IS NOT NULL AND btrim(${table.body}) <> '')
    OR (${table.deletedAt} IS NOT NULL AND ${table.body} IS NULL)
  `),
}));

export const mediaAssets = arrakis.table("media_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  uploadedBy: integer("uploaded_by").notNull().references(() => users.id),
  bucket: text("bucket").notNull(),
  objectKey: text("object_key").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  object: unique("media_assets_bucket_key_unique").on(table.bucket, table.objectKey),
  projectIndex: index("media_assets_project_idx").on(table.projectId),
  positiveSize: check("media_assets_positive_size", sql`${table.sizeBytes} > 0`),
}));

export const interactionEvents = arrakis.table("interaction_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: integer("actor_id").notNull().references(() => users.id),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  occurredAt: time("occurred_at").notNull().defaultNow(),
  payloadVersion: integer("payload_version").notNull().default(1),
  details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
}, (table) => ({
  actorTimeIndex: index("interaction_events_actor_time_idx").on(table.actorId, table.occurredAt),
  projectTimeIndex: index("interaction_events_project_time_idx").on(table.projectId, table.occurredAt),
  validVersion: check("interaction_events_valid_version", sql`${table.payloadVersion} > 0`),
  objectDetails: check("interaction_events_object_details", sql`jsonb_typeof(${table.details}) = 'object'`),
}));

export const rewardLedger = arrakis.table("reward_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: integer("user_id").notNull().references(() => users.id),
  sourceEventId: uuid("source_event_id").notNull().references(() => interactionEvents.id),
  rewardType: text("reward_type").notNull(),
  points: integer("points").notNull(),
  createdAt: time("created_at").notNull().defaultNow(),
}, (table) => ({
  sourceAward: unique("reward_ledger_source_award_unique").on(table.userId, table.sourceEventId, table.rewardType),
  sourceIndex: index("reward_ledger_source_idx").on(table.sourceEventId),
}));
