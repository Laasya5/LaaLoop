import { NextResponse } from "next/server";
import { hmacToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getAuthorizedSessionState } from "@/lib/friends/session";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const admin = getSupabaseAdmin();
    const { data: session } = await admin
      .from("friends_sessions")
      .select("id,session_status,expires_at")
      .eq("session_token_hash", hmacToken(token))
      .maybeSingle();
    if (!session) return NextResponse.json({ error: "This invitation is invalid." }, { status: 404 });
    if (session.session_status === "EXPIRED" || new Date(session.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "This invitation has expired." }, { status: 410 });
    }
    if (session.session_status === "CANCELLED") {
      return NextResponse.json({ error: "This session was cancelled." }, { status: 410 });
    }
    const state = await getAuthorizedSessionState(token);
    return NextResponse.json({ session: state });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The session could not be loaded." }, { status: 500 });
  }
}
