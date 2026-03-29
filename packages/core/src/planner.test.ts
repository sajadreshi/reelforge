import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { RenderPlanSchema, SlideSchema, EffectSchema } from "./schema.js";
import { generatePlan, OllamaError } from "./planner.js";
import type { AssetInfo } from "./probe.js";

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
  it("accepts a valid slide with asset field", () => {
    const result = SlideSchema.safeParse({
      asset: "photo1.jpg",
      duration: 3,
      text: "Hello",
      effect: "zoom_in",
    });
    expect(result.success).toBe(true);
  });

  it("accepts a slide with deprecated image field (backward compat)", () => {
    const result = SlideSchema.safeParse({
      image: "photo1.jpg",
      duration: 3,
      text: "Hello",
      effect: "zoom_in",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.asset).toBe("photo1.jpg");
    }
  });

  it("accepts a slide without optional fields", () => {
    const result = SlideSchema.safeParse({
      image: "photo1.jpg",
      duration: 2,
    });
    expect(result.success).toBe(true);
  });

  it("accepts video-specific fields", () => {
    const result = SlideSchema.safeParse({
      asset: "clip1.mp4",
      type: "video",
      duration: 5,
      trimStart: 1.5,
      trimEnd: 6.5,
      playbackRate: 0.5,
      muted: true,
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

  it("rejects missing asset and image", () => {
    const result = SlideSchema.safeParse({ duration: 2 });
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

  it("accepts a plan with asset field", () => {
    const plan = {
      fps: 30,
      width: 1080,
      height: 1920,
      slides: [
        {
          asset: "photo1.jpg",
          type: "image",
          duration: 3,
          effect: "zoom_in",
        },
        {
          asset: "clip1.mp4",
          type: "video",
          duration: 5,
          trimStart: 0,
          trimEnd: 5,
          muted: true,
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
  const assets: AssetInfo[] = [
    { filename: "photo1.jpg", type: "image", width: 4032, height: 3024 },
    { filename: "photo2.jpg", type: "image", width: 4032, height: 3024 },
    { filename: "photo3.jpg", type: "image", width: 4032, height: 3024 },
  ];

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
        { asset: "photo1.jpg", duration: 3, text: "Wow", effect: "zoom_in" },
        { asset: "photo2.jpg", duration: 2.5, effect: "pan_left" },
        { asset: "photo3.jpg", duration: 2, effect: "fade" },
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
        { asset: "photo1.jpg", duration: 2, effect: "fade" },
        { asset: "photo2.jpg", duration: 2, effect: "fade" },
        { asset: "photo3.jpg", duration: 2, effect: "fade" },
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

  it("falls back when LLM references unknown assets", async () => {
    const badPlan = {
      slides: [
        { asset: "unknown.jpg", duration: 2, effect: "fade" },
        { asset: "photo2.jpg", duration: 2, effect: "fade" },
        { asset: "photo3.jpg", duration: 2, effect: "fade" },
      ],
    };

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ response: JSON.stringify(badPlan) }), {
        status: 200,
      }),
    );

    const plan = await generatePlan(assets, "test");
    // Should get fallback since "unknown.jpg" is not in assets
    expect(
      plan.slides.every((s) =>
        assets.some((a) => a.filename === s.asset),
      ),
    ).toBe(true);
  });

  it("handles mixed image and video assets in fallback", async () => {
    const mixedAssets: AssetInfo[] = [
      { filename: "photo1.jpg", type: "image", width: 4032, height: 3024 },
      { filename: "clip1.mp4", type: "video", width: 1920, height: 1080, duration: 8.3, hasAudio: true },
      { filename: "photo2.jpg", type: "image", width: 4032, height: 3024 },
    ];

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ response: "not valid json at all" }),
        { status: 200 },
      ),
    );

    const plan = await generatePlan(mixedAssets, "travel montage");
    expect(plan.slides).toHaveLength(3);
    expect(plan.slides[0].type).toBe("image");
    expect(plan.slides[1].type).toBe("video");
    expect(plan.slides[1].duration).toBe(5);
    expect(plan.slides[1].muted).toBe(true);
    expect(plan.slides[2].type).toBe("image");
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
