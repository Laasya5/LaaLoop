import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { hmacToken, randomToken } from "@/lib/friends/security";
import { setParticipantCookie } from "@/lib/friends/session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sessionName = typeof body.sessionName === "string" ? body.sessionName.trim().slice(0, 80) : "";
    const hostName = typeof body.hostName === "string" ? body.hostName.trim().slice(0, 40) : "";
    const invitationMessage = typeof body.invitationMessage === "string" ? body.invitationMessage.trim().slice(0, 500) : "";
    if (!hostName) return NextResponse.json({ error: "Enter your display name." }, { status: 400 });
    const participantLimit = Math.min(8, Math.max(2, Number(body.participantLimit) || 2));
    const photosPerParticipant = Math.min(8, Math.max(1, Number(body.photosPerParticipant) || 4));
    const selectedLayout = typeof body.selectedLayout === "string" ? body.selectedLayout : "side-by-side";
    const expirationHours = Math.min(168, Math.max(1, Number(body.expirationHours) || 24));
    const expiresAt = new Date(Date.now() + expirationHours * 60 * 60 * 1000).toISOString();
    const sessionToken = randomToken(32);
    const hostAccess = randomToken(32);
    const admin = getSupabaseAdmin();

    const { data: session, error: sessionError } = await admin
      .from("friends_sessions")
      .insert({
        session_token_hash: hmacToken(sessionToken),
        session_name: sessionName,
        invitation_message: invitationMessage,
        participant_limit: participantLimit,
        photos_per_participant: photosPerParticipant,
        selected_layout: selectedLayout,
        layout_configuration: body.layoutConfiguration && typeof body.layoutConfiguration === "object"
          ? body.layoutConfiguration
          : {},
        session_status: "WAITING_FOR_PARTICIPANTS",
        expires_at: expiresAt,
      })
      .select("*")
      .single();
    if (sessionError) throw new Error(sessionError.message);

    const { data: host, error: hostError } = await admin
      .from("friends_participants")
      .insert({
        session_id: session.id,
        display_name: hostName,
        participant_role: "HOST",
        participant_order: 1,
        participant_status: "JOINED",
        access_hash: hmacToken(hostAccess),
        joined_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    if (hostError) throw new Error(hostError.message);

    await admin.from("friends_sessions").update({ host_participant_id: host.id }).eq("id", session.id);
    await admin.from("friends_session_events").insert({
      session_id: session.id,
      participant_id: host.id,
      event_type: "SESSION_CREATED",
      event_metadata: { participant_limit: participantLimit },
    });

    await setParticipantCookie(sessionToken, hostAccess);
    const response = NextResponse.json({ sessionToken, sessionId: session.id });
    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The session could not be created." },
      { status: 500 },
    );
  }
}
