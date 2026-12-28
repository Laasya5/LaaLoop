import { cookies } from "next/headers";
import { getSupabaseAdmin } from "../supabase/server";
import { hmacToken, sha256 } from "./security";
import { FriendsSessionState } from "../../app/friends/types";

export const PARTICIPANT_COOKIE_PREFIX = "laaloop_friend_";

export async function getParticipantCookie(sessionToken: string) {
  const cookieStore = await cookies();
  return cookieStore.get(`${PARTICIPANT_COOKIE_PREFIX}${sha256(sessionToken).slice(0, 16)}`)?.value ?? null;
}

export async function setParticipantCookie(sessionToken: string, participantAccess: string) {
  const cookieStore = await cookies();
  cookieStore.set(`${PARTICIPANT_COOKIE_PREFIX}${sha256(sessionToken).slice(0, 16)}`, participantAccess, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getAuthorizedSessionState(sessionToken: string) {
  const admin = getSupabaseAdmin();
  const { data: session, error: sessionError } = await admin
    .from("friends_sessions")
    .select("*")
    .eq("session_token_hash", hmacToken(sessionToken))
    .maybeSingle();
  if (sessionError) throw new Error(sessionError.message);
  if (!session) return null;

  const participantAccess = await getParticipantCookie(sessionToken);
  const accessHash = participantAccess ? hmacToken(participantAccess) : null;
  const { data: participants, error: participantError } = await admin
    .from("friends_participants")
    .select("id,display_name,participant_role,participant_order,participant_status,joined_at,submitted_at,access_hash")
    .eq("session_id", session.id)
    .order("participant_order");
  if (participantError) throw new Error(participantError.message);

  const currentParticipant = accessHash
    ? participants?.find((participant) => participant.access_hash === accessHash)
    : null;
  const { data: photos, error: photoError } = await admin
    .from("friends_photos")
    .select("id,participant_id,photo_index,capture_timestamp,storage_path")
    .eq("session_id", session.id)
    .order("photo_index")
    .order("participant_id");
  if (photoError) throw new Error(photoError.message);

  const photosWithUrls = (photos ?? []).map((photo) => ({
    ...photo,
    download_url: `/api/friends/sessions/${encodeURIComponent(sessionToken)}/photos/${photo.id}`,
  }));

  return {
    id: session.id,
    session_token: sessionToken,
    session_name: session.session_name,
    invitation_message: session.invitation_message ?? "",
    host_participant_id: session.host_participant_id,
    participant_limit: session.participant_limit,
    photos_per_participant: session.photos_per_participant,
    selected_layout: session.selected_layout,
    layout_configuration: session.layout_configuration,
    session_status: session.session_status,
    expires_at: session.expires_at,
    completed_at: session.completed_at,
    participants: participants?.map(({ id, display_name, participant_role, participant_order, participant_status, joined_at, submitted_at }) => ({
      id, display_name, participant_role, participant_order, participant_status, joined_at, submitted_at,
    })) ?? [],
    photos: photosWithUrls,
    current_participant_id: currentParticipant?.id ?? null,
  } satisfies FriendsSessionState;
}
