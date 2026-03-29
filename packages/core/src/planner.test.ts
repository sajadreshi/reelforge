import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RenderPlanSchema, SlideSchema, EffectSchema } from "./schema.js";
import { generatePlan, OllamaError } from "./planner.js";

describe("EffectSchema", () => {
  it("accepts all valid effects", () => {
    for (const e of ["zoom_in", "zoom_out", "pan_left", "pan_right", "fade"]) {
      expect(EffectSchema.safeParse(e).success).toBe(true);
    }
  });

  it("rejects invalid effects", () => {
    expect(EffectSchema.safeParse("spin").success).toBe(false);
    expect(EffectSchema.safeParse("").success).toBe(false);
    expect(EffectSchema.safeParse(123).success).toBe(false);
  });
});

describe("SlideSchema", () => {
  it("accepts a valid slide", () => {
    const result = SlideSchema.safeParse({
      image: "photo1.jpg",
      duration: 3,
      text: "Hello",
      effect: "zoom_in",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a slide without optional fields", () => {
    const result = SlideSchema.safeParse({
      image: "photo1.jpg",
      duration: 2,
    });
    expect(result.success).toBe(true);
  });

  it("rejects duration below 0.5", () => {
    const result = SlideSchema.safeParse({
      image: "photo1.jpg",
      duration: 0.1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects duration above 30", () => {
    const result = SlideSchema.safeParse({
      image: "photo1.jpg",
      duration: 60,
    });
    expect(result.success).toBe(false);
  });

  it("rejects empty image name", () => {
    const result = SlideSchema.safeParse({ image: "", duration: 2 });
    expect(result.success).toBe(false);
  });
});

describe("RenderPlanSchema", () => {
  it("accepts a complete valid plan", () => {
    const plan = {
      fps: 30,
      width: 1080,
      height: 1920,
      slides: [
        {
          image: "photo1.jpg",
          duration: 3,
          text: "Welcome",
          effect: "zoom_in",
        },
        { image: "photo2.jpg", duration: 2.5, effect: "pan_left" },
        {
          image: "photo3.jpg",
          duration: 3,
          text: "The End",
          effect: "zoom_out",
        },
      ],
    };
    const result = RenderPlanSchema.safeParse(plan);
    expect(result.success).toBe(true);
  });

  it("accepts a minimal plan with only slides", () => {
    const plan = {
      slides: [{ image: "photo1.jpg", duration: 2 }],
    };
    const result = RenderPlanSchema.safeParse(plan);
    expect(result.success).toBe(true);
  });

  it("rejects a plan with no slides", () => {
    const result = RenderPlanSchema.safeParse({ slides: [] });
    expect(result.success).toBe(false);
  });

  it("rejects a plan with missing slides key", () => {
    const result = RenderPlanSchema.safeParse({ fps: 30 });
    expect(result.success).toBe(false);
  });

  it("rejects negative fps", () => {
    const result = RenderPlanSchema.safeParse({
      fps: -1,
      slides: [{ image: "a.jpg", duration: 2 }],
    });
    expect(result.success).toBe(false);
  });

  it("strips extra properties", () => {
    const plan = {
      slides: [{ image: "a.jpg", duration: 2 }],
      mood: "energetic",
    };
    const result = RenderPlanSchema.safeParse(plan);
    expect(result.success).toBe(true);
  });
});

describe("generatePlan", () => {
  const assets = ["photo1.jpg", "photo2.jpg", "photo3.jpg"];

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses a valid LLM response", async () => {
    const mockPlan = {
      fps: 30,
      width: 1080,
      height: 1920,
      slides: [
        { image: "photo1.jpg", duration: 3, text: "Wow", effect: "zoom_in" },
        { image: "photo2.jpg", duration: 2.5, effect: "pan_left" },
        { image: "photo3.jpg", duration: 2, effect: "fade" },
      ],
    };

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ response: JSON.stringify(mockPlan) }), {
        status: 200,
      }),
    );

    const plan = await generatePlan(assets, "hype video");
    expect(plan.slides).toHaveLength(3);
    expect(plan.slides[0].effect).toBe("zoom_in");
    expect(plan.fps).toBe(30);
  });

  it("extracts JSON from markdown-wrapped response", async () => {
    const mockPlan = {
      slides: [
        { image: "photo1.jpg", duration: 2, effect: "fade" },
        { image: "photo2.jpg", duration: 2, effect: "fade" },
        { image: "photo3.jpg", duration: 2, effect: "fade" },
      ],
    };

    const wrapped = "Here is the plan:\n```json\n" + JSON.stringify(mockPlan) + "\n```";
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ response: wrapped }), { status: 200 }),
    );

    const plan = await generatePlan(assets, "calm montage");
    expect(plan.slides).toHaveLength(3);
  });

  it("falls back to default plan on invalid JSON", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ response: "Sure! Here is a great video plan..." }),
        { status: 200 },
      ),
    );

    const plan = await generatePlan(assets, "test");
    expect(plan.slides).toHaveLength(3);
    expect(plan.slides[0].duration).toBe(2.5);
  });

  it("falls back when LLM references unknown images", async () => {
    const badPlan = {
      slides: [
        { image: "unknown.jpg", duration: 2, effect: "fade" },
        { image: "photo2.jpg", duration: 2, effect: "fade" },
        { image: "photo3.jpg", duration: 2, effect: "fade" },
      ],
    };

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ response: JSON.stringify(badPlan) }), {
        status: 200,
      }),
    );

    const plan = await generatePlan(assets, "test");
    // Should get fallback since "unknown.jpg" is not in assets
    expect(plan.slides.every((s) => assets.includes(s.image))).toBe(true);
  });

  it("throws OllamaError when server is unreachable", async () => {
    vi.mocked(fetch).mockRejectedValue(
      new TypeError("fetch failed (ECONNREFUSED)"),
    );

    await expect(generatePlan(assets, "test")).rejects.toThrow(OllamaError);
    await expect(generatePlan(assets, "test")).rejects.toThrow(
      /Cannot connect to Ollama/,
    );
  });

  it("throws OllamaError when model is not found", async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      new Response('{"error":"model not found"}', { status: 404 }),
    );

    await expect(generatePlan(assets, "test")).rejects.toThrow(OllamaError);
    await expect(generatePlan(assets, "test")).rejects.toThrow(/not found/);
  });
});
