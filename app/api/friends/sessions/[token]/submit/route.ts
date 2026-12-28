import { NextResponse } from "next/server";
import { hmacToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getParticipantCookie } from "@/lib/friends/session";

export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const access = await getParticipantCookie(token);
    if (!access) return NextResponse.json({ error: "Participant authorization is missing." }, { status: 401 });
    const admin = getSupabaseAdmin();
    const { data: session } = await admin
      .from("friends_sessions")
      .select("*")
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
    const { count } = await admin
      .from("friends_photos")
      .select("id", { count: "exact", head: true })
      .eq("session_id", session.id)
      .eq("participant_id", participant.id);
    if ((count ?? 0) !== session.photos_per_participant) {
      return NextResponse.json({ error: `Upload exactly ${session.photos_per_participant} photographs before submitting.` }, { status: 400 });
    }
    await admin.from("friends_participants").update({
      participant_status: "SUBMITTED",
      submitted_at: new Date().toISOString(),
    }).eq("id", participant.id);
    await admin.from("friends_session_events").insert({
      session_id: session.id,
      participant_id: participant.id,
      event_type: "PARTICIPANT_SUBMITTED",
      event_metadata: {},
    });

    const { data: participants } = await admin
      .from("friends_participants")
      .select("id,participant_status")
      .eq("session_id", session.id);
    const completed = (participants ?? []).length === session.participant_limit
      && (participants ?? []).every((item) => item.participant_status === "SUBMITTED");
    if (completed) {
      await admin.from("friends_sessions").update({
        session_status: "COMPLETED",
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq("id", session.id).eq("session_status", "IN_PROGRESS");
      await admin.from("friends_session_events").insert({
        session_id: session.id,
        participant_id: participant.id,
        event_type: "SESSION_COMPLETED",
        event_metadata: {},
      });
    } else {
      await admin.from("friends_sessions").update({
        session_status: "WAITING_FOR_SUBMISSIONS",
        updated_at: new Date().toISOString(),
      }).eq("id", session.id);
    }
    return NextResponse.json({ submitted: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Submission failed." }, { status: 500 });
  }
}
