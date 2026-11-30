import { NextResponse } from "next/server";
import type { AuthSessionResponse } from "@arrakis/contracts";
import { findCredentials, insertAccount, insertSession } from "./auth-db";
import { authError, guardOrigin, privateHeaders, readSessionToken } from "./auth";
import {
  SESSION_COOKIE, SESSION_SECONDS, hashPassword, hashSessionToken, newSessionToken,
  normalizeEmail, passwordIsValid, sessionCookieOptions, usernameIsValid, verifyPassword,
} from "./auth-crypto";

export async function signInOrRegister(request: Request, register: boolean) {
  const blocked = guardOrigin(request);
  if (blocked) return blocked;
  let input: { email?: unknown; password?: unknown; username?: unknown } | null;
  try {
    input = await request.json();
  } catch {
    return authError("invalid_json", 400);
  }
  const email = normalizeEmail(input?.email);
  const password = input?.password;
  const username = input?.username;
  if (!email || !passwordIsValid(password, register) || (register && !usernameIsValid(username))) {
    return authError("invalid_credentials_input", 400);
  }

  try {
    const token = newSessionToken();
    const hash = hashSessionToken(token);
    const oldToken = await readSessionToken();
    const previousHash = oldToken ? hashSessionToken(oldToken) : null;
    let viewer;
    if (register && usernameIsValid(username)) {
      viewer = await insertAccount(username, email, await hashPassword(password), hash, SESSION_SECONDS, previousHash);
    } else {
      const credentials = await findCredentials(email);
      if (!await verifyPassword(password, credentials?.passwordHash) || !credentials) {
        return authError("invalid_credentials", 401);
      }
      viewer = credentials.viewer;
      await insertSession(viewer.id, hash, SESSION_SECONDS, previousHash);
    }
    const response = NextResponse.json<AuthSessionResponse>(
      { viewer }, { status: register ? 201 : 200, headers: privateHeaders },
    );
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
    return response;
  } catch (error) {
    if (register && error instanceof Error && "code" in error && error.code === "23505") {
      return authError("account_unavailable", 409);
    }
    return authError("auth_unavailable", 503);
  }
}
