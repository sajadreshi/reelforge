import React from "react";
import { AbsoluteFill, Series } from "remotion";
import { Slide } from "./Slide.js";
import type { Effect } from "../types.js";

export interface FastCutsProps extends Record<string, unknown> {
  slides: Array<{
    image: string;
    durationInFrames: number;
    text?: string;
    effect?: Effect;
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
            <Slide
              image={slide.image}
              durationInFrames={slide.durationInFrames}
              transitionFrames={transitionFrames}
              text={slide.text}
              effect={slide.effect}
            />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};
