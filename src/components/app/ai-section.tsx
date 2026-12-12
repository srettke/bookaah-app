import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { areaCls, Btn, Field } from "@/components/app/ui";
import type { AiPreview } from "@/lib/ai-reply";
import { getAiStatus, tryAiReply } from "@/lib/ai.functions";

const SAMPLE = "Hey, are you free today?";

/** What a failed try means, in plain words. */
function aiErrorText(error: string): string {
  if (error === "no_key")
    return "Grok isn’t connected yet. Add the XAI_API_KEY secret in Cloudflare.";
  if (/^(401|403)\b/.test(error))
    return "Grok didn’t accept the key. Check XAI_API_KEY in Cloudflare.";
  if (/^(400|404)\b/.test(error) && /model/i.test(error))
    return `Grok didn’t recognise the model: ${error}`;
  return `Grok didn’t answer: ${error}`;
}

/** Settings: whether Grok is connected, and a box to see what the AI would reply. Nothing is sent. */
export function AiSection() {
  const status = useServerFn(getAiStatus);
  const attempt = useServerFn(tryAiReply);
  const { data } = useQuery({ queryKey: ["ai-status"], queryFn: () => status() });
  const [text, setText] = useState(SAMPLE);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AiPreview | null>(null);

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      setResult(await attempt({ data: { text } }));
    } catch {
      setResult({ ok: false, error: "the request didn’t go through. Try again.", model: "" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] leading-snug text-(--bk-text)">
        {data === undefined
          ? "Checking Grok…"
          : data.connected
            ? `Grok is connected (${data.model}). While your booking agent is on, it answers clients a minute or so after they text.`
            : "Grok isn’t connected yet. Add your Grok key in Cloudflare as a secret named XAI_API_KEY."}
      </p>
      <Field
        label="A client texts"
        hint="See what your booking agent would reply, using your services, prices and calendar. Nothing is sent or booked."
      >
        <textarea
          className={areaCls}
          rows={2}
          maxLength={320}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Field>
      <Btn onClick={() => void run()} disabled={busy || !text.trim()}>
        {busy ? "Asking Grok…" : "See the reply"}
      </Btn>
      {result &&
        (result.ok ? (
          <div className="flex flex-col gap-1 rounded-2xl bg-(--bk-tint) p-3">
            <p className="text-[17px] font-bold text-(--bk-plum)">{result.reply || "(No reply)"}</p>
            <p className="text-[14px] leading-snug text-(--bk-muted)">{result.outcome}</p>
          </div>
        ) : (
          <p role="alert" className="text-[15px] leading-snug text-(--bk-red-deep)">
            {aiErrorText(result.error)}
          </p>
        ))}
    </div>
  );
}
