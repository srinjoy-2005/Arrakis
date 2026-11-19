import { LeaderboardView } from "@/components/leaderboard-view";
import { fetchLeaderboard } from "@/lib/data";

export const metadata = { title: "Standings · Arrakis" };
export const dynamic = "force-dynamic";

export default async function RanksPage() {
  const viewerId = process.env.NEXT_PUBLIC_DEFAULT_USER_ID;
  if (!viewerId) throw new Error("viewer_identity_unavailable");
  const initial = await fetchLeaderboard("builders", "7d", viewerId);
  return <LeaderboardView initialData={initial} />;
}
