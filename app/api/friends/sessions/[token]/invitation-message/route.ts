import { NextResponse } from "next/server";
import { getParticipantCookie } from "@/lib/friends/session";
import { hmacToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const access = await getParticipantCookie(token);
    if (!access) return NextResponse.json({ error: "Participant authorization is missing." }, { status: 401 });

    const body = await request.json();
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length > 500) return NextResponse.json({ error: "Invitation messages can be up to 500 characters." }, { status: 400 });

    const admin = getSupabaseAdmin();
    const { data: session, error: sessionError } = await admin
      .from("friends_sessions")
      .select("id,host_participant_id,session_status,expires_at")
      .eq("session_token_hash", hmacToken(token))
      .maybeSingle();
    if (sessionError) throw new Error(sessionError.message);
    if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
    if (session.session_status === "CANCELLED" || session.session_status === "EXPIRED" || new Date(session.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "This session is no longer active." }, { status: 410 });
    }

    const { data: participant, error: participantError } = await admin
      .from("friends_participants")
      .select("id")
      .eq("id", session.host_participant_id)
      .eq("session_id", session.id)
      .eq("access_hash", hmacToken(access))
      .maybeSingle();
    if (participantError) throw new Error(participantError.message);
    if (!participant) return NextResponse.json({ error: "Only the session host can edit the invitation message." }, { status: 403 });

    const { error: updateError } = await admin
      .from("friends_sessions")
      .update({ invitation_message: message })
      .eq("id", session.id);
    if (updateError) throw new Error(updateError.message);
    return NextResponse.json({ saved: true, message });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The invitation message could not be saved." }, { status: 500 });
  }
}
