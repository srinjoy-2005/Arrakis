import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { findSession } from "./auth-db";
import { SESSION_COOKIE, hashSessionToken, sessionTokenIsValid, telemetryScope } from "./auth-crypto";

export const privateHeaders = { "Cache-Control": "private, no-store" };

export async function readSessionToken() {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return sessionTokenIsValid(value) ? value : null;
}

const readSession = cache(async () => {
  const token = await readSessionToken();
  if (!token) return null;
  const viewer = await findSession(hashSessionToken(token));
  return viewer ? { viewer, scope: telemetryScope(token) } : null;
});

export async function getViewer() {
  return (await readSession())?.viewer ?? null;
}

export const getViewerSession = readSession;

export function authError(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: privateHeaders });
}

export function guardOrigin(request: Request) {
  const configured = process.env.ARRAKIS_ORIGIN ?? (
    process.env.NODE_ENV === "development" ? "https://localhost:3000" : undefined
  );
  if (!configured || !URL.canParse(configured)) return authError("auth_unavailable", 503);
  const origin = new URL(configured);
  if (origin.protocol !== "https:" || origin.origin !== configured) return authError("auth_unavailable", 503);
  return request.headers.get("origin") === origin.origin ? null : authError("invalid_origin", 403);
}

export async function requireWriteSession(request: Request) {
  const blocked = guardOrigin(request);
  if (blocked) return blocked;
  try {
    return (await readSession()) ?? authError("sign_in_required", 401);
  } catch {
    return authError("auth_unavailable", 503);
  }
}
