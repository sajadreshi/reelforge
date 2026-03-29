import { RenderPlanSchema } from "./schema.js";
import type { RenderPlan, Effect } from "./types.js";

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

function buildPrompt(
  assets: string[],
  userPrompt: string,
  template?: string,
): string {
  if (template) {
    return template
      .replace("{{assets}}", JSON.stringify(assets))
      .replace("{{prompt}}", userPrompt);
  }

  return `You are an expert video editor creating a short-form vertical reel (9:16, 1080x1920).

The user wants: "${userPrompt}"

Available image files: ${JSON.stringify(assets)}

Return ONLY valid JSON matching this exact schema (no markdown, no explanation):
{
  "fps": 30,
  "width": 1080,
  "height": 1920,
  "slides": [
    {
      "image": "<filename from the list above>",
      "duration": <number between 1.5 and 4>,
      "text": "<optional short punchy text overlay>",
      "effect": "<one of: zoom_in, zoom_out, pan_left, pan_right, fade>"
    }
  ]
}

Rules:
- Use EVERY image file exactly once
- Each "image" value MUST be one of the filenames listed above — do NOT invent filenames
- Duration per slide: 1.5 to 4 seconds (shorter for energetic, longer for calm)
- Choose effects that match the mood: zoom_in for emphasis, pan_left/pan_right for travel/motion, fade for calm, zoom_out for reveals
- Text overlays are optional — use short punchy phrases when they add value, omit when the image speaks for itself
- First slide should hook the viewer, last slide should have a closing feel
- Total video should be 8-25 seconds

Return ONLY the JSON object:`;
}

function buildFallbackPlan(assets: string[]): RenderPlan {
  return {
    fps: 30,
    width: 1080,
    height: 1920,
    slides: assets.map((image, i) => ({
      image,
      duration: 2.5,
      effect: EFFECTS[i % EFFECTS.length],
    })),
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
  assets: string[],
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
  const validAssets = new Set(assets);
  const plan = result.data as RenderPlan;
  const invalidRefs = plan.slides.filter((s) => !validAssets.has(s.image));
  if (invalidRefs.length > 0) {
    console.warn(
      "LLM referenced unknown images, using fallback plan.",
      invalidRefs.map((s) => s.image),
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
