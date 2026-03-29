import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";

const execFileAsync = promisify(execFile);

export interface AssetInfo {
  filename: string;
  type: "image" | "video";
  width: number;
  height: number;
  duration?: number;
  hasAudio?: boolean;
}

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm"]);
const ASSET_EXTENSIONS = new Set([...IMAGE_EXTENSIONS, ...VIDEO_EXTENSIONS]);

export { IMAGE_EXTENSIONS, VIDEO_EXTENSIONS, ASSET_EXTENSIONS };

function ffprobeBin(): string {
  return process.env.FFPROBE_PATH ?? "ffprobe";
}

export async function probeAsset(filePath: string): Promise<AssetInfo> {
  const ext = path.extname(filePath).toLowerCase();
  const filename = path.basename(filePath);
  const isVideo = VIDEO_EXTENSIONS.has(ext);

  const { stdout } = await execFileAsync(ffprobeBin(), [
    "-v", "quiet",
    "-print_format", "json",
    "-show_streams",
    "-show_format",
    filePath,
  ], { maxBuffer: 10 * 1024 * 1024 });

  const info = JSON.parse(stdout) as {
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
    }>;
    format?: {
      duration?: string;
    };
  };

  const streams = info.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");

  const width = videoStream?.width ?? 0;
  const height = videoStream?.height ?? 0;

  if (isVideo) {
    const duration = info.format?.duration
      ? parseFloat(info.format.duration)
      : undefined;

    return {
      filename,
      type: "video",
      width,
      height,
      duration,
      hasAudio: !!audioStream,
    };
  }

  return {
    filename,
    type: "image",
    width,
    height,
  };
}

export async function probeAssets(dir: string): Promise<AssetInfo[]> {
  const entries = await fs.readdir(dir);
  const assetFiles = entries
    .filter((f) => ASSET_EXTENSIONS.has(path.extname(f).toLowerCase()))
    .sort();

  const results: AssetInfo[] = [];
  for (const file of assetFiles) {
    const filePath = path.join(dir, file);
    const info = await probeAsset(filePath);
    results.push(info);
  }

  return results;
}
