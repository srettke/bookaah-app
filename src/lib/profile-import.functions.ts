import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { ProfileReading } from "./profile-import";
import { readProfile } from "./profile-import.server";

/** Reads the signed-in person's profile link, to fill in their services. Saves nothing. */
export const importProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ link: z.string().trim().min(8).max(300) }).parse(d))
  .handler(async ({ data }): Promise<ProfileReading> => readProfile(data.link));
