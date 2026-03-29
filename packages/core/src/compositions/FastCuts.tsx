import React from "react";
import { AbsoluteFill, Series } from "remotion";
import { Slide } from "./Slide.js";
import { VideoSlide } from "./VideoSlide.js";
import type { Effect } from "../types.js";

export interface FastCutsProps extends Record<string, unknown> {
  slides: Array<{
    asset: string;
    type: "image" | "video";
    durationInFrames: number;
    text?: string;
    effect?: Effect;
    trimStart?: number;
    trimEnd?: number;
    playbackRate?: number;
    muted?: boolean;
  }>;
  transitionFrames: number;
}

export const FastCuts: React.FC<FastCutsProps> = ({
  slides,
  transitionFrames,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      <Series>
        {slides.map((slide, i) => (
          <Series.Sequence
            key={i}
            durationInFrames={slide.durationInFrames}
            offset={i > 0 ? -transitionFrames : 0}
          >
            {slide.type === "video" ? (
              <VideoSlide
                asset={slide.asset}
                durationInFrames={slide.durationInFrames}
                transitionFrames={transitionFrames}
                text={slide.text}
                trimStart={slide.trimStart}
                trimEnd={slide.trimEnd}
                playbackRate={slide.playbackRate}
                muted={slide.muted}
              />
            ) : (
              <Slide
                image={slide.asset}
                durationInFrames={slide.durationInFrames}
                transitionFrames={transitionFrames}
                text={slide.text}
                effect={slide.effect}
              />
            )}
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};
