import { z } from "zod";

export const EffectSchema = z.enum([
  "zoom_in",
  "zoom_out",
  "pan_left",
  "pan_right",
  "fade",
]);

export const ColorGradeSchema = z.enum([
  "energetic",
  "cinematic",
  "minimal",
  "trending",
  "story",
  "default",
]);

export const OverlayEffectSchema = z.enum([
  "film_grain",
  "vignette",
  "light_leak",
  "letterbox",
  "none",
]);

export const SlideSchema = z
  .object({
    asset: z.string().min(1).optional(),
    image: z.string().min(1).optional(),
    type: z.enum(["image", "video"]).optional(),
    duration: z.number().min(0.5).max(30),
    trimStart: z.number().min(0).optional(),
    trimEnd: z.number().min(0).optional(),
    effect: EffectSchema.optional(),
    text: z.string().optional(),
    playbackRate: z.number().min(0.25).max(4).optional(),
    muted: z.boolean().optional(),
  })
  .transform((val) => ({
    ...val,
    asset: val.asset ?? val.image ?? "",
    image: undefined,
  }))
  .refine((val) => val.asset.length > 0, { message: "asset is required" });

export const RenderPlanSchema = z.object({
  fps: z.number().int().min(1).max(120).optional(),
  width: z.number().int().min(1).optional(),
  height: z.number().int().min(1).optional(),
  slides: z.array(SlideSchema).min(1),
  colorGrade: ColorGradeSchema.optional(),
  overlays: z.array(OverlayEffectSchema).optional(),
});
