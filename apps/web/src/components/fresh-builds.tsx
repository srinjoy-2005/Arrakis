import Link from "next/link";
import type { Post } from "@arrakis/contracts";
import { cn } from "@/lib/utils";

/** Recent builds show an uptime ring when a measurement is available. */
export function FreshBuilds({ posts }: { posts: Post[] }) {
  if (posts.length === 0) return null;
  return (
    <section aria-label="Fresh builds" className="min-w-0">
      <ul className="flex gap-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
        {posts.map((p) => {
          const uptime = p.health.uptimePct;
          const hasUptime = typeof uptime === "number" && Number.isFinite(uptime) && uptime >= 0 && uptime <= 100;
          const label = `${p.title} by @${p.author.handle}`;
          return (
            <li key={p.id} className="shrink-0">
              <Link
                href={`/p/${p.id}`}
                className="flex w-[4.5rem] flex-col items-center gap-1"
                aria-label={hasUptime ? `${label}, ${uptime}% uptime` : label}
              >
                <span
                  className={cn(
                    "grid size-14 place-items-center rounded-full",
                    hasUptime && (uptime >= 85 ? "border-2 border-sage" : "border-2 border-line")
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.author.avatarUrl} alt={p.author.displayName} width={48} height={48} className="bg-paper-sunken size-12 rounded-full" />
                </span>
                <span className="text-ink w-full truncate text-center text-[11px] font-medium">@{p.author.handle}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
