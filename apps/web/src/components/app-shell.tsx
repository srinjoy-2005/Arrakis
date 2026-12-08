"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CompassIcon,
  HomeIcon,
  LogOutIcon,
  PlusSquareIcon,
  SparklesIcon,
  TrophyIcon,
  UserIcon,
} from "./icons";
import { cn } from "@/lib/utils";
import type { AuthViewer } from "@arrakis/contracts";
import { useEffect, useState } from "react";
import { ViewerContext } from "./viewer";
import { setEventScope } from "@/lib/events";

const NAV_ITEMS = [
  { href: "/", label: "Feed", sublabel: "Curated for you", icon: HomeIcon },
  { href: "/explore", label: "Explore", sublabel: "Search by problem", icon: CompassIcon },
  { href: "/hackathons", label: "Hackathons", sublabel: "Sprints & events", icon: SparklesIcon },
  { href: "/create", label: "Publish", sublabel: "Share a build", icon: PlusSquareIcon },
  { href: "/ranks", label: "Standings", sublabel: "Builders & scouts", icon: TrophyIcon },
] as const;

export function AppShell({ children, viewer, scope }: {
  children: React.ReactNode; viewer: AuthViewer | null; scope: string | null;
}) {
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  useEffect(() => setEventScope(scope), [scope]);
  const profileHref = viewer ? `/u/${encodeURIComponent(viewer.handle)}` : "/login";
  const desktopItems = viewer
    ? [...NAV_ITEMS]
    : [...NAV_ITEMS, { href: "/login", label: "Sign in", sublabel: "Your Arrakis account", icon: UserIcon }];
  const items = [...NAV_ITEMS, viewer
    ? { href: profileHref, label: "Profile", sublabel: "Your projects", icon: UserIcon }
    : { href: "/login", label: "Sign in", sublabel: "Your Arrakis account", icon: UserIcon }];

  async function logout() {
    setSigningOut(true);
    setLogoutError(false);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("logout_failed");
      setEventScope(null);
      window.location.assign("/");
    } catch {
      setLogoutError(true);
      setSigningOut(false);
    }
  }
  const pathname = usePathname();
  const isHomeFeed = pathname === "/";

  return (
    <div
      className={cn(
        "bg-dune text-ink flex flex-col lg:flex-row",
        isHomeFeed ? "h-dvh max-h-dvh overflow-hidden" : "min-h-dvh"
      )}
    >
      {/* Desktop Left Rail (>= 1024px) */}
      <aside
        aria-label="Primary navigation"
        className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:justify-between lg:bg-surface/90 lg:px-5 lg:py-6 lg:sticky lg:top-0 lg:h-dvh z-nav"
      >
        <div className="space-y-7">
          <Link
            href="/"
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl px-2 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <img className="size-10" src="/icon.svg" alt="" width={40} height={40} />
            <div className="grid gap-0.5">
              <span className="font-display text-xl leading-tight font-bold tracking-tight text-ink">
                Arrakis
              </span>
              <p className="text-xs text-muted">Discover & try real builds</p>
            </div>
          </Link>

          <nav className="space-y-1">
            {desktopItems.map(({ href, label, sublabel, icon: Icon }) => {
              const active =
                href === "/"
                  ? pathname === "/"
                  : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                    active
                      ? "bg-ink text-dune font-semibold shadow-sm"
                      : "text-muted hover:bg-dune hover:text-ink font-medium"
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={cn(
                        "size-5 shrink-0 transition-colors",
                        active ? "text-accent-soft" : "text-muted group-hover:text-ink"
                      )}
                    />
                    <span className="truncate">
                      <span className="block leading-tight">{label}</span>
                      <span
                        className={cn(
                          "block text-[11px] font-normal truncate mt-0.5",
                          active ? "text-dune/70" : "text-muted/80"
                        )}
                      >
                        {sublabel}
                      </span>
                    </span>
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
        {viewer && (() => {
          const profileActive = pathname === profileHref || pathname.startsWith(`${profileHref}/`);
          return (
            <div className="border-t border-border pt-4 flex items-center justify-between gap-2">
              <Link
                href={profileHref}
                aria-current={profileActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 min-w-0 flex-1 rounded-xl px-2 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  profileActive ? "bg-ink text-dune" : "hover:bg-dune text-ink"
                )}
              >
                <img
                  src={viewer.avatarUrl}
                  alt=""
                  width={36}
                  height={36}
                  className="size-9 rounded-full border border-border bg-dune object-cover shrink-0"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight truncate">
                    {viewer.displayName}
                  </span>
                  <span
                    className={cn(
                      "block text-[11px] truncate",
                      profileActive ? "text-dune/70" : "text-muted"
                    )}
                  >
                    @{viewer.handle}
                  </span>
                </span>
              </Link>
              <button
                type="button"
                disabled={signingOut}
                onClick={logout}
                aria-label={signingOut ? "Signing out" : "Sign out"}
                title="Sign out"
                className="shrink-0 rounded-xl p-2 text-muted hover:bg-dune hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
              >
                <LogOutIcon className="size-5" />
              </button>
            </div>
          );
        })()}
      </aside>

      {/* Main Content */}
      <main
        id="main-content"
        className={cn(
          "flex-1 min-w-0",
          isHomeFeed
            ? "min-h-0 h-full lg:h-dvh overflow-hidden flex flex-col"
            : "pb-20 lg:pb-0"
        )}
      >
        {logoutError && <p role="alert" className="px-4 py-2 text-sm text-crimson">Could not sign out. Please try again.</p>}
        <ViewerContext.Provider value={{ viewer, scope }}>{children}</ViewerContext.Provider>
      </main>

      {/* Mobile Bottom Navigation (< 1024px) */}
      <nav
        aria-label="Mobile bottom navigation"
        className={cn(
          "z-nav flex items-center justify-around border-t border-border bg-surface/95 backdrop-blur-md px-2 py-1.5 pb-safe lg:hidden",
          isHomeFeed ? "shrink-0 w-full" : "fixed inset-x-0 bottom-0"
        )}
      >
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              prefetch={href === "/create" || href === "/login" ? false : undefined}
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-medium transition-colors",
                active ? "text-accent font-semibold" : "text-muted hover:text-ink"
              )}
            >
              <Icon className="size-5" />
              <span>{label}</span>
            </Link>
          );
        })}
        {viewer && <button type="button" disabled={signingOut} onClick={logout}
          className="rounded-lg px-1 py-2 text-[11px] font-semibold text-ink underline">
          {signingOut ? "Signing out…" : "Sign out"}
        </button>}
      </nav>
    </div>
  );
}
