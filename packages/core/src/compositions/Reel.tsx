import React from "react";
import { AbsoluteFill, Series } from "remotion";
import { ImageSlide } from "./ImageSlide.js";
import type { Clip } from "../types.js";

export interface ReelProps {
  clips: Clip[];
  transitionDurationInFrames: number;
}

export const Reel: React.FC<ReelProps> = ({
  clips,
  transitionDurationInFrames,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Series>
        {clips.map((clip, i) => (
          <Series.Sequence
            key={i}
            durationInFrames={clip.durationInFrames}
            offset={i > 0 ? -transitionDurationInFrames : 0}
          >
            <ImageSlide
              src={clip.imageFile}
              durationInFrames={clip.durationInFrames}
              transitionDuration={transitionDurationInFrames}
            />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};
