import { creditsFor } from "./credits";
import { MOBILE_MESSAGE_API, mobileMessageAuth } from "./mobile-message.server";
import { sendBlock, sendOutcome, supplierNumber } from "./sending";

export type DeliverResult = { status: "sent" | "failed"; reason: string | null };

/** Sends one waiting text from this person's conversation as an SMS and takes its credits. */
export async function deliverTextFor(
  userId: string,
  messageId: string,
  bulk = false,
): Promise<DeliverResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: message } = await supabaseAdmin
    .from("messages")
    .select("id, client_id, body, direction, delivery")
    .eq("id", messageId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!message || message.direction !== "out" || message.delivery !== "waiting")
    return { status: "failed", reason: "not_waiting" };

  const [{ data: account }, { data: client }] = await Promise.all([
    supabaseAdmin
      .from("accounts")
      .select("bookaah_number, number_status, credits, period_ends_at")
      .eq("user_id", userId)
      .maybeSingle(),
    supabaseAdmin
      .from("clients")
      .select("phone, opted_out, blocked")
      .eq("id", message.client_id)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);

  const fail = async (reason: string): Promise<DeliverResult> => {
    await supabaseAdmin
      .from("messages")
      .update({ delivery: "failed", send_error: reason.slice(0, 200) })
      .eq("id", messageId)
      .eq("user_id", userId)
      .eq("delivery", "waiting");
    return { status: "failed", reason };
  };

  if (!client) return fail("no_client");
  const cost = creditsFor(message.body);
  const block = sendBlock(account, client, cost, new Date(), bulk);
  if (block) return fail(block);

  const to = supplierNumber(client.phone);
  const from = supplierNumber(account?.bookaah_number ?? "");
  if (!to || !from) return fail("bad_number");

  const auth = mobileMessageAuth();
  if (!auth) {
    console.error("Text send: the Mobile Message API login isn't set");
    return fail("not_connected");
  }

  const { data: claim, error: claimError } = await supabaseAdmin.rpc("claim_text_send", {
    p_user: userId,
    p_message: messageId,
    p_credits: cost,
  });
  if (claimError) {
    console.error("Text send: claim failed", claimError.message);
    return { status: "failed", reason: "claim_failed" };
  }
  if (claim !== "ok") return { status: "failed", reason: claim ?? "not_waiting" };

  let httpStatus = 599;
  let body: unknown = null;
  try {
    const response = await fetch(`${MOBILE_MESSAGE_API}/v1/messages`, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        // The same text is never sent twice, even if this request is repeated.
        "Idempotency-Key": messageId,
      },
      body: JSON.stringify({
        enable_unicode: true,
        // A STOP only stops bulk messages, so single texts skip the supplier's own opt-out list.
        ignore_unsubscribes: !bulk,
        messages: [{ to, message: message.body, sender: from, custom_ref: messageId }],
      }),
    });
    httpStatus = response.status;
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    if (!response.ok) console.error(`Text send failed [${httpStatus}]: ${text.slice(0, 500)}`);
  } catch (error) {
    console.error("Text send: request failed", error);
  }

  const outcome = sendOutcome(httpStatus, body);
  if (!outcome.ok) console.error(`Text send: not sent (${outcome.code})`);
  const { error: settleError } = await supabaseAdmin.rpc("settle_text_send", {
    p_user: userId,
    p_message: messageId,
    p_ok: outcome.ok,
    p_supplier_id: outcome.ok ? (outcome.supplierId ?? "") : "",
    p_error: outcome.ok ? "" : outcome.code,
  });
  if (settleError) console.error("Text send: result not saved", settleError.message);

  return outcome.ok ? { status: "sent", reason: null } : { status: "failed", reason: "supplier" };
}

/** Sends a few waiting bulk texts, one after another. Opted-out clients are refused. */
export async function deliverBulkFor(
  userId: string,
  messageIds: string[],
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const id of messageIds) {
    const result = await deliverTextFor(userId, id, true);
    if (result.status === "sent") sent += 1;
    else failed += 1;
  }
  return { sent, failed };
}
