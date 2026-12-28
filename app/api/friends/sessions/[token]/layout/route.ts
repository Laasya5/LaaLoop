import { NextResponse } from "next/server";
import { hmacToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getParticipantCookie } from "@/lib/friends/session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const access = await getParticipantCookie(token);
    if (!access) return NextResponse.json({ error: "Participant authorization is missing." }, { status: 401 });
    const body = await request.json();
    const admin = getSupabaseAdmin();
    const { data: session } = await admin
      .from("friends_sessions")
      .select("id")
      .eq("session_token_hash", hmacToken(token))
      .maybeSingle();
    if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
    const { data: participant } = await admin
      .from("friends_participants")
      .select("id")
      .eq("session_id", session.id)
      .eq("access_hash", hmacToken(access))
      .maybeSingle();
    if (!participant) return NextResponse.json({ error: "Participant authorization is invalid." }, { status: 403 });
    const allowedLayouts = ["side-by-side", "alternating", "grid", "scrapbook", "horizontal-strip", "custom"];
    if (typeof body.layout !== "string" || !allowedLayouts.includes(body.layout)) {
      return NextResponse.json({ error: "Invalid layout." }, { status: 400 });
    }
    const configuration = body.configuration && typeof body.configuration === "object" ? body.configuration : {};
    await admin.from("friends_sessions").update({
      selected_layout: body.layout,
      layout_configuration: configuration,
      updated_at: new Date().toISOString(),
    }).eq("id", session.id);
    await admin.from("friends_session_events").insert({
      session_id: session.id,
      participant_id: participant.id,
      event_type: "LAYOUT_UPDATED",
      event_metadata: { layout: body.layout },
    });
    return NextResponse.json({ updated: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The layout could not be updated." }, { status: 500 });
  }
}
