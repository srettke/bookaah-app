/**
 * Her feedback on her assistant's replies (owner's request, 20 Dec 2026): the Home card, the
 * "Not how I'd say it" sheet in a conversation, and "What <assistant> has learned" in Settings.
 * Feedback only changes her own assistant.
 */
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

import { areaCls, BottomSheet, Btn, Field, Panel } from "@/components/app/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  type Profile,
  useGiveFeedback,
  useReplyFeedback,
  useReviewItems,
  useSave,
} from "@/hooks/use-app-data";
import { dayKey } from "@/lib/format";
import { isChange, MAX_LEARNED, STYLE_NOTE_MAX, unsigned } from "@/lib/reply-review";

/** Her assistant's name, or "your assistant". */
export const assistantOf = (p: Pick<Profile, "assistant_name"> | undefined) =>
  p?.assistant_name.trim() || "your assistant";

const doneKey = (userId: string) => `bk_review_done:${userId}`;

/** Whether she's finished or put off today's check on this phone. */
export function reviewDoneToday(userId: string): boolean {
  try {
    return localStorage.getItem(doneKey(userId)) === dayKey(new Date());
  } catch {
    return false;
  }
}

export function markReviewDone(userId: string) {
  try {
    localStorage.setItem(doneKey(userId), dayKey(new Date()));
  } catch {
    // Storage can be unavailable; she may then see the card again today.
  }
}

/** The Home card: shown only when there are replies worth checking, at most once a day. */
export function ReviewCard({ profile }: { profile: Profile }) {
  const items = useReviewItems();
  const [hidden, setHidden] = useState(() => reviewDoneToday(profile.id));
  if (hidden || !items || items.length === 0) return null;
  const name = assistantOf(profile);
  const count = items.length === 1 ? "1 of" : `${items.length} of`;
  return (
    <Panel className="flex flex-col gap-3 border-(--bk-pink-soft)">
      <span className="flex flex-col gap-1">
        <span className="text-[20px] font-black text-(--bk-plum)">
          Check {count} {name}’s replies
        </span>
        <span className="text-[14px] leading-snug text-(--bk-muted)">
          About a minute. Tell {name} how you’d have said it, and she’ll text more like you.
        </span>
      </span>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Link
          to="/app/review"
          className="flex h-12 items-center justify-center rounded-2xl bg-(--bk-pink) text-[17px] font-extrabold text-(--bk-white)"
        >
          Check now
        </Link>
        <Btn
          size="md"
          variant="outline"
          className="h-12"
          onClick={() => {
            markReviewDone(profile.id);
            setHidden(true);
          }}
        >
          Not today
        </Btn>
      </div>
    </Panel>
  );
}

/** "Not how I'd say it" on one of her assistant's replies in a conversation. */
export function FeedbackSheet({
  open,
  onOpenChange,
  profile,
  messageId,
  clientText,
  body,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  profile: Profile;
  messageId: string;
  clientText: string;
  body: string;
}) {
  const aiText = unsigned(body, profile.working_name, profile.signature_on);
  const [text, setText] = useState(aiText);
  const [busy, setBusy] = useState(false);
  const { save, finish } = useGiveFeedback();
  const name = assistantOf(profile);

  async function submit() {
    if (!isChange(aiText, text)) return void toast.error("Change it to how you’d say it.");
    setBusy(true);
    const ok = await save({ messageId, clientText, aiText, herText: text, good: false });
    if (ok) {
      await finish(false);
      toast.success(`Saved. ${name} will text more like this.`);
      onOpenChange(false);
    }
    setBusy(false);
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => {
        if (o) setText(aiText);
        onOpenChange(o);
      }}
      title="How would you say it?"
      description={`Only changes how ${name} texts your clients. Prices and times still come from your settings.`}
    >
      {clientText ? (
        <p className="rounded-2xl bg-(--bk-lilac) px-4 py-3 text-[15px] leading-snug text-(--bk-ink)">
          <span className="font-extrabold text-(--bk-plum)">Client: </span>
          {clientText}
        </p>
      ) : null}
      <Field label="Your words">
        <textarea
          className={areaCls}
          rows={4}
          value={text}
          maxLength={1000}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      <Btn disabled={busy} onClick={() => void submit()}>
        {busy ? "Saving…" : "Save"}
      </Btn>
    </BottomSheet>
  );
}

/** Settings › Tone of voice: her style note (editable) and the feedback her assistant uses. */
export function LearnedSection({ profile }: { profile: Profile }) {
  const { data: feedback } = useReplyFeedback();
  const save = useSave();
  const [note, setNote] = useState(profile.style_note);
  const name = assistantOf(profile);
  const rows = (feedback ?? []).slice(0, MAX_LEARNED);

  const saveNote = () =>
    void save(
      supabase
        .from("profiles")
        .update({ style_note: note.replace(/\s+/g, " ").trim().slice(0, STYLE_NOTE_MAX) })
        .eq("id", profile.id),
      ["profile"],
      "Saved",
    );
  const remove = (id: string) =>
    void save(supabase.from("reply_feedback").delete().eq("id", id), ["reply_feedback"], "Removed");

  return (
    <div className="flex flex-col gap-3">
      <Field
        label={`What ${name} has learned`}
        hint="Written from your feedback on her replies. Change it any time."
      >
        <textarea
          className={areaCls}
          rows={3}
          value={note}
          maxLength={STYLE_NOTE_MAX}
          placeholder="Nothing yet. Check her replies from Home and this fills in."
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {note.trim() !== profile.style_note.trim() ? (
        <Btn size="md" onClick={saveNote}>
          Save
        </Btn>
      ) : null}
      {rows.length ? (
        <div className="flex flex-col gap-2">
          <span className="text-[16px] font-extrabold text-(--bk-plum)">
            Replies you’ve checked
          </span>
          {rows.map((r) => (
            <div
              key={r.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 rounded-2xl border border-(--bk-hairline) p-3"
            >
              <span className="flex min-w-0 flex-col gap-1 text-[14px] leading-snug">
                <span className="text-(--bk-muted)">Client: {r.client_text}</span>
                <span className="text-(--bk-ink)">
                  {r.verdict === "edited" ? "You’d say: " : "Good: "}
                  {r.verdict === "edited" ? r.her_text : r.ai_text}
                </span>
              </span>
              <button
                type="button"
                aria-label="Remove"
                onClick={() => remove(r.id)}
                className="grid size-9 place-items-center rounded-full text-(--bk-muted)"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
