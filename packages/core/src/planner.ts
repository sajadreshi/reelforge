import { RenderPlanSchema } from "./schema.js";
import type { RenderPlan, Effect } from "./types.js";
import type { AssetInfo } from "./probe.js";

const OLLAMA_URL =
  process.env.REELFORGE_OLLAMA_URL ?? "http://localhost:11434";
const DEFAULT_MODEL = process.env.REELFORGE_MODEL ?? "llama3.1:8b";

const EFFECTS: Effect[] = [
  "zoom_in",
  "zoom_out",
  "pan_left",
  "pan_right",
  "fade",
];

export interface GeneratePlanOptions {
  model?: string;
  template?: string;
}

function formatAssetList(assets: AssetInfo[]): string {
  return assets
    .map((a) => {
      if (a.type === "video") {
        const dur = a.duration != null ? `, ${a.duration.toFixed(1)}s` : "";
        return `"${a.filename}" (video${dur}, ${a.width}x${a.height})`;
      }
      return `"${a.filename}" (image, ${a.width}x${a.height})`;
    })
    .join(", ");
}

function buildPrompt(
  assets: AssetInfo[],
  userPrompt: string,
  template?: string,
): string {
  if (template) {
    return template
      .replace("{{assets}}", JSON.stringify(assets.map((a) => a.filename)))
      .replace("{{prompt}}", userPrompt);
  }

  const assetList = formatAssetList(assets);
  const hasVideos = assets.some((a) => a.type === "video");

  let videoRules = "";
  if (hasVideos) {
    videoRules = `
- Video clips should generally use "effect": "fade" or omit effect — they already have motion
- Use video clips as hero moments at the beginning or climax of the reel
- For video slides, set duration based on actual clip length, use "trimStart"/"trimEnd" to select the best segment
- Videos are muted by default (set "muted": false to include audio)
- Set "type": "video" for video files and "type": "image" for image files`;
  }

  return `You are an expert video editor creating a short-form vertical reel (9:16, 1080x1920).

The user wants: "${userPrompt}"

Available assets: ${assetList}

Return ONLY valid JSON matching this exact schema (no markdown, no explanation):
{
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "colorGrade": "<one of: energetic, cinematic, minimal, trending, story, default>",
  "overlays": ["<zero or more of: film_grain, vignette, light_leak, letterbox, none>"],
  "slides": [
    {
      "asset": "<filename from the list above>",
      "type": "<image or video>",
      "duration": <number between 1.5 and 4>,
      "text": "<optional short punchy text overlay>",
      "effect": "<one of: zoom_in, zoom_out, pan_left, pan_right, fade>",
      "trimStart": <optional start time in seconds for video clips>,
      "trimEnd": <optional end time in seconds for video clips>,
      "playbackRate": <optional 0.25-4, default 1>,
      "muted": <optional boolean, default true>
    }
  ]
}

Rules:
- Use EVERY asset file exactly once
- Each "asset" value MUST be one of the filenames listed above — do NOT invent filenames
- Duration per slide: 1.5 to 4 seconds (shorter for energetic, longer for calm)
- Choose effects that match the mood: zoom_in for emphasis, pan_left/pan_right for travel/motion, fade for calm, zoom_out for reveals
- Text overlays are optional — use short punchy phrases when they add value, omit when the visual speaks for itself
- First slide should hook the viewer, last slide should have a closing feel
- Total video should be 8-25 seconds
- Choose a colorGrade that matches the overall mood: "energetic" for hype/punchy, "cinematic" for film-like desaturated teal-orange, "minimal" for clean/bright, "trending" for saturated warm, "story" for nostalgic warm
- Choose overlays that complement the mood: film_grain + vignette for story/cinematic, light_leak for trending, letterbox for cinematic, none for clean looks
- If unsure about grading, use "default" for colorGrade and ["none"] for overlays${videoRules}

Return ONLY the JSON object:`;
}

function buildFallbackPlan(assets: AssetInfo[]): RenderPlan {
  return {
    fps: 30,
    width: 1080,
    height: 1920,
    colorGrade: "default",
    overlays: ["none"],
    slides: assets.map((a, i) => {
      if (a.type === "video") {
        return {
          asset: a.filename,
          type: "video" as const,
          duration: Math.min(a.duration ?? 5, 5),
          effect: "fade" as const,
          muted: true,
        };
      }
      return {
        asset: a.filename,
        type: "image" as const,
        duration: 2.5,
        effect: EFFECTS[i % EFFECTS.length],
      };
    }),
  };
}

function extractJson(text: string): string {
  // Try to find a JSON object in the response
  const braceStart = text.indexOf("{");
  const braceEnd = text.lastIndexOf("}");
  if (braceStart !== -1 && braceEnd > braceStart) {
    return text.slice(braceStart, braceEnd + 1);
  }
  return text;
}

export async function generatePlan(
  assets: AssetInfo[],
  userPrompt: string,
  options?: GeneratePlanOptions,
): Promise<RenderPlan> {
  const model = options?.model ?? DEFAULT_MODEL;
  const prompt = buildPrompt(assets, userPrompt, options?.template);

  let responseText: string;
  try {
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: { temperature: 0.7 },
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      if (res.status === 404 || body.includes("not found")) {
        throw new OllamaError(
          `Model "${model}" not found.\n` +
            `  Run: ollama pull ${model}\n` +
            `  Or set REELFORGE_MODEL to a model you have installed.`,
        );
      }
      throw new OllamaError(
        `Ollama returned HTTP ${res.status}: ${body.slice(0, 200)}`,
      );
    }

    const json = (await res.json()) as { response?: string };
    responseText = json.response ?? "";
  } catch (err) {
    if (err instanceof OllamaError) throw err;

    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("ECONNREFUSED") || msg.includes("fetch failed")) {
      throw new OllamaError(
        "Cannot connect to Ollama.\n" +
          "  1. Install: https://ollama.com/download\n" +
          "  2. Start:   ollama serve\n" +
          "  3. Pull:    ollama pull llama3.1:8b",
      );
    }
    throw new OllamaError(`Ollama request failed: ${msg}`);
  }

  // Parse and validate
  const extracted = extractJson(responseText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(extracted);
  } catch {
    console.warn("LLM returned invalid JSON, using fallback plan.");
    return buildFallbackPlan(assets);
  }

  const result = RenderPlanSchema.safeParse(parsed);
  if (!result.success) {
    console.warn(
      "LLM plan failed validation, using fallback plan.",
      result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    );
    return buildFallbackPlan(assets);
  }

  // Ensure only valid asset filenames are referenced
  const validAssets = new Set(assets.map((a) => a.filename));
  const plan = result.data as RenderPlan;
  const invalidRefs = plan.slides.filter((s) => !validAssets.has(s.asset));
  if (invalidRefs.length > 0) {
    console.warn(
      "LLM referenced unknown assets, using fallback plan.",
      invalidRefs.map((s) => s.asset),
    );
    return buildFallbackPlan(assets);
  }

  return plan;
}

export class OllamaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OllamaError";
  }
}
