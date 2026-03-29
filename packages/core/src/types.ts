export interface Clip {
  imageFile: string;
  durationInFrames: number;
  caption?: string;
}

export interface RenderPlan {
  fps: number;
  width: number;
  height: number;
  clips: Clip[];
  transitionDurationInFrames: number;
  outputFilename: string;
}
