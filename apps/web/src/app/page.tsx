import { getViewer } from "@/lib/auth";
import { HomeFeed } from "@/components/home-feed";
import { fetchFreshBuilds, fetchHomeFeed, fetchSuggestedUsers } from "@/lib/data";

export const dynamic = "force-dynamic";

function HomeMessage({ title, detail }: { title: string; detail: string }) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-12">
      <div role="status" className="w-full rounded-2xl border border-border bg-surface p-8 text-center shadow-sm">
        <h1 className="font-display text-2xl font-bold text-ink">{title}</h1>
        <p className="mt-3 text-sm text-muted">{detail}</p>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const viewer = (await getViewer())?.id ?? "";
  const [initial, freshPosts, suggestedUsers] = await Promise.allSettled([
    fetchHomeFeed(viewer, "for_you"),
    fetchFreshBuilds(10, viewer),
    fetchSuggestedUsers(viewer, 6),
  ]);
  if (initial.status === "rejected") {
    console.error("[home] feed load failed", initial.reason);
    return <HomeMessage title="Feed unavailable" detail="Could not load projects from the database. Please try again later." />;
  }
  if (freshPosts.status === "rejected") console.error("[home] fresh builds load failed", freshPosts.reason);
  if (suggestedUsers.status === "rejected") console.error("[home] suggestions load failed", suggestedUsers.reason);

  const notice = freshPosts.status === "rejected" || suggestedUsers.status === "rejected"
    ? "Some home sections could not load from the database."
    : undefined;
  return (
    <HomeFeed
      initialItems={initial.value.items}
      freshPosts={freshPosts.status === "fulfilled" ? freshPosts.value : []}
      suggestedUsers={suggestedUsers.status === "fulfilled" ? suggestedUsers.value : []}
      notice={notice}
    />
  );
}
