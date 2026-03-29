"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { UploadView } from "@/components/UploadView";
import { ProcessingView } from "@/components/ProcessingView";
import { ResultView } from "@/components/ResultView";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

export interface JobStatus {
  jobId: string;
  status: "queued" | "planning" | "rendering" | "completed" | "failed";
  progress: number;
  plan: {
    slides: {
      image: string;
      duration: number;
      text?: string;
      effect?: string;
    }[];
  } | null;
  error?: string;
}

type AppState = "idle" | "uploading" | "processing" | "completed" | "failed";

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState("auto");
  const [appState, setAppState] = useState<AppState>("idle");
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobData, setJobData] = useState<JobStatus | null>(null);
  const [error, setError] = useState<string | undefined>();

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const startPolling = useCallback(
    (id: string) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const res = await fetch(`${API_URL}/api/render/${id}`);
          if (!res.ok) throw new Error("Failed to fetch job status");
          const data: JobStatus = await res.json();
          setJobData(data);

          if (data.status === "completed") {
            stopPolling();
            setAppState("completed");
            toast.success("Your reel is ready!");
          } else if (data.status === "failed") {
            stopPolling();
            setAppState("failed");
            setError(data.error ?? "Render failed");
            toast.error(data.error ?? "Render failed");
          }
        } catch {
          // Silently retry on network errors
        }
      }, 2000);
    },
    [stopPolling],
  );

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const handleGenerate = useCallback(async () => {
    if (files.length === 0 || !prompt.trim()) return;

    setAppState("uploading");
    setError(undefined);
    setJobData(null);

    try {
      const formData = new FormData();
      files.forEach((f) => formData.append("files", f));
      formData.append("prompt", prompt.trim());
      if (style !== "auto") formData.append("template", style);

      const res = await fetch(`${API_URL}/api/render`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Upload failed (${res.status})`);
      }

      const { jobId: id } = await res.json();
      setJobId(id);
      setAppState("processing");
      startPolling(id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
      setAppState("failed");
      toast.error(msg);
    }
  }, [files, prompt, style, startPolling]);

  const handleReset = useCallback(() => {
    stopPolling();
    setFiles([]);
    setPrompt("");
    setStyle("auto");
    setAppState("idle");
    setJobId(null);
    setJobData(null);
    setError(undefined);
  }, [stopPolling]);

  const handleRetry = useCallback(() => {
    setAppState("idle");
    setError(undefined);
    setJobData(null);
    setJobId(null);
  }, []);

  if (appState === "processing" || (appState === "uploading" && jobId)) {
    return <ProcessingView files={files} jobData={jobData} />;
  }

  if (appState === "completed" && jobData) {
    return (
      <ResultView jobData={jobData} apiUrl={API_URL} onReset={handleReset} />
    );
  }

  return (
    <UploadView
      files={files}
      setFiles={setFiles}
      prompt={prompt}
      setPrompt={setPrompt}
      style={style}
      setStyle={setStyle}
      onGenerate={handleGenerate}
      isUploading={appState === "uploading"}
      error={
        appState === "failed"
          ? error ?? "Something went wrong. Try again."
          : undefined
      }
    />
  );
}
