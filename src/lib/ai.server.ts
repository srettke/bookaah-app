import { money } from "./format";

const XAI_API_URL = "https://api.x.ai/v1/chat/completions";
const MODEL = "grok-4";

/**
 * Generate a short booking-focused reply in the provider's voice.
 * Loads tone, services + prices, personal link, and recent messages.
 */
export async function generateBookingReply(
  supabase: any,
  userId: string,
  clientId: string,
): Promise<string | null> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    console.error("XAI_API_KEY not set");
    return null;
  }

  const [{ data: profile }, { data: services }, { data: lengths }, { data: messages }, { data: client }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).single(),
      supabase.from("services").select("id, name, description, incall, outcall").eq("user_id", userId),
      supabase.from("service_lengths").select("service_id, minutes, incall_price_cents, outcall_price_cents").eq("user_id", userId),
      supabase
        .from("messages")
        .select("body, sender, direction, created_at")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false })
        .limit(12),
      supabase.from("clients").select("nickname, phone, ai_on").eq("id", clientId).single(),
    ]);

  if (!profile || !client) return null;

  const workingName = profile.working_name || "me";
  const assistantName = profile.assistant_name || "";
  const personalLink = (profile.personal_link || "").trim();
  const toneStyle = profile.tone_style || {};
  const toneExamples = (profile.tone_examples as { client: string; reply: string }[]) || [];

  // Build a simple services menu
  const menuLines: string[] = [];
  for (const s of services ?? []) {
    const ls = (lengths ?? []).filter((l: any) => l.service_id === s.id);
    const prices = ls
      .map((l: any) => {
        const parts: string[] = [];
        if (l.incall_price_cents) parts.push(`incall ${money(l.incall_price_cents)}`);
        if (l.outcall_price_cents) parts.push(`outcall ${money(l.outcall_price_cents)}`);
        return parts.length ? `${l.minutes}min ${parts.join(" / ")}` : null;
      })
      .filter(Boolean);
    menuLines.push(`- ${s.name}${s.description ? `: ${s.description}` : ""}${prices.length ? ` (${prices.join(", ")})` : ""}`);
  }
  const servicesText = menuLines.join("\n") || "(no services listed yet)";

  const history = (messages ?? [])
    .reverse()
    .map((m: any) => `${m.direction === "out" ? workingName : "Client"}: ${m.body}`)
    .join("\n");

  const system = `You are ${workingName}'s SMS assistant. Write as ${workingName} in their tone.
${assistantName ? `Only if the client asks if this is an agency or booker, say you are ${workingName}'s booking assistant ${assistantName}.` : ""}
If asked if you are a bot or AI, say you are ${workingName}'s AI assistant who handles bookings and offer to get them to message directly.

Tone guidance: ${JSON.stringify(toneStyle)}
${toneExamples.length ? "Examples:\n" + toneExamples.slice(0, 4).map((e) => `Client: ${e.client}\nReply: ${e.reply}`).join("\n") : ""}

Services and prices (ONLY use these, never invent prices):
${servicesText}

${personalLink ? `Bio / more info link: ${personalLink} — send this when they want more details, photos, or the full menu.` : ""}

Goals:
- Answer questions about services, prices, availability, and location using only the real info above.
- Steer the conversation toward locking in a booking (time, duration, incall/outcall).
- Keep replies short (ideally under 160 characters).
- Be natural and match the tone.
- If unclear or outside what you know, say you'll check and get back shortly.

Output ONLY the reply text, nothing else.`;

  const res = await fetch(XAI_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: history || "Client just texted." },
      ],
      temperature: 0.7,
      max_tokens: 160,
    }),
  });

  if (!res.ok) {
    console.error("Grok error", res.status, await res.text());
    return null;
  }

  const json = (await res.json()) as any;
  return json.choices?.[0]?.message?.content?.trim() || null;
}
