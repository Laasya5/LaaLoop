export type FriendsLayout =
  | "side-by-side"
  | "alternating"
  | "grid"
  | "scrapbook"
  | "horizontal-strip"
  | "custom";

export type FriendsSessionStatus =
  | "CREATED"
  | "WAITING_FOR_PARTICIPANTS"
  | "IN_PROGRESS"
  | "WAITING_FOR_SUBMISSIONS"
  | "COMPLETED"
  | "EXPIRED"
  | "CANCELLED";

export interface FriendsParticipant {
  id: string;
  display_name: string;
  participant_role: "HOST" | "FRIEND";
  participant_order: number;
  participant_status: "INVITED" | "JOINED" | "TAKING_PHOTOS" | "SUBMITTED";
  joined_at: string | null;
  submitted_at: string | null;
}

export interface FriendsPhoto {
  id: string;
  participant_id: string;
  photo_index: number;
  capture_timestamp: string;
  storage_path: string;
  download_url?: string;
}

export interface FriendsSessionState {
  id: string;
  session_token: string;
  session_name: string;
  invitation_message: string;
  host_participant_id: string;
  participant_limit: number;
  photos_per_participant: number;
  selected_layout: FriendsLayout;
  layout_configuration: Record<string, unknown>;
  session_status: FriendsSessionStatus;
  expires_at: string;
  completed_at: string | null;
  participants: FriendsParticipant[];
  photos: FriendsPhoto[];
  current_participant_id: string | null;
}
