export type Effect = "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "fade";

export interface Slide {
  image: string;
  duration: number;
  text?: string;
  effect?: Effect;
}

export interface RenderPlan {
  fps?: number;
  width?: number;
  height?: number;
  slides: Slide[];
}

export type AspectRatio = "9:16" | "1:1" | "16:9";

export interface ProcessAssetsOptions {
  aspectRatio: AspectRatio;
}
