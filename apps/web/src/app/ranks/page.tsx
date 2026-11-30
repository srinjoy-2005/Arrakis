import { getViewer } from "@/lib/auth";
import { LeaderboardView } from "@/components/leaderboard-view";
import { fetchLeaderboard } from "@/lib/data";

export const metadata = { title: "Standings · Arrakis" };
export const dynamic = "force-dynamic";

export default async function RanksPage() {
  const viewerId = (await getViewer())?.id;
  const initial = await fetchLeaderboard("builders", "7d", viewerId);
  return <LeaderboardView initialData={initial} />;
}
