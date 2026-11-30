import { NextResponse } from "next/server";
import type { AuthSessionResponse } from "@arrakis/contracts";
import { authError, getViewer, privateHeaders } from "@/lib/auth";

export async function GET() {
  try {
    return NextResponse.json<AuthSessionResponse>({ viewer: await getViewer() }, { headers: privateHeaders });
  } catch {
    return authError("auth_unavailable", 503);
  }
}
