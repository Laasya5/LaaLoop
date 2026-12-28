import { NextResponse } from "next/server";
import { hmacToken } from "@/lib/friends/security";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getParticipantCookie } from "@/lib/friends/session";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await context.params;
    const access = await getParticipantCookie(token);
    if (!access) return NextResponse.json({ error: "Participant authorization is missing." }, { status: 401 });
    const body = await request.json();
    const photoIndex = Number(body.photoIndex);
    const dataUrl = typeof body.dataUrl === "string" ? body.dataUrl : "";
    if (!Number.isInteger(photoIndex) || photoIndex < 1) {
      return NextResponse.json({ error: "Invalid photo index." }, { status: 400 });
    }
    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) return NextResponse.json({ error: "Only JPEG, PNG, or WebP photos are supported." }, { status: 400 });
    const buffer = Buffer.from(match[2], "base64");
    if (!buffer.length || buffer.length > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "The photo must be smaller than 10 MB." }, { status: 400 });
    }
    const mime = match[1] === "jpg" ? "image/jpeg" : `image/${match[1]}`;
    const admin = getSupabaseAdmin();
    const { data: session } = await admin
      .from("friends_sessions")
      .select("*")
      .eq("session_token_hash", hmacToken(token))
      .maybeSingle();
    if (!session) return NextResponse.json({ error: "Session not found." }, { status: 404 });
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: "The session has expired." }, { status: 410 });
    }
    const accessHash = hmacToken(access);
    const { data: participant } = await admin
      .from("friends_participants")
      .select("id")
      .eq("session_id", session.id)
      .eq("access_hash", accessHash)
      .maybeSingle();
    if (!participant) return NextResponse.json({ error: "Participant authorization is invalid." }, { status: 403 });
    if (photoIndex > session.photos_per_participant) {
      return NextResponse.json({ error: "Photo index exceeds the configured photo count." }, { status: 400 });
    }

    const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
    const storagePath = `friends-sessions/${session.id}/${participant.id}/photo-${photoIndex}.${extension}`;
    const { error: uploadError } = await admin.storage.from("friends-sessions").upload(storagePath, buffer, {
      contentType: mime,
      upsert: true,
      cacheControl: "3600",
    });
    if (uploadError) throw new Error(uploadError.message);

    const captureTimestamp = typeof body.captureTimestamp === "string" ? body.captureTimestamp : new Date().toISOString();
    const { error: metadataError } = await admin
      .from("friends_photos")
      .upsert({
        session_id: session.id,
        participant_id: participant.id,
        photo_index: photoIndex,
        storage_path: storagePath,
        capture_timestamp: captureTimestamp,
      }, { onConflict: "session_id,participant_id,photo_index" });
    if (metadataError) throw new Error(metadataError.message);

    await admin.from("friends_participants").update({
      participant_status: "TAKING_PHOTOS",
    }).eq("id", participant.id);
    await admin.from("friends_session_events").insert({
      session_id: session.id,
      participant_id: participant.id,
      event_type: "PHOTO_UPLOADED",
      event_metadata: { photo_index: photoIndex },
    });
    return NextResponse.json({ storagePath });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The photo could not be uploaded." }, { status: 500 });
  }
}
