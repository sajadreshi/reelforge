"use client";

import { useEffect, useRef, useState } from "react";
import type { JobStatus } from "@/app/page";

interface Props {
  jobData: JobStatus;
  apiUrl: string;
  onReset: () => void;
}

const EFFECT_LABELS: Record<string, string> = {
  zoom_in: "Zoom In",
  zoom_out: "Zoom Out",
  pan_left: "Pan Left",
  pan_right: "Pan Right",
  fade: "Fade",
};

export function ResultView({ jobData, apiUrl, onReset }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const confettiFired = useRef(false);
  const [planOpen, setPlanOpen] = useState(false);

  const downloadUrl = `${apiUrl}/api/render/${jobData.jobId}/download`;
  const plan = jobData.plan;

  useEffect(() => {
    if (confettiFired.current) return;
    confettiFired.current = true;

    import("canvas-confetti").then((mod) => {
      const confetti = mod.default;
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b"],
      });
    });
  }, []);

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      {/* Video player */}
      <div className="rounded-xl overflow-hidden bg-black shadow-2xl">
        <video
          ref={videoRef}
          src={downloadUrl}
          controls
          autoPlay
          className="w-full aspect-[9/16] max-h-[70vh] object-contain mx-auto"
        />
      </div>

      {/* Actions */}
      <div className="mt-6 flex gap-3">
        <a
          href={downloadUrl}
          download
          className="flex-1 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors text-center flex items-center justify-center gap-2"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3"
            />
          </svg>
          Download MP4
        </a>
        <button
          onClick={onReset}
          className="px-6 py-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
        >
          Create Another
        </button>
      </div>

      {/* Collapsible plan */}
      {plan && plan.slides.length > 0 && (
        <div className="mt-8 border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-hidden">
          <button
            onClick={() => setPlanOpen(!planOpen)}
            className="w-full px-4 py-3 flex items-center justify-between text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
          >
            <span>AI Plan ({plan.slides.length} slides)</span>
            <svg
              className={`w-4 h-4 transition-transform ${planOpen ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 8.25l-7.5 7.5-7.5-7.5"
              />
            </svg>
          </button>
          {planOpen && (
            <div className="px-4 pb-4 space-y-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
              {plan.slides.map((slide, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 p-2 rounded-md bg-zinc-50 dark:bg-zinc-900/50 text-sm"
                >
                  <span className="w-6 h-6 rounded bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center text-xs font-mono text-zinc-500">
                    {i + 1}
                  </span>
                  <span className="font-mono text-zinc-600 dark:text-zinc-400">
                    {slide.duration}s
                  </span>
                  {slide.effect && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300 font-mono">
                      {EFFECT_LABELS[slide.effect] ?? slide.effect}
                    </span>
                  )}
                  {slide.text && (
                    <span className="text-zinc-500 dark:text-zinc-400 truncate">
                      &ldquo;{slide.text}&rdquo;
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
