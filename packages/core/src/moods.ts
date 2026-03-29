import type { Mood, ColorGrade, OverlayEffect } from "./types.js";

export interface MoodConfig {
  colorGrade: ColorGrade;
  overlays: OverlayEffect[];
}

export const MOOD_PRESETS: Record<Mood, MoodConfig> = {
  energetic: {
    colorGrade: "energetic",
    overlays: ["none"],
  },
  cinematic: {
    colorGrade: "cinematic",
    overlays: ["letterbox", "film_grain", "vignette"],
  },
  minimal: {
    colorGrade: "minimal",
    overlays: ["none"],
  },
  trending: {
    colorGrade: "trending",
    overlays: ["light_leak"],
  },
  story: {
    colorGrade: "story",
    overlays: ["film_grain", "vignette"],
  },
  default: {
    colorGrade: "default",
    overlays: ["none"],
  },
};

export function resolveMood(mood: string): MoodConfig {
  if (mood in MOOD_PRESETS) {
    return MOOD_PRESETS[mood as Mood];
  }
  return MOOD_PRESETS.default;
}
