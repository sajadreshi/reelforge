"use client";

import { useMemo } from "react";
import type { JobStatus } from "@/app/page";

interface Props {
  files: File[];
  jobData: JobStatus | null;
}

const EFFECT_LABELS: Record<string, string> = {
  zoom_in: "Zoom In",
  zoom_out: "Zoom Out",
  pan_left: "Pan Left",
  pan_right: "Pan Right",
  fade: "Fade",
};

export function ProcessingView({ files, jobData }: Props) {
  const fileMap = useMemo(
    () => new Map(files.map((f) => [f.name, f])),
    [files],
  );

  const status = jobData?.status ?? "queued";
  const progress = jobData?.progress ?? 0;
  const plan = jobData?.plan;

  const stageLabel =
    status === "queued"
      ? "Queued..."
      : status === "planning"
        ? "AI is planning your reel..."
        : progress >= 90
          ? "Encoding final video..."
          : "Rendering...";

  const barWidth =
    status === "queued"
      ? 3
      : status === "planning"
        ? 12
        : Math.max(20, progress);

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      {/* Thumbnail strip */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-10 scrollbar-thin">
        {files.map((file, i) => (
          <div
            key={`${file.name}-${i}`}
            className="w-11 h-14 flex-shrink-0 rounded-md overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700"
          >
            {file.type.startsWith("image/") ? (
              <img
                src={URL.createObjectURL(file)}
                alt=""
                className="object-cover w-full h-full"
              />
            ) : (
              <div className="flex items-center justify-center w-full h-full">
                <svg
                  className="w-4 h-4 text-zinc-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.348a1.125 1.125 0 010 1.971l-11.54 6.347a1.125 1.125 0 01-1.667-.985V5.653z"
                  />
                </svg>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Stage */}
      <div className="text-center mb-6">
        <p className="text-lg font-medium">{stageLabel}</p>
        {status === "rendering" && (
          <p className="text-sm text-zinc-500 font-mono mt-1">{progress}%</p>
        )}
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden mb-10">
        <div
          className="h-full bg-blue-500 rounded-full transition-all duration-700 ease-out"
          style={{ width: `${barWidth}%` }}
        />
      </div>

      {/* Timeline */}
      {plan && plan.slides.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
            AI Plan
          </h3>
          <div className="space-y-2">
            {plan.slides.map((slide, i) => {
              const file = fileMap.get(slide.image);
              return (
                <div
                  key={i}
                  className="flex items-center gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50"
                >
                  <div className="w-10 h-14 flex-shrink-0 rounded overflow-hidden bg-zinc-200 dark:bg-zinc-700">
                    {file && file.type.startsWith("image/") ? (
                      <img
                        src={URL.createObjectURL(file)}
                        alt=""
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <div className="flex items-center justify-center w-full h-full text-xs text-zinc-400 font-mono">
                        {i + 1}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono">
                        {slide.duration}s
                      </span>
                      {slide.effect && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 font-mono">
                          {EFFECT_LABELS[slide.effect] ?? slide.effect}
                        </span>
                      )}
                    </div>
                    {slide.text && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                        &ldquo;{slide.text}&rdquo;
                      </p>
                    )}
                    <div className="mt-1.5 h-1 bg-zinc-200 dark:bg-zinc-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-400 dark:bg-blue-500 rounded-full"
                        style={{
                          width: `${Math.min((slide.duration / 4) * 100, 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Skeleton */}
      {!plan && (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-3 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800"
            >
              <div className="w-10 h-14 rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-24 rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
                <div className="h-1 w-full rounded bg-zinc-200 dark:bg-zinc-700 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
