import { NextResponse } from "next/server";
import { hmacToken, randomToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getParticipantCookie, setParticipantCookie } from "@/lib/friends/session";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const body = await request.json();
    const displayName = typeof body.displayName === "string" ? body.displayName.trim().slice(0, 40) : "";
    if (!displayName) return NextResponse.json({ error: "Enter your display name." }, { status: 400 });
    const admin = getSupabaseAdmin();
    const { data: session } = await admin
      .from("friends_sessions")
      .select("*")
      .eq("session_token_hash", hmacToken(token))
      .maybeSingle();
    if (!session) return NextResponse.json({ error: "This invitation is invalid." }, { status: 404 });
    if (session.session_status === "EXPIRED" || new Date(session.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "This invitation has expired." }, { status: 410 });
    }
    const existingAccess = await getParticipantCookie(token);
    if (existingAccess) {
      const { data: existing } = await admin
        .from("friends_participants")
        .select("id")
        .eq("session_id", session.id)
        .eq("access_hash", hmacToken(existingAccess))
        .maybeSingle();
      if (existing) return NextResponse.json({ participantId: existing.id, alreadyJoined: true });
    }

    const { data: participants, error: participantsError } = await admin
      .from("friends_participants")
      .select("id,participant_status")
      .eq("session_id", session.id)
      .order("participant_order");
    if (participantsError) throw new Error(participantsError.message);
    if (participants.length >= session.participant_limit) {
      return NextResponse.json({ error: "This session has reached its participant limit." }, { status: 409 });
    }

    const participantAccess = randomToken(32);
    const { data: participant, error: joinError } = await admin
      .from("friends_participants")
      .insert({
        session_id: session.id,
        display_name: displayName,
        participant_role: "FRIEND",
        participant_order: participants.length + 1,
        participant_status: "JOINED",
        access_hash: hmacToken(participantAccess),
        joined_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    if (joinError) throw new Error(joinError.message);

    await admin.from("friends_session_events").insert({
      session_id: session.id,
      participant_id: participant.id,
      event_type: "PARTICIPANT_JOINED",
      event_metadata: { display_name: displayName },
    });
    await admin.from("friends_sessions").update({
      session_status: "IN_PROGRESS",
      updated_at: new Date().toISOString(),
    }).eq("id", session.id);
    await setParticipantCookie(token, participantAccess);
    return NextResponse.json({ participantId: participant.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The invitation could not be joined." }, { status: 500 });
  }
}
