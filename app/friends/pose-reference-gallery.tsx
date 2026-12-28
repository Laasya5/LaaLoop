"use client";

import Image from "next/image";
import { useState } from "react";
import type { FriendsPhoto } from "./types";

interface PoseReferenceGalleryProps {
  photos: FriendsPhoto[];
  photoCount: number;
  hostName: string;
  hostSubmitted: boolean;
  title: string;
  description: string;
  activePhotoIndex?: number;
}

interface PoseSlot {
  photoIndex: number;
  photo?: FriendsPhoto;
}

function PosePhoto({ photo, photoIndex, hostName }: {
  photo?: FriendsPhoto;
  photoIndex: number;
  hostName: string;
}) {
  const [imageState, setImageState] = useState<"loading" | "loaded" | "error">("loading");

  if (!photo?.download_url) {
    return (
      <div className="friends-pose-media">
        <span className="friends-pose-placeholder" role="status">
          Pose {photoIndex} is not available yet.
        </span>
      </div>
    );
  }

  return (
    <div className="friends-pose-media">
      {imageState === "loading" && (
        <span className="friends-pose-placeholder" role="status">Loading pose {photoIndex}…</span>
      )}
      {imageState === "error" ? (
        <span className="friends-pose-placeholder" role="status">
          Pose {photoIndex} could not be loaded.
        </span>
      ) : (
        <Image
          src={photo.download_url}
          alt={`${hostName}'s pose reference ${photoIndex}`}
          width={640}
          height={480}
          unoptimized
          onLoad={() => setImageState("loaded")}
          onError={() => setImageState("error")}
          style={{ opacity: imageState === "loaded" ? 1 : 0 }}
        />
      )}
    </div>
  );
}

function PoseCard({ slot, hostName, featured = false }: {
  slot: PoseSlot;
  hostName: string;
  featured?: boolean;
}) {
  return (
    <figure className={`friends-pose-card${featured ? " friends-pose-card-featured" : ""}`}>
      <PosePhoto photo={slot.photo} photoIndex={slot.photoIndex} hostName={hostName} />
      <figcaption>Pose {String(slot.photoIndex).padStart(2, "0")} · Reference</figcaption>
    </figure>
  );
}

export default function PoseReferenceGallery({
  photos,
  photoCount,
  hostName,
  hostSubmitted,
  title,
  description,
  activePhotoIndex,
}: PoseReferenceGalleryProps) {
  const slots = Array.from({ length: Math.max(0, Math.floor(photoCount)) }, (_, index) => {
    const photoIndex = index + 1;
    return {
      photoIndex,
      photo: photos.find((photo) => photo.photo_index === photoIndex),
    };
  });
  const compact = activePhotoIndex !== undefined;
  const activeSlot = slots.find((slot) => slot.photoIndex === activePhotoIndex);

  return (
    <section className={`friends-pose-gallery${compact ? " friends-pose-gallery-compact" : ""}`}>
      <h2>{title}</h2>
      <p className="friends-pose-description">{description}</p>
      {!hostSubmitted ? (
        <p className="friends-pose-empty">
          {hostName}’s pose references will appear after they submit their photos. You can still continue whenever you’re ready.
        </p>
      ) : !photos.length ? (
        <p className="friends-pose-empty">No submitted pose photos are available. You can still continue.</p>
      ) : compact ? (
        <>
          {activeSlot && (
            <PoseCard
              key={`${activeSlot.photoIndex}-${activeSlot.photo?.id ?? "missing"}`}
              slot={activeSlot}
              hostName={hostName}
              featured
            />
          )}
          <details className="friends-pose-all">
            <summary>View all {photoCount} pose references</summary>
            <div className="friends-pose-grid">
              {slots.map((slot) => (
                <PoseCard key={`${slot.photoIndex}-${slot.photo?.id ?? "missing"}`} slot={slot} hostName={hostName} />
              ))}
            </div>
          </details>
        </>
      ) : (
        <div className="friends-pose-grid">
          {slots.map((slot) => (
            <PoseCard key={`${slot.photoIndex}-${slot.photo?.id ?? "missing"}`} slot={slot} hostName={hostName} />
          ))}
        </div>
      )}
    </section>
  );
}
