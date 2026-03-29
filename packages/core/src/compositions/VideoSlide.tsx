import React from "react";
import {
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";

export interface VideoSlideProps {
  asset: string;
  durationInFrames: number;
  transitionFrames: number;
  text?: string;
  trimStart?: number;
  trimEnd?: number;
  playbackRate?: number;
  muted?: boolean;
}

export const VideoSlide: React.FC<VideoSlideProps> = ({
  asset,
  durationInFrames,
  transitionFrames,
  text,
  trimStart,
  trimEnd,
  playbackRate,
  muted = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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

  const startFrom =
    trimStart != null ? Math.round(trimStart * fps) : undefined;
  const endAt = trimEnd != null ? Math.round(trimEnd * fps) : undefined;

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
      <OffthreadVideo
        src={staticFile(asset)}
        style={{
          objectFit: "cover",
          width: "100%",
          height: "100%",
        }}
        startFrom={startFrom}
        endAt={endAt}
        playbackRate={playbackRate}
        muted={muted}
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
