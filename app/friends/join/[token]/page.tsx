"use client";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FriendsSessionState } from "../../types";
import PoseReferenceGallery from "../../pose-reference-gallery";
import { broadcastFriendsEvent } from "@/lib/supabase/browser";

export default function JoinFriendsPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [session, setSession] = useState<FriendsSessionState | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [showJoinFlow, setShowJoinFlow] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(`/api/friends/sessions/${params.token}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "This invitation could not be opened.");
        setSession(data.session);
        if (data.session.current_participant_id) {
          const participant = data.session.participants.find((item: { id: string }) => item.id === data.session.current_participant_id);
          if (participant?.participant_role === "FRIEND") setDisplayName(participant.display_name);
        }
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "This invitation could not be opened.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [params.token]);

  const join = async () => {
    setJoining(true);
    setError("");
    try {
      const response = await fetch(`/api/friends/sessions/${params.token}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "You could not join this session.");
      await broadcastFriendsEvent(params.token, "participant_joined", { participantId: data.participantId });
      router.push(`/friends/session/${params.token}/capture`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "You could not join this session.");
    } finally {
      setJoining(false);
    }
  };

  if (loading) return <main className="friends-page"><div className="friends-loading">Loading invitation…</div></main>;
  if (!session) return (
    <main className="friends-page">
      <nav className="friends-nav"><Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} /></Link></nav>
      <div className="friends-shell friends-empty"><h1>Invitation unavailable</h1><p>{error}</p><Link className="friends-secondary" href="/">Return home</Link></div>
    </main>
  );

  const host = session.participants.find((participant) => participant.participant_role === "HOST");
  const hostSubmitted = host?.participant_status === "SUBMITTED";
  const hostPhotos = hostSubmitted
    ? session.photos
      .filter((photo) => photo.participant_id === host.id)
      .sort((a, b) => a.photo_index - b.photo_index)
    : [];
  const hasJoinedAsFriend = Boolean(
    session.current_participant_id
    && session.current_participant_id !== session.host_participant_id,
  );
  const showPersonalizedWelcome = Boolean(
    session.invitation_message.trim()
    && session.current_participant_id !== session.host_participant_id,
  );
  return (
    <main className="friends-page">
      <nav className="friends-nav"><Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} /></Link></nav>
      <div className="friends-shell" style={{ maxWidth: 620 }}>
        {showPersonalizedWelcome && !showJoinFlow ? (
          <section className="friends-invitation-welcome">
            <span className="eyebrow">A little surprise for you</span>
            <h1>You’re invited, {displayName || "friend"}!</h1>
            <p className="friends-invitation-sender">From {host?.display_name ?? "your friend"}</p>
            <blockquote className="friends-invitation-message">{session.invitation_message}</blockquote>
            <div className="friends-invitation-details">
              <strong>{session.session_name || "Friends photobooth"}</strong>
              <span>{session.photos_per_participant} photos · {session.selected_layout.replace("-", " ")} layout</span>
            </div>
            <PoseReferenceGallery
              photos={hostPhotos}
              photoCount={session.photos_per_participant}
              hostName={host?.display_name ?? "your friend"}
              hostSubmitted={hostSubmitted}
              title="Your pose inspiration"
              description="Use these submitted photos as pose references, or make each shot your own."
            />
            <button
              className="friends-submit"
              onClick={() => hasJoinedAsFriend
                ? router.push(`/friends/session/${params.token}/capture`)
                : setShowJoinFlow(true)}
            >
              {hasJoinedAsFriend ? "Continue to the Photobooth" : "Join the Photobooth"}
            </button>
          </section>
        ) : (
        <div className="friends-card">
          <span className="eyebrow">You have been invited</span>
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 42 }}>{session.session_name || "Friends photobooth"}</h1>
          <p>{host?.display_name ?? "A friend"} has started a remote photo session.</p>
          <p><strong>{session.photos_per_participant} photographs</strong> · {session.participant_limit} participant limit · {session.selected_layout.replace("-", " ")} layout</p>
          <PoseReferenceGallery
            photos={hostPhotos}
            photoCount={session.photos_per_participant}
            hostName={host?.display_name ?? "your friend"}
            hostSubmitted={hostSubmitted}
            title="Your pose inspiration"
            description="These photos are here to help you match your friend’s poses. Feel free to add your own twist."
          />
          {session.current_participant_id ? (
            <button className="friends-submit" onClick={() => router.push(`/friends/session/${params.token}/capture`)}>Continue to photobooth</button>
          ) : (
            <>
              <label className="friends-field">Your display name
                <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={40} placeholder="Your name" />
              </label>
              {error && <div className="friends-error" role="alert">{error}</div>}
              <button className="friends-submit" disabled={joining || !displayName.trim()} onClick={join}>{joining ? "Joining…" : "Join photobooth"}</button>
            </>
          )}
        </div>
        )}
      </div>
    </main>
  );
}
