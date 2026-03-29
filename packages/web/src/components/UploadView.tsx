"use client";

import { useRef, useState, useEffect, useCallback } from "react";

interface Props {
  files: File[];
  setFiles: (files: File[]) => void;
  prompt: string;
  setPrompt: (p: string) => void;
  style: string;
  setStyle: (s: string) => void;
  onGenerate: () => void;
  isUploading: boolean;
  error?: string;
}

const ACCEPT =
  "image/jpeg,image/png,image/webp,video/mp4,video/quicktime";

const PLACEHOLDERS = [
  "energetic product launch",
  "calm travel montage",
  "minimal tech showcase",
  "behind-the-scenes story",
  "trending recipe reel",
];

const STYLES = [
  { value: "auto", label: "Auto" },
  { value: "energetic", label: "Energetic" },
  { value: "cinematic", label: "Cinematic" },
  { value: "minimal", label: "Minimal" },
  { value: "story", label: "Story" },
  { value: "trending", label: "Trending" },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadView({
  files,
  setFiles,
  prompt,
  setPrompt,
  style,
  setStyle,
  onGenerate,
  isUploading,
  error,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  useEffect(() => {
    const id = setInterval(
      () => setPlaceholderIdx((i) => (i + 1) % PLACEHOLDERS.length),
      3000,
    );
    return () => clearInterval(id);
  }, []);

  const addFiles = useCallback(
    (incoming: FileList | File[]) => {
      const arr = Array.from(incoming).filter(
        (f) => f.type.startsWith("image/") || f.type.startsWith("video/"),
      );
      if (arr.length > 0) setFiles([...files, ...arr]);
    },
    [files, setFiles],
  );

  const removeFile = useCallback(
    (idx: number) => setFiles(files.filter((_, i) => i !== idx)),
    [files, setFiles],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
    },
    [addFiles],
  );

  const handleReorderDrop = useCallback(
    (e: React.DragEvent, targetIdx: number) => {
      e.preventDefault();
      if (dragIdx === null || dragIdx === targetIdx) return;
      const next = [...files];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      setFiles(next);
      setDragIdx(null);
    },
    [dragIdx, files, setFiles],
  );

  return (
    <div className="max-w-2xl mx-auto px-6 py-12">
      {error && (
        <div className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-16 text-center cursor-pointer transition-colors ${
          isDragging
            ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20"
            : "border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <svg
          className="w-8 h-8 mx-auto text-zinc-400 dark:text-zinc-500 mb-3"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
          />
        </svg>
        <p className="text-zinc-600 dark:text-zinc-400 font-medium">
          Drop files here or click to browse
        </p>
        <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">
          JPG, PNG, WebP, MP4, MOV
        </p>
      </div>

      {/* Thumbnail grid */}
      {files.length > 0 && (
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {files.map((file, i) => (
            <div
              key={`${file.name}-${file.size}-${i}`}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleReorderDrop(e, i)}
              onDragEnd={() => setDragIdx(null)}
              className={`relative group aspect-square rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-800 cursor-grab active:cursor-grabbing ring-2 transition-all ${
                dragIdx === i
                  ? "ring-blue-500 opacity-50"
                  : "ring-transparent"
              }`}
            >
              {file.type.startsWith("image/") ? (
                <img
                  src={URL.createObjectURL(file)}
                  alt=""
                  className="object-cover w-full h-full"
                />
              ) : (
                <div className="flex flex-col items-center justify-center w-full h-full gap-1">
                  <svg
                    className="w-6 h-6 text-zinc-400"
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
                  <span className="text-xs text-zinc-400 truncate max-w-full px-2">
                    {file.name}
                  </span>
                </div>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeFile(i);
                }}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
              >
                &times;
              </button>
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent text-white text-[10px] px-2 py-1.5 text-right font-mono">
                {formatSize(file.size)}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Prompt */}
      <div className="mt-8">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && prompt.trim() && files.length > 0)
              onGenerate();
          }}
          placeholder={`Describe your reel... e.g. "${PLACEHOLDERS[placeholderIdx]}"`}
          className="w-full px-4 py-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-shadow"
        />
      </div>

      {/* Style + Generate */}
      <div className="mt-4 flex gap-3">
        <select
          value={style}
          onChange={(e) => setStyle(e.target.value)}
          className="px-4 py-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition-shadow"
        >
          {STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <button
          onClick={onGenerate}
          disabled={isUploading || !prompt.trim() || files.length === 0}
          className="flex-1 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-zinc-300 dark:disabled:bg-zinc-700 text-white font-medium transition-colors disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {isUploading && (
            <svg
              className="w-4 h-4 animate-spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          )}
          {isUploading ? "Uploading..." : "Generate Reel"}
        </button>
      </div>

      {files.length > 0 && (
        <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500 text-center">
          {files.length} file{files.length !== 1 ? "s" : ""} &middot; Drag
          thumbnails to reorder
        </p>
      )}
    </div>
  );
}
