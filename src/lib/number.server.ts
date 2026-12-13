import { MOBILE_MESSAGE_API, mobileMessageAuth } from "./mobile-message.server";
import { orderOutcome, STARTING_CREDITS } from "./number-order";

export type NumberResult = {
  status: "active" | "ordering" | "failed" | "unpaid" | "held";
  number: string | null;
};

/** Orders a dedicated number for this account and starts its first week. Safe to call again. */
export async function orderNumberFor(userId: string): Promise<NumberResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: account } = await supabaseAdmin
    .from("accounts")
    .select("bookaah_number")
    .eq("user_id", userId)
    .maybeSingle();
  if (!account) return { status: "failed", number: null };
  if (account.bookaah_number) return { status: "active", number: account.bookaah_number };

  const auth = mobileMessageAuth();
  if (!auth) {
    console.error("Number order: the Mobile Message API login isn't set");
    return { status: "failed", number: null };
  }

  const { data: orderKey, error: claimError } = await supabaseAdmin.rpc("claim_number_order", {
    p_user: userId,
  });
  if (claimError) {
    console.error("Number order: claim failed", claimError.message);
    return { status: "failed", number: null };
  }
  // Another request is already ordering for this account.
  if (!orderKey) return { status: "ordering", number: null };

  let httpStatus = 0;
  let body: unknown = null;
  try {
    const response = await fetch(`${MOBILE_MESSAGE_API}/v1/dedicated-numbers`, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
        "Idempotency-Key": orderKey,
      },
      body: JSON.stringify({ label: `Bookaah ${userId.slice(0, 8)}` }),
    });
    httpStatus = response.status;
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
    if (!response.ok) console.error(`Number order failed [${httpStatus}]: ${text.slice(0, 500)}`);
  } catch (error) {
    console.error("Number order: request failed", error);
    httpStatus = 599;
  }

  const outcome = orderOutcome(httpStatus, body);

  if (outcome.kind === "failed") {
    await supabaseAdmin
      .from("accounts")
      .update({ number_status: "failed", number_error: outcome.code, number_order_key: null })
      .eq("user_id", userId);
    return { status: "failed", number: null };
  }
  if (outcome.kind === "retry") {
    // Keeps the order key, so the next try gets the same order rather than a second charge.
    await supabaseAdmin
      .from("accounts")
      .update({ number_error: outcome.code })
      .eq("user_id", userId);
    return { status: "ordering", number: null };
  }

  // A paid sign-up already has its credits (they came with the payment); without payments
  // switched on, the number brings them.
  const { data: paid } = await supabaseAdmin
    .from("accounts")
    .select("signup_paid_at")
    .eq("user_id", userId)
    .maybeSingle();
  const { error: saveError } = await supabaseAdmin
    .from("accounts")
    .update({
      bookaah_number: outcome.number,
      number_status: "active",
      number_error: null,
      number_order_key: null,
      number_renews_on: outcome.renewsOn,
      ...(paid?.signup_paid_at ? {} : { credits: STARTING_CREDITS }),
    })
    .eq("user_id", userId)
    .is("bookaah_number", null);
  if (saveError) {
    console.error("Number order: bought but not saved", saveError.message);
    return { status: "ordering", number: null };
  }
  return { status: "active", number: outcome.number };
}
