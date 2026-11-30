"use client";

import type { AuthViewer } from "@arrakis/contracts";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext } from "react";
import { loginPath } from "@/lib/auth-path";

export const ViewerContext = createContext<{ viewer: AuthViewer | null; scope: string | null }>({
  viewer: null, scope: null,
});

export function useViewer() {
  return useContext(ViewerContext);
}

export function useSignIn() {
  const router = useRouter();
  const pathname = usePathname();
  return () => router.push(loginPath(window.location.pathname + window.location.search + window.location.hash || pathname));
}

export function SignInAgain() {
  return (
    <a className="font-semibold underline" href="/login" target="_blank" rel="noopener">
      Sign in again in a new tab
    </a>
  );
}

export const SESSION_EXPIRED = "Your session ended. Sign in again, then retry here.";
