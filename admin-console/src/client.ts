import type { AdminEvent, AdminOverview, AdminPeriod, AdminPostDetail, AdminPostSummary } from "../../packages/contracts/src/admin-console";

const element = <T extends HTMLElement = HTMLElement>(id: string) => {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element: ${id}`);
  return node as T;
};
const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const number = (value: number | null, suffix = "") => value === null ? "—" : `${value.toLocaleString(undefined, { maximumFractionDigits: 1 })}${suffix}`;
const date = (value: string) => new Date(value).toLocaleString();
const metric = (label: string, value: string, help: string) => `<div class="metric"><span class="muted">${escape(label)}</span><span class="value">${escape(value)}</span><small>${escape(help)}</small></div>`;
const pair = (label: string, value: unknown) => `<dt>${escape(label)}</dt><dd>${escape(value)}</dd>`;
const labels: Record<string, string> = { view: "Feed view", try_clicked: "CLI/API Try attempt", share: "Share", post_liked: "Liked", post_unliked: "Unliked", comment_created: "Comment / reply", sandbox_telemetry: "Preview exit" };

let posts: AdminPostSummary[] = [];
let selected: number | null = null;
let detail: AdminPostDetail | null = null;
let events: AdminEvent[] = [];
let eventType = "";
let detailRequest = 0;
let overviewRequest = 0;
const period = () => element<HTMLSelectElement>("period").value as AdminPeriod;
const errorBox = element("error");

async function api<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    const body = await response.json() as { error?: string };
    if (body.error === "database_unconfigured") throw new Error("No database configured. Set DATABASE_URL in admin-console/.env.local or apps/web/.env.local, then restart the console.");
    if (response.status === 503) throw new Error("The database is unavailable. Check its connection settings and network access, then refresh data.");
    throw new Error(`Could not load data (HTTP ${response.status}). Refresh to retry.`);
  }
  return response.json() as Promise<T>;
}

function showError(error: unknown) {
  errorBox.hidden = false;
  errorBox.textContent = error instanceof Error ? error.message : "Could not load data.";
}

function renderPosts() {
  const search = element<HTMLInputElement>("search").value.toLowerCase().trim();
  const sort = element<HTMLSelectElement>("sort").value;
  const filtered = posts.filter(post => `${post.title} ${post.author} ${post.category}`.toLowerCase().includes(search));
  filtered.sort((a, b) => sort === "newest" ? Date.parse(b.created_at) - Date.parse(a.created_at)
    : sort === "views" ? b.views - a.views : sort === "previews" ? b.previews - a.previews : b.events - a.events);
  element("post-count").textContent = `${filtered.length} / ${posts.length}`;
  element("posts").innerHTML = filtered.length ? filtered.map(post => `<button class="post-button" type="button" data-post="${post.id}" aria-pressed="${selected === post.id}"><strong>${escape(post.title)}</strong><span>@${escape(post.author)} · ${escape(post.category)}</span><span class="post-activity">${number(post.views)} views · ${number(post.previews)} previews · ${number(post.events)} events</span></button>`).join("")
    : '<p class="note">No posts match. Try another search or publish a project in Arrakis.</p>';
}

function eventDescription(event: AdminEvent): string {
  const d = event.details;
  if (event.event_type === "view") return typeof d.value === "number" ? `${number(d.value)}s on feed card` : "Dwell not supplied";
  if (event.event_type === "sandbox_telemetry") {
    const dwell = typeof d.active_dwell_seconds === "number" ? `${number(d.active_dwell_seconds)}s active` : "Dwell unknown";
    const bursts = typeof d.interaction_bursts === "number" ? `${number(d.interaction_bursts)} bursts` : "Bursts unknown";
    return `${dwell} · ${bursts} · ${String(d.run_tier ?? "Unclassified")} · ${String(d.quick_feedback_tag ?? "No feedback selected (activity saved)")}`;
  }
  if (event.event_type === "comment_created") return d.parent_id ? `Reply to comment #${String(d.parent_id)}` : `Comment #${String(d.comment_id ?? "unknown")}`;
  return event.event_type === "try_clicked" ? "Run form submitted; completion unverified" : event.event_type === "share" ? "Link copied or native share resolved" : "State change recorded";
}

function renderEvents() {
  element("event-rows").innerHTML = events.map(event => `<tr><td><time datetime="${escape(event.occurred_at)}">${escape(date(event.occurred_at))}</time></td><td>@${escape(event.actor)}<small class="raw-id">User #${event.actor_id}</small></td><td><span class="event-name">${escape(labels[event.event_type] ?? event.event_type)}</span><small class="raw-id">${escape(event.event_type)}</small></td><td>${escape(eventDescription(event))}<details><summary>Inspect stored event</summary><pre>${escape(JSON.stringify(event, null, 2))}</pre></details></td></tr>`).join("") || '<tr><td colspan="4">No stored events for this selection.</td></tr>';
  element<HTMLButtonElement>("load-more").hidden = !detail?.next_cursor;
  element("event-count").textContent = `${number(events.length)} events loaded · timestamps in your local time`;
}

