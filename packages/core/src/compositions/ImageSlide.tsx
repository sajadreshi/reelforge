import React from "react";
import { useCurrentFrame, interpolate, Img } from "remotion";

export interface ImageSlideProps {
  src: string;
  durationInFrames: number;
  transitionDuration: number;
}

export const ImageSlide: React.FC<ImageSlideProps> = ({
  src,
  durationInFrames,
  transitionDuration,
}) => {
  const frame = useCurrentFrame();

  const opacity = interpolate(
    frame,
    [0, transitionDuration, durationInFrames - transitionDuration, durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <div style={{ flex: 1, backgroundColor: "black" }}>
      <Img
        src={src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity,
        }}
      />
    </div>
  );
};
