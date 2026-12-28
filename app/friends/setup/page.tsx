"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FriendsLayout } from "../types";

const layouts: { id: FriendsLayout; name: string; preview: string }[] = [
  { id: "side-by-side", name: "Vertical strips", preview: "▌  ▐" },
  { id: "alternating", name: "Alternating", preview: "▦" },
  { id: "grid", name: "Two-column grid", preview: "▥" },
  { id: "scrapbook", name: "Scrapbook", preview: "⌇" },
  { id: "horizontal-strip", name: "Horizontal strips", preview: "▰▰" },
  { id: "custom", name: "Custom", preview: "✦" },
];

export default function FriendsSetupPage() {
  const router = useRouter();
  const [sessionName, setSessionName] = useState("");
  const [hostName, setHostName] = useState("");
  const [invitationMessage, setInvitationMessage] = useState("");
  const [photosPerParticipant, setPhotosPerParticipant] = useState(4);
  const [participantLimit, setParticipantLimit] = useState(2);
  const [selectedLayout, setSelectedLayout] = useState<FriendsLayout>("side-by-side");
  const [expirationHours, setExpirationHours] = useState(24);
  const [privacy, setPrivacy] = useState("invite-only");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const createSession = async () => {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/friends/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionName,
          hostName,
          invitationMessage,
          photosPerParticipant,
          participantLimit,
          selectedLayout,
          expirationHours,
          layoutConfiguration: { privacy, background: "#eee8dd", border: "#fffdf7" },
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The session could not be created.");
      router.push(`/friends/session/${data.sessionToken}/capture`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The session could not be created.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="friends-page">
      <nav className="friends-nav">
        <Link href="/" className="brand"><Image className="brand-logo" src="/laaloop-logo.png" alt="LaaLoop" width={1152} height={768} priority /></Link>
        <Link href="/" style={{ color: "var(--ink)", fontSize: 13 }}>Back home</Link>
      </nav>
      <div className="friends-shell">
        <div className="friends-heading">
          <span className="eyebrow">Remote photobooth</span>
          <h1>Create a friends session</h1>
          <p>Take your photos, invite a friend, and receive one combined downloadable memory.</p>
        </div>
        <div className="friends-grid">
          <section className="friends-card">
            <h2>Choose a layout</h2>
            <div className="friends-layout-grid">
              {layouts.map((layout) => (
                <button key={layout.id} className={`friends-layout-card ${selectedLayout === layout.id ? "active" : ""}`} onClick={() => setSelectedLayout(layout.id)}>
                  <span className="friends-layout-preview">{layout.preview}</span>
                  {layout.name}
                </button>
              ))}
            </div>
          </section>
          <aside className="friends-card">
            <label className="friends-field">Session name (optional)
              <input value={sessionName} onChange={(event) => setSessionName(event.target.value)} maxLength={80} placeholder="Best Friends Forever" />
            </label>
            <label className="friends-field">Your display name
              <input value={hostName} onChange={(event) => setHostName(event.target.value)} maxLength={40} placeholder="Lasya" />
            </label>
            <label className="friends-field">Personal invitation message (optional)
              <textarea
                value={invitationMessage}
                onChange={(event) => setInvitationMessage(event.target.value)}
                maxLength={500}
                placeholder="Write a little note for the friend you are inviting…"
              />
            </label>
            {invitationMessage.trim() && (
              <article className="friends-invitation-preview">
                <span className="friends-invitation-label">A little note from {hostName.trim() || "you"}</span>
                <p>{invitationMessage}</p>
              </article>
            )}
            <div className="control-row">
              <label className="friends-field">Photos per person
                <select value={photosPerParticipant} onChange={(event) => setPhotosPerParticipant(Number(event.target.value))}>
                  {[2, 4, 6, 8].map((count) => <option key={count} value={count}>{count}</option>)}
                </select>
              </label>
              <label className="friends-field">Participants
                <select value={participantLimit} onChange={(event) => setParticipantLimit(Number(event.target.value))}>
                  {[2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}
                </select>
              </label>
            </div>
            <label className="friends-field">Session privacy
              <select value={privacy} onChange={(event) => setPrivacy(event.target.value)}>
                <option value="invite-only">Invite only</option>
              </select>
            </label>
            <label className="friends-field">Invitation expires
              <select value={expirationHours} onChange={(event) => setExpirationHours(Number(event.target.value))}>
                <option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option>
              </select>
            </label>
            {error && <div className="friends-error" role="alert">{error}</div>}
            <button className="friends-submit" disabled={submitting || !hostName.trim()} onClick={createSession}>
              {submitting ? "Creating session…" : "Create friends session"}
            </button>
          </aside>
        </div>
      </div>
    </main>
  );
}
