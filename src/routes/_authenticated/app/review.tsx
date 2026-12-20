import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { assistantOf, markReviewDone } from "@/components/app/reply-review";
import { areaCls, Btn, PageTitle, Panel } from "@/components/app/ui";
import { useGiveFeedback, useProfile, useReviewItems } from "@/hooks/use-app-data";
import { isChange, type ReviewItem, type ReviewWhy } from "@/lib/reply-review";

export const Route = createFileRoute("/_authenticated/app/review")({
  component: ReviewScreen,
});

const WHY: Record<ReviewWhy, string> = {
  jumped_in: "You texted them yourself after this.",
  hand_over: "She handed this one to you.",
  quiet: "They didn’t reply.",
  booked: "This one booked.",
};

/** Checking up to 3 of her assistant's replies, one at a time (owner's request, 20 Dec 2026). */
function ReviewScreen() {
  const { data: profile } = useProfile();
  const live = useReviewItems();
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [at, setAt] = useState(0);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ note: string } | null>(null);
  const { save, finish } = useGiveFeedback();

  // The list is fixed when the screen opens, so it doesn't shift as she answers.
  if (items === null && live) setItems(live);
  if (!profile || items === null) return <p className="text-(--bk-muted)">Loading…</p>;
  const name = assistantOf(profile);

  async function next() {
    setEditing(false);
    if (at + 1 < (items ?? []).length) return setAt(at + 1);
    setBusy(true);
    const note = await finish(true);
    if (profile) markReviewDone(profile.id);
    setDone({ note });
    setBusy(false);
  }

  async function answer(item: ReviewItem, good: boolean) {
    if (!good && !isChange(item.aiText, text)) {
      return void toast.error("Change it to how you’d say it, or tap Good.");
    }
    setBusy(true);
    const ok = await save({
      messageId: item.messageId,
      clientText: item.clientText,
      aiText: item.aiText,
      herText: text,
      good,
    });
    setBusy(false);
    if (ok) await next();
  }

  if (done) {
    return (
      <>
        <PageTitle title="Thanks" />
        <Panel className="flex flex-col gap-3">
          {done.note ? (
            <>
              <span className="text-[18px] font-black text-(--bk-plum)">{name} will now:</span>
              <p className="text-[17px] leading-snug text-(--bk-ink)">{done.note}</p>
            </>
          ) : (
            <p className="text-[17px] leading-snug text-(--bk-ink)">
              {name} will use this from her next reply.
            </p>
          )}
          <p className="text-[14px] leading-snug text-(--bk-muted)">
            You can see and change what she’s learned in Settings › Tone of voice.
          </p>
          <Link
            to="/app"
            className="flex h-14 items-center justify-center rounded-2xl bg-(--bk-pink) text-[18px] font-extrabold text-(--bk-white)"
          >
            Done
          </Link>
        </Panel>
      </>
    );
  }

  const item = items[at];
  if (!item) {
    return (
      <>
        <PageTitle title="Check replies" />
        <Panel className="flex flex-col gap-3">
          <p className="text-[17px] leading-snug text-(--bk-ink)">
            Nothing to check right now. When {name} has replied to more clients, there’ll be some
            here.
          </p>
          <Link
            to="/app"
            className="flex h-12 items-center justify-center rounded-2xl bg-(--bk-pink-soft) text-[17px] font-extrabold text-(--bk-pink-deep)"
          >
            Back to Home
          </Link>
        </Panel>
      </>
    );
  }

  return (
    <>
      <PageTitle
        title="Check replies"
        action={
          <span className="text-[15px] font-extrabold text-(--bk-muted)">
            {at + 1} of {items.length}
          </span>
        }
      />
      <p className="-mt-2 text-[15px] leading-snug text-(--bk-muted)">
        Only changes how {name} texts your clients. Prices and times still come from your settings.
      </p>
      <div className="flex flex-col gap-2">
        <span className="max-w-[82%] self-start rounded-3xl bg-(--bk-white) px-4 py-2.5 text-[17px] leading-snug break-words whitespace-pre-wrap text-(--bk-ink)">
          {item.clientText}
        </span>
        {editing ? (
          <textarea
            className={areaCls}
            rows={4}
            value={text}
            maxLength={1000}
            autoFocus
            onChange={(e) => setText(e.target.value)}
          />
        ) : (
          <div className="flex max-w-[82%] flex-col items-end gap-0.5 self-end">
            <span className="rounded-3xl bg-(--bk-pink) px-4 py-2.5 text-[17px] leading-snug break-words whitespace-pre-wrap text-(--bk-white)">
              {item.aiText}
            </span>
            <span className="px-2 text-[12px] font-bold text-(--bk-muted)">{name}</span>
          </div>
        )}
        <span className="text-[14px] leading-snug text-(--bk-muted)">{WHY[item.why]}</span>
      </div>
      {editing ? (
        <div className="grid grid-cols-2 gap-2">
          <Btn variant="outline" disabled={busy} onClick={() => setEditing(false)}>
            Cancel
          </Btn>
          <Btn disabled={busy} onClick={() => void answer(item, false)}>
            Save
          </Btn>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Btn variant="soft" disabled={busy} onClick={() => void answer(item, true)}>
            👍 Good
          </Btn>
          <Btn
            disabled={busy}
            onClick={() => {
              setText(item.aiText);
              setEditing(true);
            }}
          >
            ✏️ I’d say…
          </Btn>
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => void next()}
        className="self-center py-2 text-[15px] font-extrabold text-(--bk-muted)"
      >
        Skip
      </button>
    </>
  );
}
