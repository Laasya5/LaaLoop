export type LayoutType = "polaroids" | "strip" | "grid" | "scrapbook" | "contact" | "custom";
export type FrameType = "polaroid" | "vintage" | "white" | "black" | "borderless";
export type AnimationType = "pop" | "slide" | "fade" | "none";
export type OverlayBehavior = "remain" | "disappear" | "accumulate";
export type LayoutBackground = "cream" | "blush" | "sage" | "midnight" | "lavender" | "sky" | "butter" | "white";
export type PhotoDecoration = "none" | "sparkles" | "stars" | "hearts" | "confetti" | "flowers" | "washi" | "doodles";
export type PhotoFilter =
  | "original"
  | "classic-bw"
  | "vintage-film"
  | "warm-retro"
  | "soft-sepia"
  | "cool-film"
  | "dreamy-fade"
  | "high-contrast"
  | "faded-memories";
export type ResultTheme =
  | "classic-polaroid"
  | "vintage-film"
  | "minimal-editorial"
  | "scrapbook-memories"
  | "retro-photo-studio"
  | "soft-romantic"
  | "y2k-memories"
  | "darkroom";

export interface PhotoboothConfig {
  layout: LayoutType;
  photoCount: number;
  interval: number;
  countdown: number;
  frame: FrameType;
  cornerRadius: number;
  photoSize: number;
  rotation: number;
  shadow: number;
  animation: AnimationType;
  animationDuration: number;
  behavior: OverlayBehavior;
  displayDuration: number;
  mirror: boolean;
  audio: boolean;
  timestamp: boolean;
  title: string;
  quality: "720p" | "1080p";
  orientation: "portrait" | "landscape";
  customX: number;
  customY: number;
  layoutBackground: LayoutBackground;
  decoration: PhotoDecoration;
  photoFilter: PhotoFilter;
  resultTheme: ResultTheme;
}

export interface CapturedPhoto {
  id: string;
  blob: Blob;
  dataUrl: string;
  timestamp: number;
  captureTime: number;
  caption?: string;
}

