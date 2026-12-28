import { NextResponse } from "next/server";
import { getParticipantCookie } from "@/lib/friends/session";
import { hmacToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string; photoId: string }> },
) {
  try {
    const { token, photoId } = await context.params;
    const admin = getSupabaseAdmin();
    const { data: session, error: sessionError } = await admin
      .from("friends_sessions")
      .select("id,session_status,expires_at,host_participant_id")
      .eq("session_token_hash", hmacToken(token))
      .maybeSingle();
    if (sessionError) throw new Error(sessionError.message);
    if (!session || session.session_status === "CANCELLED") {
      return NextResponse.json({ error: "This session is unavailable." }, { status: 404 });
    }

    const participantAccess = await getParticipantCookie(token);
    let authorizedParticipant = false;
    if (participantAccess) {
      const { data: participant, error: participantError } = await admin
        .from("friends_participants")
        .select("id")
        .eq("session_id", session.id)
        .eq("access_hash", hmacToken(participantAccess))
        .maybeSingle();
      if (participantError) throw new Error(participantError.message);
      if (!participant) return NextResponse.json({ error: "Participant authorization is invalid." }, { status: 403 });
      authorizedParticipant = true;
    } else if (
      session.session_status === "EXPIRED"
      || new Date(session.expires_at).getTime() <= Date.now()
    ) {
      return NextResponse.json({ error: "This invitation has expired." }, { status: 410 });
    }

    const { data: photo, error: photoError } = await admin
      .from("friends_photos")
      .select("participant_id,storage_path")
      .eq("id", photoId)
      .eq("session_id", session.id)
      .maybeSingle();
    if (photoError) throw new Error(photoError.message);
    if (!photo) return NextResponse.json({ error: "Photo not found." }, { status: 404 });

    if (!authorizedParticipant) {
      if (photo.participant_id !== session.host_participant_id) {
        return NextResponse.json({ error: "Join this session to view its photographs." }, { status: 401 });
      }

      const { data: host, error: hostError } = await admin
        .from("friends_participants")
        .select("participant_status")
        .eq("session_id", session.id)
        .eq("id", session.host_participant_id)
        .maybeSingle();
      if (hostError) throw new Error(hostError.message);
      if (host?.participant_status !== "SUBMITTED") {
        return NextResponse.json({ error: "Join this session to view its photographs." }, { status: 401 });
      }
    }

    const { data: file, error: downloadError } = await admin.storage
      .from("friends-sessions")
      .download(photo.storage_path);
    if (downloadError) throw new Error(downloadError.message);

    return new Response(file, {
      headers: {
        "Content-Type": file.type || "image/jpeg",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "The photo could not be loaded." },
      { status: 500 },
    );
  }
}
