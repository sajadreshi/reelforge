import React from "react";
import { useCurrentFrame, interpolate, Img, staticFile } from "remotion";
import type { Effect } from "../types.js";

export interface SlideProps {
  image: string;
  durationInFrames: number;
  transitionFrames: number;
  text?: string;
  effect?: Effect;
}

export const Slide: React.FC<SlideProps> = ({
  image,
  durationInFrames,
  transitionFrames,
  text,
  effect = "fade",
}) => {
  const frame = useCurrentFrame();

  const opacity = interpolate(
    frame,
    [
      0,
      transitionFrames,
      durationInFrames - transitionFrames,
      durationInFrames,
    ],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let transform = "scale(1)";
  switch (effect) {
    case "zoom_in":
      transform = `scale(${interpolate(progress, [0, 1], [1, 1.2])})`;
      break;
    case "zoom_out":
      transform = `scale(${interpolate(progress, [0, 1], [1.2, 1])})`;
      break;
    case "pan_left":
      transform = `scale(1.15) translateX(${interpolate(progress, [0, 1], [5, -5])}%)`;
      break;
    case "pan_right":
      transform = `scale(1.15) translateX(${interpolate(progress, [0, 1], [-5, 5])}%)`;
      break;
    case "fade":
    default:
      break;
  }

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        position: "relative",
        backgroundColor: "black",
        opacity,
      }}
    >
      <Img
        src={staticFile(image)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform,
        }}
      />
      {text && (
        <div
          style={{
            position: "absolute",
            bottom: 80,
            left: 0,
            right: 0,
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.6)",
              color: "white",
              padding: "12px 24px",
              borderRadius: 8,
              fontSize: 36,
              fontFamily: "system-ui, sans-serif",
              fontWeight: 600,
              textAlign: "center",
            }}
          >
            {text}
          </div>
        </div>
      )}
    </div>
  );
};
