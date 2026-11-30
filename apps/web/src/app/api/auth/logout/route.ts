import { NextResponse } from "next/server";
import { authError, guardOrigin, privateHeaders, readSessionToken } from "@/lib/auth";
import { SESSION_COOKIE, hashSessionToken, sessionCookieOptions } from "@/lib/auth-crypto";
import { revokeSession } from "@/lib/auth-db";

export async function POST(request: Request) {
  const blocked = guardOrigin(request);
  if (blocked) return blocked;
  try {
    const token = await readSessionToken();
    if (token) await revokeSession(hashSessionToken(token));
    const response = new NextResponse(null, { status: 204, headers: privateHeaders });
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions, maxAge: 0 });
    return response;
  } catch {
    return authError("auth_unavailable", 503);
  }
}