function renderDetail() {
  if (!detail) return;
  const p = detail.post;
  const feedback = p.works_great + p.buggy;
  const highestDay = Math.max(1, ...detail.daily.map(day => day.events));
  element("post-detail").innerHTML = `<article class="panel"><p class="eyebrow">Post #${p.id} / ${escape(p.category)}</p><h2>${escape(p.title)}</h2><p class="post-meta">Built by @${escape(p.author)} · Published ${escape(date(p.created_at))}</p><div class="metrics">
    ${metric("Feed views", number(p.views), `${number(p.average_feed_dwell, "s")} average card dwell`)}
    ${metric("Distinct people", number(p.actors), "Across stored events for this post")}
    ${metric("CLI/API Try attempts", number(p.tries), "Web preview opens are not included")}
    ${metric("Preview exits", number(p.previews), `${number(p.average_preview_dwell, "s")} average active dwell`)}
    ${metric("Shares", number(p.shares), "Copies and native shares combined")}
    ${metric("Exit feedback", number(feedback), feedback ? `${number(p.works_great / feedback * 100, "%")} Works great among responses` : "No responses in this window")}
    </div><div class="split"><section><h3>Social activity</h3><dl class="stats">${pair("Like events / unlike events", `${p.likes_added} / ${p.likes_removed}`)}${pair("Comments and replies added", p.comments_added)}${pair("Current likes · all time", p.current_likes)}${pair("Current visible comments · all time", p.current_comments)}</dl></section>
    <section><h3>Inside the preview</h3><dl class="stats">${pair("Works great / Buggy", `${p.works_great} / ${p.buggy}`)}${pair("No feedback selected · activity saved", number(p.no_feedback))}${pair("Bounce / Single / Multi", `${p.bounce} / ${p.single} / ${p.multi}`)}${pair("Average interaction bursts", number(p.average_bursts))}${pair("Reported healthy / failed checks", `${p.healthy_checks} / ${p.failed_checks}`)}</dl></section></div>
    <p class="note separated">All preview exits count above, including those without a feedback selection. The 2.5-second prompt timeout saves activity with no feedback tag; opening another preview before responding can do the same. A missing tag is not a negative rating. Filter the timeline to Preview exit to inspect these records.</p>
    <p class="note separated">${p.events ? `Last recorded interaction: ${escape(date(p.last_event!))}. ` : "No recorded interactions in this window. "}Preview activity is estimated from the surrounding browser UI. Counts are independent signals; they do not form a verified conversion funnel.</p></article>
    <section class="panel"><div class="split"><div><h3>Activity by day · UTC</h3>${detail.daily.length ? `<ul class="activity">${detail.daily.map(day => `<li><span>${escape(day.day)}</span><meter min="0" max="${highestDay}" value="${day.events}" aria-label="${escape(day.day)}: ${day.events} events">${day.events}</meter><strong>${number(day.events)}</strong></li>`).join("")}</ul>` : '<p class="note">Activity will appear when events are stored.</p>'}</div><div><h3>Signal mix</h3><dl class="stats">${detail.event_types.map(type => pair(labels[type.type] ?? type.type, number(type.count))).join("") || pair("Stored events", 0)}</dl></div></div></section>
    <section class="panel"><div class="panel-heading"><div><p class="eyebrow">Inspect the evidence</p><h3 id="timeline-title">Interaction timeline</h3></div><div class="event-toolbar"><label for="event-type">Event type<select id="event-type"><option value="">All events</option>${detail.event_types.map(type => `<option value="${escape(type.type)}" ${eventType === type.type ? "selected" : ""}>${escape(labels[type.type] ?? type.type)} (${type.count})</option>`).join("")}</select></label><button id="export" type="button">Export loaded events</button></div></div>
    <div class="table-wrap" role="region" aria-labelledby="timeline-title" tabindex="0"><table><caption>Newest first. Expand an event to inspect its original payload.</caption><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Signal</th><th scope="col">What happened</th></tr></thead><tbody id="event-rows"></tbody></table></div><div class="pagination"><button id="load-more" type="button">Load older events</button><small id="event-count" role="status" tabindex="-1"></small></div></section>`;
  renderEvents();
  element("event-type").addEventListener("change", () => {
    eventType = element<HTMLSelectElement>("event-type").value;
    void loadDetail(false, "event-type");
  });
  element("load-more").addEventListener("click", () => void loadDetail(true));
  element("export").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ post_id: selected, period: period(), event_type: eventType || null, exported_at: new Date().toISOString(), loaded_events_only: true, events }, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `arrakis-post-${selected}-loaded-events.json`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

