export type Effect = "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "fade";

export type Mood = "energetic" | "cinematic" | "minimal" | "trending" | "story" | "default";

export type ColorGrade = Mood;

export type OverlayEffect = "film_grain" | "vignette" | "light_leak" | "letterbox" | "none";

export interface Slide {
  asset: string;
  type?: "image" | "video";
  duration: number;
  trimStart?: number;
  trimEnd?: number;
  text?: string;
  effect?: Effect;
  playbackRate?: number;
  muted?: boolean;
}

export interface RenderPlan {
  fps?: number;
  width?: number;
  height?: number;
  slides: Slide[];
  colorGrade?: ColorGrade;
  overlays?: OverlayEffect[];
}

export type AspectRatio = "9:16" | "1:1" | "16:9";

export interface ProcessAssetsOptions {
  aspectRatio: AspectRatio;
  colorGrade?: ColorGrade;
  overlays?: OverlayEffect[];
  maxClipDuration?: number;
}
