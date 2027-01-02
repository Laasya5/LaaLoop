"use client";

import { CapturedPhoto, PhotoFilter, PhotoboothConfig } from "./types";

export interface SessionResult {
  videoBlob: Blob | null;
  videoUrl: string;
  mimeType: string;
  photos: CapturedPhoto[];
  config: PhotoboothConfig;
  duration: number;
}

const memoryStore: { result: SessionResult | null } = { result: null };

export const defaultConfig: PhotoboothConfig = {
  layout: "polaroids",
  photoCount: 4,
  interval: 4,
  countdown: 3,
  frame: "polaroid",
  cornerRadius: 10,
  photoSize: 24,
  rotation: 5,
  shadow: 35,
  animation: "pop",
  animationDuration: 600,
  behavior: "accumulate",
  displayDuration: 8,
  mirror: true,
  audio: true,
  timestamp: true,
  title: "Sunday in the booth",
  quality: "1080p",
  orientation: "landscape",
  customX: 68,
  customY: 12,
  layoutBackground: "cream",
  decoration: "none",
  photoFilter: "original",
  resultTheme: "classic-polaroid",
};

const savedPhotoFilters: Record<string, PhotoFilter> = {
  color: "original",
  "black-and-white": "classic-bw",
  warm: "vintage-film",
  original: "original",
  "classic-bw": "classic-bw",
  "vintage-film": "vintage-film",
  "warm-retro": "warm-retro",
  "soft-sepia": "soft-sepia",
  "cool-film": "cool-film",
  "dreamy-fade": "dreamy-fade",
  "high-contrast": "high-contrast",
  "faded-memories": "faded-memories",
};

export function saveConfig(config: PhotoboothConfig) {
  sessionStorage.setItem("photobooth-config", JSON.stringify(config));
}

export function loadConfig(): PhotoboothConfig {
  if (typeof window === "undefined") return defaultConfig;
  try {
    const savedConfig = JSON.parse(sessionStorage.getItem("photobooth-config") || "{}") as Partial<PhotoboothConfig> & { photoFilter?: string };
    return {
      ...defaultConfig,
      ...savedConfig,
      photoFilter: savedPhotoFilters[savedConfig.photoFilter ?? ""] ?? defaultConfig.photoFilter,
    };
  } catch {
    return defaultConfig;
  }
}

export function setSessionResult(result: SessionResult) {
  if (memoryStore.result) {
    const previous = memoryStore.result;
    if (previous.videoUrl !== result.videoUrl) {
      const previousVideoUrl = previous.videoUrl;
      window.setTimeout(() => URL.revokeObjectURL(previousVideoUrl), 1000);
    }
    const currentPhotoUrls = new Set(result.photos.map((photo) => photo.dataUrl));
    previous.photos.forEach((photo) => {
      if (!currentPhotoUrls.has(photo.dataUrl)) URL.revokeObjectURL(photo.dataUrl);
    });
  }
  memoryStore.result = result;
}

export function getSessionResult() {
  return memoryStore.result;
}

export function clearSessionResult() {
  if (memoryStore.result) releaseResultUrls(memoryStore.result);
  memoryStore.result = null;
  sessionStorage.removeItem("photobooth-config");
}

function releaseResultUrls(result: SessionResult) {
  URL.revokeObjectURL(result.videoUrl);
  result.photos.forEach((photo) => URL.revokeObjectURL(photo.dataUrl));
}
