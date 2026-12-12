import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  readScreenshotAnswer,
  SCREENSHOT_PROMPT,
  SCREENSHOT_TOOL,
  type Reading,
} from "./client-import";
import { askGrok, grokConnected } from "./grok.server";

/** Pictures the phone shrank first: JPEG or PNG data, at most a few per call. */
const screenshots = z.object({
  images: z
    .array(
      z
        .string()
        .max(2_500_000)
        .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
    )
    .min(1)
    .max(4),
});

/**
 * Reads phone numbers off Messages screenshots with the AI. Saves nothing and keeps no picture:
 * the screen shows what was found and she chooses what to import.
 */
export const readScreenshots = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => screenshots.parse(d))
  .handler(async ({ data }): Promise<Reading & { ok: boolean }> => {
    if (!grokConnected()) return { ok: false, found: [], skipped: 0 };
    const result = await askGrok(
      [
        {
          role: "user",
          content: [
            { type: "text", text: SCREENSHOT_PROMPT },
            ...data.images.map((url) => ({
              type: "image_url" as const,
              image_url: { url, detail: "high" as const },
            })),
          ],
        },
      ],
      SCREENSHOT_TOOL,
    );
    if (!result.ok) return { ok: false, found: [], skipped: 0 };
    return { ok: true, ...readScreenshotAnswer(result.args) };
  });
