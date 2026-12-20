import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  MAX_LEARNED,
  readStyleNote,
  STYLE_NOTE_EVERY,
  STYLE_NOTE_TOOL,
  styleNotePrompt,
} from "./reply-review";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/**
 * After she gives feedback: keeps only her newest {@link MAX_LEARNED} pieces, and rewrites her
 * style note with Grok when there are new corrections (at the end of a check), or every
 * {@link STYLE_NOTE_EVERY} corrections otherwise. Only her own rows and her own profile are read
 * or changed. A note Grok can't write leaves the old one as it was.
 */
export const afterFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ endOfCheck: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ note: string }> => {
    const db = await admin();
    const userId = context.userId;
    const [{ data: rows }, { data: profile }] = await Promise.all([
      db
        .from("reply_feedback")
        .select("id, client_text, ai_text, her_text, verdict, created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false }),
      db
        .from("profiles")
        .select("style_note, style_note_at, working_name")
        .eq("id", userId)
        .maybeSingle(),
    ]);
    const all = rows ?? [];
    const old = all.slice(MAX_LEARNED).map((r) => r.id);
    if (old.length) await db.from("reply_feedback").delete().eq("user_id", userId).in("id", old);
    if (!profile) return { note: "" };

    const kept = all.slice(0, MAX_LEARNED);
    const since = profile.style_note_at ?? "";
    const fresh = kept.filter((r) => r.verdict === "edited" && r.created_at > since).length;
    const due = data.endOfCheck ? fresh > 0 : fresh >= STYLE_NOTE_EVERY;
    if (!due) return { note: profile.style_note };

    const { askGrok } = await import("./grok.server");
    const result = await askGrok(
      [
        {
          role: "user",
          content: styleNotePrompt(kept, profile.style_note, profile.working_name),
        },
      ],
      STYLE_NOTE_TOOL,
    );
    const note = result.ok ? readStyleNote(result.args) : null;
    if (!note) {
      if (!result.ok) console.error("Style note not written", result.error);
      return { note: profile.style_note };
    }
    await db
      .from("profiles")
      .update({ style_note: note, style_note_at: new Date().toISOString() })
      .eq("id", userId);
    return { note };
  });