async function loadDetail(append = false, restoreFocus?: string) {
  if (selected === null) return;
  const request = ++detailRequest;
  const previous = detail;
  element("post-detail").setAttribute("aria-busy", "true");
  if (append) element<HTMLButtonElement>("load-more").disabled = true;
  else {
    detail = null; events = [];
    element("post-detail").innerHTML = '<div class="panel empty"><p>Loading post interactions…</p></div>';
  }
  try {
    const query = new URLSearchParams({ period: period() });
    if (eventType) query.set("type", eventType);
    if (append && previous?.next_cursor) query.set("cursor", previous.next_cursor);
    const result = await api<AdminPostDetail>(`/api/posts/${selected}?${query}`);
    if (request !== detailRequest) return;
    detail = result;
    events = append ? [...events, ...result.events] : result.events;
    if (append) {
      renderEvents();
      element<HTMLButtonElement>("load-more").disabled = false;
      if (!detail.next_cursor) element("event-count").focus();
    }
    else { renderDetail(); if (restoreFocus) element(restoreFocus).focus(); }
    element("status").textContent = `Loaded ${detail.post.title} · ${number(detail.post.events)} events in the selected window · Updated ${new Date().toLocaleTimeString()}`;
    errorBox.hidden = true;
  } catch (error) {
    if (request !== detailRequest) return;
    if (append) element<HTMLButtonElement>("load-more").disabled = false;
    else element("post-detail").innerHTML = '<div class="panel empty"><h2>Interactions unavailable</h2><p>Use Refresh data to retry.</p></div>';
    showError(error);
  } finally { if (request === detailRequest) element("post-detail").removeAttribute("aria-busy"); }
}

async function refresh() {
  const request = ++overviewRequest;
  ++detailRequest;
  const refreshButton = element<HTMLButtonElement>("refresh");
  refreshButton.disabled = true;
  element("status").textContent = "Loading stored interactions…";
  element("overview").setAttribute("aria-busy", "true");
  element("post-detail").innerHTML = '<div class="panel empty"><p>Loading…</p></div>';
  errorBox.hidden = true;
  try {
    const result = await api<AdminOverview>(`/api/posts?period=${period()}`);
    if (request !== overviewRequest) return;
    posts = result.posts;
    const total = (key: "events" | "views" | "previews" | "no_feedback") => posts.reduce((sum, post) => sum + post[key], 0);
    element("overview").innerHTML = metric("Published posts", number(posts.length), `${posts.filter(p => p.events > 0).length} with activity in this window`)
      + metric("Stored events", number(total("events")), "All interaction types in this window")
      + metric("Feed views", number(total("views")), "Repeat visits count separately")
      + metric("Preview exits", number(total("previews")), `${number(total("no_feedback"))} with no feedback selected; activity saved`);
    element("status").textContent = `Updated ${date(result.updated_at)} · ${element<HTMLSelectElement>("period").selectedOptions[0]?.textContent} · Manual refresh`;
    if (!posts.some(post => post.id === selected)) selected = posts[0]?.id ?? null;
    eventType = "";
    renderPosts();
    if (selected !== null) await loadDetail();
    else element("post-detail").innerHTML = '<div class="panel empty"><h2>No projects yet</h2><p>Publish a project in Arrakis, then refresh this console.</p></div>';
  } catch (error) {
    if (request !== overviewRequest) return;
    posts = []; selected = null; detail = null; events = [];
    renderPosts(); element("overview").innerHTML = "";
    element("post-detail").innerHTML = '<div class="panel empty"><h2>Waiting for the database</h2><p>Check the connection, then use Refresh data.</p></div>';
    element("status").textContent = "Data could not be loaded."; showError(error);
  } finally {
    if (request === overviewRequest) { refreshButton.disabled = false; element("overview").removeAttribute("aria-busy"); }
  }
}

element("posts").addEventListener("click", event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-post]");
  if (!button) return;
  selected = Number(button.dataset.post); eventType = "";
  // Preserve keyboard focus when replacing the post list.
  renderPosts();
  document.querySelector<HTMLButtonElement>(`[data-post="${selected}"]`)?.focus();
  void loadDetail();
});
element("period").addEventListener("change", () => void refresh());
element("refresh").addEventListener("click", () => void refresh());
element("search").addEventListener("input", renderPosts);
element("sort").addEventListener("change", renderPosts);
void refresh();
