/**
 * Calls Grok (xAI's API, which works like OpenAI's chat completions). Server only: the key is
 * the Worker secret XAI_API_KEY, and the model can be changed with the plain variable XAI_MODEL.
 */
import type { ChatMessage } from "./ai-reply";

const XAI_API = "https://api.x.ai/v1";
export const DEFAULT_GROK_MODEL = "grok-4.7";

export function grokModel(): string {
  return process.env["XAI_MODEL"]?.trim() || DEFAULT_GROK_MODEL;
}

export function grokConnected(): boolean {
  return Boolean(process.env["XAI_API_KEY"]?.trim());
}

/** A message with pictures (screenshots), for the models that can read them. */
export type GrokPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "auto" } };
export type GrokMessage = ChatMessage | { role: "user"; content: GrokPart[] };

export type GrokResult =
  { ok: true; args: unknown; model: string } | { ok: false; error: string; model: string };

/** Asks Grok for one answer, given as a call to `tool`. */
export async function askGrok(messages: GrokMessage[], tool: object): Promise<GrokResult> {
  const key = process.env["XAI_API_KEY"]?.trim();
  const model = grokModel();
  if (!key) return { ok: false, error: "no_key", model };

  const call = (toolChoice: unknown) =>
    fetch(`${XAI_API}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, tools: [tool], tool_choice: toolChoice }),
      signal: AbortSignal.timeout(60_000),
    });

  let response: Response;
  try {
    response = await call("required");
    if (response.status === 400) {
      const text = await response.text();
      // Not every model takes "required": let it choose, as the prompt asks for the tool anyway.
      if (/tool_choice/i.test(text)) response = await call("auto");
      else return fail(model, `400: ${text}`);
    }
  } catch (e) {
    return fail(model, e instanceof Error ? e.message : "request failed");
  }

  const raw = await response.text();
  if (!response.ok) return fail(model, `${response.status}: ${raw}`);

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fail(model, "unreadable answer");
  }
  const message = (data as { choices?: { message?: Record<string, unknown> }[] }).choices?.[0]
    ?.message;
  const calls = message?.["tool_calls"] as { function?: { arguments?: unknown } }[] | undefined;
  const args = calls?.[0]?.function?.arguments;
  if (args !== undefined && args !== null) return { ok: true, args, model };
  const content = message?.["content"];
  if (typeof content === "string" && content.trim()) {
    return { ok: true, args: { reply: content.trim(), action: "reply" }, model };
  }
  return fail(model, "no answer");
}

function fail(model: string, error: string): GrokResult {
  const short = error.replace(/\s+/g, " ").slice(0, 300);
  console.error(`Grok (${model}): ${short}`);
  return { ok: false, error: short, model };
}
