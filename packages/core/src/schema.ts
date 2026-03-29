import { z } from "zod";

export const EffectSchema = z.enum([
  "zoom_in",
  "zoom_out",
  "pan_left",
  "pan_right",
  "fade",
]);

export const SlideSchema = z.object({
  image: z.string().min(1),
  duration: z.number().min(0.5).max(30),
  text: z.string().optional(),
  effect: EffectSchema.optional(),
});

export const RenderPlanSchema = z.object({
  fps: z.number().int().min(1).max(120).optional(),
  width: z.number().int().min(1).optional(),
  height: z.number().int().min(1).optional(),
  slides: z.array(SlideSchema).min(1),
});
