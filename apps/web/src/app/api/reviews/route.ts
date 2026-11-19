import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "completed_trials_unavailable" }, { status: 503 });
}
