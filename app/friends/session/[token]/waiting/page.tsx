"use client";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FriendsSessionState } from "../../../types";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function FriendsWaitingPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [session, setSession] = useState<FriendsSessionState | null>(null);
  const [error, setError] = useState("");
  const [invitationDraft, setInvitationDraft] = useState<string | null>(null);
  const [savingInvitation, setSavingInvitation] = useState(false);
  const [invitationStatus, setInvitationStatus] = useState("");

  useEffect(() => {
    let disposed = false;
    const load = async () => {
      try {
        const response = await fetch(`/api/friends/sessions/${params.token}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Session status could not be loaded.");
        if (!disposed) setSession(data.session);
        if (data.session.session_status === "COMPLETED") router.replace(`/friends/session/${params.token}/results`);
      } catch (caught) {
        if (!disposed) setError(caught instanceof Error ? caught.message : "Session status could not be loaded.");
      }
    };
    void load();
    const timer = window.setInterval(load, 3000);
    const client = getSupabaseBrowserClient();
    const channel = client?.channel(`friends:${params.token}`).on("broadcast", { event: "*" }, () => {
      void load();
    }).subscribe();
    return () => {
      disposed = true;
      window.clearInterval(timer);
      if (client && channel) void client.removeChannel(channel);
    };
  }, [params.token, router]);

  const persistInvitation = async () => {
    if (!session) throw new Error("Session status is still loading.");
    if (session.current_participant_id !== session.host_participant_id || !invitationDirty) {
      return invitationValue.trim();
    }
    setSavingInvitation(true);
    setInvitationStatus("");
    setError("");
    try {
      const response = await fetch(`/api/friends/sessions/${params.token}/invitation-message`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: invitationValue }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The invitation message could not be saved.");
      setInvitationDraft(data.message);
      setSession((current) => current ? { ...current, invitation_message: data.message } : current);
      return data.message as string;
    } catch (caught) {
      throw new Error(caught instanceof Error ? caught.message : "The invitation message could not be saved.");
    } finally {
      setSavingInvitation(false);
    }
  };
  const copyLink = async () => {
    try {
      const message = await persistInvitation();
      const url = `${window.location.origin}/friends/join/${params.token}`;
      await navigator.clipboard.writeText(message ? `${message}\n\n${url}` : url);
      setInvitationStatus(message ? "Invitation message and link copied." : "Invitation link copied.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The invitation could not be copied.");
    }
  };
  const share = async () => {
    try {
      const message = await persistInvitation();
      const url = `${window.location.origin}/friends/join/${params.token}`;
      if (navigator.share) {
        await navigator.share({
          title: session?.session_name || "Join my LaaLoop friends session",
          ...(message ? { text: message } : {}),
          url,
        });
        setInvitationStatus(message ? "Invitation message and link shared." : "Invitation link shared.");
      } else {
        await navigator.clipboard.writeText(message ? `${message}\n\n${url}` : url);
        setInvitationStatus(message ? "Invitation message and link copied." : "Invitation link copied.");
      }
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") return;
      setError(caught instanceof Error ? caught.message : "The invitation could not be shared.");
    }
  };

  const submitted = session?.participants.filter((participant) => participant.participant_status === "SUBMITTED").length ?? 0;
  const host = session?.participants.find((participant) => participant.id === session.host_participant_id);
  const isHost = session?.current_participant_id === session?.host_participant_id;
  const invitationValue = invitationDraft ?? session?.invitation_message ?? "";
  const invitationDirty = Boolean(session && invitationDraft !== null && invitationDraft !== session.invitation_message);
  return (
    <main className="friends-page">
      <nav className="friends-nav"><Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} /></Link></nav>
      <div className="friends-shell" style={{ maxWidth: 760 }}>
        <div className="friends-card">
          <h1 style={{ fontFamily: "Georgia, serif", fontSize: 42 }}>{session?.session_name || "Your photos are ready!"}</h1>
          <p>{session?.session_status === "COMPLETED" ? "Everyone has submitted." : "Waiting for your friends to join and submit their photos."}</p>
          {error && <div className="friends-error" role="alert">{error}</div>}
          <div className="friends-status-row">
            {session?.participants.map((participant) => (
              <div className="friends-participant" key={participant.id}>
                <strong>{participant.display_name}</strong>
                <span className="friends-status-pill">{participant.participant_status.replaceAll("_", " ")}</span>
              </div>
            ))}
          </div>
          <p style={{ marginTop: 18 }}>{submitted}/{session?.participant_limit ?? 2} participant photo sets complete</p>
          <div className="friends-share-row">
            <input readOnly value={typeof window === "undefined" ? "" : `${window.location.origin}/friends/join/${params.token}`} aria-label="Invitation link" />
            <button onClick={copyLink} disabled={!session || savingInvitation}>Copy invite</button>
            <button onClick={share} disabled={!session || savingInvitation}>Share invite</button>
          </div>
          {isHost ? (
            <>
              <label className="friends-field" style={{ marginTop: 18 }}>
                Message to include with the invite
                <textarea
                  value={invitationValue}
                  onChange={(event) => {
                    setInvitationDraft(event.target.value);
                    setInvitationStatus("");
                  }}
                  maxLength={500}
                  placeholder="Add a little handwritten-style note for your friend…"
                />
              </label>
              {invitationValue.trim() ? (
                <article className="friends-invitation-preview">
                  <span className="friends-invitation-label">A little note from {host?.display_name ?? "your friend"}</span>
                  <p>{invitationValue}</p>
                </article>
              ) : (
                <p className="friends-message-status">Leave this blank to send the standard invitation.</p>
              )}
            </>
          ) : invitationValue.trim() ? (
            <article className="friends-invitation-preview" style={{ marginTop: 18 }}>
              <span className="friends-invitation-label">A little note from {host?.display_name ?? "your friend"}</span>
              <p>{invitationValue}</p>
            </article>
          ) : null}
          {invitationStatus && <p className="friends-message-status" role="status">{invitationStatus}</p>}
        </div>
      </div>
    </main>
  );
}
