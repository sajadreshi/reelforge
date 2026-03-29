import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface FfmpegResult {
  stdout: string;
  stderr: string;
}

export function ffmpegBin(): string {
  return process.env.FFMPEG_PATH ?? "ffmpeg";
}

export async function runFfmpeg(args: string[]): Promise<FfmpegResult> {
  try {
    const result = await execFileAsync(ffmpegBin(), args, {
      maxBuffer: 10 * 1024 * 1024,
    });
    return { stdout: result.stdout, stderr: result.stderr };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new FfmpegError(`FFmpeg failed: ${msg}`);
  }
}

export class FfmpegError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FfmpegError";
  }
}
