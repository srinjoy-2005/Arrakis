/** Read-only local admin console API. Counts cover the selected event window unless marked current. */
export type AdminPeriod = "24h" | "7d" | "30d" | "all";

export interface AdminPostSummary {
  id: number;
  title: string;
  author: string;
  category: string;
  created_at: string;
  events: number;
  actors: number;
  views: number;
  tries: number;
  shares: number;
  likes_added: number;
  likes_removed: number;
  comments_added: number;
  previews: number;
  /** Preview exit snapshots whose quick_feedback_tag is absent or null. */
  no_feedback: number;
  average_feed_dwell: number | null;
  average_preview_dwell: number | null;
  average_bursts: number | null;
  works_great: number;
  buggy: number;
  bounce: number;
  single: number;
  multi: number;
  healthy_checks: number;
  failed_checks: number;
  current_likes: number;
  current_comments: number;
  last_event: string | null;
}

export interface AdminOverview {
  period: AdminPeriod;
  updated_at: string;
  posts: AdminPostSummary[];
}

export interface AdminEvent {
  id: string;
  actor_id: number;
  actor: string;
  event_type: string;
  occurred_at: string;
  payload_version: number;
  details: Record<string, unknown>;
}

export interface AdminPostDetail {
  post: AdminPostSummary;
  daily: { day: string; events: number; views: number; previews: number }[];
  event_types: { type: string; count: number }[];
  events: AdminEvent[];
  next_cursor: string | null;
}
