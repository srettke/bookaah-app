import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { getNetworkColours, getRatingCounts } from "@/lib/network.functions";
import { activateNumber } from "@/lib/number.functions";
import { billingStatus, confirmCheckout, startCheckout } from "@/lib/payments.functions";
import { salesAccess } from "@/lib/sales.functions";
import {
  count,
  dollars,
  ISSUE_NUMBERS,
  SIGNUP_CENTS,
  SIGNUP_CREDITS,
  type PackId,
} from "@/lib/payments";
import { deliverText } from "@/lib/sending.functions";
import { afterFeedback } from "@/lib/reply-review.functions";
import { pickForReview, REVIEW_DAYS, unsigned, type ReviewItem } from "@/lib/reply-review";
import { canText, sendFailText } from "@/lib/sending";
import { textPattern } from "@/lib/client-search";
import { creditsFor } from "@/lib/credits";
import { dayKey } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import type { Colour } from "@/lib/traffic-light";

export type Profile = Tables<"profiles">;
export type Account = Tables<"accounts">;
export type Service = Tables<"services">;
export type ServiceLength = Tables<"service_lengths">;
export type ServiceItem = Tables<"service_items">;
export type OwnItem = Tables<"own_items">;
export type Fee = Tables<"fees">;
/** A service with its lengths and items. Fits ServiceSetup, which the rules in service-rules.ts take. */
export type ServiceFull = Service & { lengths: ServiceLength[]; items: ServiceItem[] };
export type Client = Tables<"clients">;
export type Booking = Tables<"bookings">;
export type Message = Tables<"messages">;
export type WorkPeriod = Tables<"work_periods">;
export type DayOverride = Tables<"day_overrides">;
export type ClientGroup = Tables<"client_groups">;

export const asJson = (v: unknown) => v as NonNullable<Json>;

function fail(message: string): never {
  throw new Error(message);
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("*").single();
      if (error) fail(error.message);
      return data;
    },
  });
}

/** How often open screens look for new replies. */
const REPLY_CHECK_MS = 15_000;

export function useAccount() {
  return useQuery({
    queryKey: ["account"],
    queryFn: async () => {
      const { data, error } = await supabase.from("accounts").select("*").maybeSingle();
      if (error) fail(error.message);
      return data;
    },
  });
}

export function useServices() {
  return useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const { data, error } = await supabase.from("services").select("*").order("created_at");
      if (error) fail(error.message);
      return data;
    },
  });
}

function useRows<T>(
  key: string,
  load: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  return useQuery({
    queryKey: [key],
    queryFn: async () => {
      const { data, error } = await load();
      if (error) fail(error.message);
      return data ?? [];
    },
  });
}

export const useServiceLengths = () =>
  useRows("service_lengths", () =>
    supabase.from("service_lengths").select("*").order("minutes").order("created_at"),
  );
export const useServiceItems = () =>
  useRows("service_items", () => supabase.from("service_items").select("*").order("created_at"));
export const useOwnItems = () =>
  useRows("own_items", () => supabase.from("own_items").select("*").order("name"));
export const useFees = () =>
  useRows("fees", () => supabase.from("fees").select("*").order("created_at"));

/** Every service with its lengths and items, ready for the screens and the rules in service-rules.ts. */
export function useServiceSetup() {
  const services = useServices();
  const lengths = useServiceLengths();
  const items = useServiceItems();
  const own = useOwnItems();
  const fees = useFees();
  // Kept stable between renders, so screens can depend on them without looping.
  const setup: ServiceFull[] | undefined = useMemo(
    () =>
      services.data && lengths.data && items.data
        ? services.data.map((s) => ({
            ...s,
            lengths: lengths.data.filter((l) => l.service_id === s.id),
            items: items.data.filter((i) => i.service_id === s.id),
          }))
        : undefined,
    [services.data, lengths.data, items.data],
  );
  return {
    services: setup,
    ownItems: own.data ?? NO_OWN_ITEMS,
    fees: fees.data ?? NO_FEES,
    isLoading: services.isLoading || lengths.isLoading || items.isLoading,
  };
}
const NO_OWN_ITEMS: OwnItem[] = [];
const NO_FEES: Fee[] = [];

/**
 * Which clients have a message containing the search words, looked up on the server so every
 * message counts, not just the latest. Empty until at least two characters are typed.
 */
export function useMessageSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ["message-search", q],
    enabled: q.length >= 2,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("client_id")
        .ilike("body", textPattern(q))
        .limit(2000);
      if (error) fail(error.message);
      return new Set((data ?? []).map((r) => r.client_id));
    },
  });
}

/** Query keys to refresh after a service is saved. */
export const SERVICE_KEYS = ["services", "service_lengths", "service_items", "own_items"];

export function useClients() {
  return useQuery({
    queryKey: ["clients"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        // Her own mobile (booking alerts) isn't a client.
        .eq("is_me", false)
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(1000);
      if (error) fail(error.message);
      return data;
    },
    refetchInterval: REPLY_CHECK_MS,
  });
}

/** Her "Me" conversation: texts between her own mobile and her assistant (scope 4.2 and 7). */
export function useMeConversation() {
  return useQuery({
    queryKey: ["me-conversation"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("is_me", true)
        .maybeSingle();
      if (error) fail(error.message);
      return data;
    },
    refetchInterval: REPLY_CHECK_MS,
  });
}

export function useBookings() {
  return useQuery({
    queryKey: ["bookings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .order("starts_at", { ascending: false })
        .limit(1000);
      if (error) fail(error.message);
      return data;
    },
  });
}

export function useMessages(clientId: string) {
  return useQuery({
    queryKey: ["messages", clientId],
    enabled: clientId !== "",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at")
        .limit(1000);
      if (error) fail(error.message);
      return data;
    },
    refetchInterval: REPLY_CHECK_MS,
  });
}

export function useLastMessages() {
  return useQuery({
    queryKey: ["messages", "latest"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("client_id, body, created_at, sender")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) fail(error.message);
      const latest = new Map<string, { body: string; created_at: string; sender: string }>();
      const counts = new Map<string, number>();
      for (const m of data) {
        if (!latest.has(m.client_id)) latest.set(m.client_id, m);
        counts.set(m.client_id, (counts.get(m.client_id) ?? 0) + 1);
      }
      return { latest, counts };
    },
    refetchInterval: REPLY_CHECK_MS,
  });
}

/** The number for the app icon: unread client texts plus booking requests waiting for an OK. */
export function useBadgeCount() {
  return useQuery({
    queryKey: ["badge"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("badge_count");
      if (error) fail(error.message);
      return data;
    },
    refetchInterval: REPLY_CHECK_MS,
  });
}

/** Unread client texts, by conversation. */
export function useUnreadTexts() {
  return useQuery({
    queryKey: ["unread"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("unread_texts");
      if (error) fail(error.message);
      return new Map(data.map((r) => [r.client_id, r.unread]));
    },
    refetchInterval: REPLY_CHECK_MS,
  });
}

/** Marks a conversation read and refreshes the counts. */
export function useMarkRead() {
  const qc = useQueryClient();
  return useCallback(
    async (clientId: string) => {
      const { error } = await supabase.rpc("mark_read", { p_client: clientId });
      if (error) {
        console.error(error.message);
        return;
      }
      await Promise.all(
        ["clients", "badge", "unread"].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
    },
    [qc],
  );
}

export function useWorkPeriods() {
  return useQuery({
    queryKey: ["periods"],
    queryFn: async () => {
      const { data, error } = await supabase.from("work_periods").select("*").order("start_date");
      if (error) fail(error.message);
      return data;
    },
  });
}

export function useDayOverrides() {
  return useQuery({
    queryKey: ["overrides"],
    queryFn: async () => {
      const { data, error } = await supabase.from("day_overrides").select("*").order("day");
      if (error) fail(error.message);
      return data;
    },
  });
}

export function useGroups() {
  return useQuery({
    queryKey: ["groups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("client_groups").select("*").order("name");
      if (error) fail(error.message);
      return data;
    },
  });
}

export function useNetworkColours() {
  const fn = useServerFn(getNetworkColours);
  return useQuery({ queryKey: ["network"], queryFn: () => fn(), staleTime: 60_000 });
}

/** How many providers rated each number each colour (counts only), and her own ratings. */
export function useRatingCounts() {
  const fn = useServerFn(getRatingCounts);
  return useQuery({ queryKey: ["rating-counts"], queryFn: () => fn(), staleTime: 60_000 });
}

export function useMyRatings() {
  return useQuery({
    queryKey: ["my-ratings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("client_ratings").select("client_id, colour");
      if (error) fail(error.message);
      return new Map(data.map((r) => [r.client_id, r.colour]));
    },
  });
}

export function colourOf(colours: Record<string, Colour> | undefined, phone: string): Colour {
  return colours?.[phone] ?? "grey";
}

export function clientName(c: Pick<Client, "nickname" | "phone"> | undefined): string {
  if (!c) return "Client";
  return c.nickname.trim() || formatPhone(c.phone);
}

/** Runs a save, shows a plain message if it fails, and refreshes what's on screen. */
export function useSave() {
  const qc = useQueryClient();
  return async (
    work: PromiseLike<{ error: { message: string } | null }>,
    keys: string[],
    done?: string,
  ): Promise<boolean> => {
    const { error } = await work;
    if (error) {
      toast.error(
        error.message.includes("24 hours")
          ? "A rating can only be changed within 24 hours."
          : "That didn’t save. Please try again.",
      );
      console.error(error.message);
      return false;
    }
    await Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })));
    if (done) toast.success(done);
    return true;
  };
}

/** Asks the server for this person's Bookaah number and first week. Tells them plainly how it went. */
export function useActivateNumber() {
  const qc = useQueryClient();
  const activate = useServerFn(activateNumber);
  return async (): Promise<boolean> => {
    let status: "active" | "ordering" | "failed" | "unpaid" | "held" = "failed";
    try {
      status = (await activate()).status;
    } catch (error) {
      console.error(error);
    }
    await qc.invalidateQueries({ queryKey: ["account"] });
    if (status === "active") toast.success("Your Bookaah number is ready.");
    else if (status === "ordering") toast("Your number is on its way. Check back in a minute.");
    else if (status === "unpaid")
      toast(`Your number comes once the ${dollars(SIGNUP_CENTS)} is paid.`);
    else if (status === "held") toast("Numbers are on hold while payments are being tested.");
    else toast.error("We couldn’t get your number just now. You can try again from Home.");
    return status === "active";
  };
}

/** Adds the working name to the end of a text when the signature is switched on. */
export function withSignature(
  profile: Pick<Profile, "signature_on" | "working_name"> | undefined,
  text: string,
): string {
  const body = text.trim();
  if (!body || !profile?.signature_on || !profile.working_name.trim()) return body;
  return `${body} ${profile.working_name.trim()}`;
}

/**
 * Puts a text into a client's conversation and, when this account can text, sends it as an SMS.
 * Returns true once the text is saved, whether or not it was sent; the toast says which.
 */
export function useSendText() {
  const { data: account } = useAccount();
  const save = useSave();
  const qc = useQueryClient();
  const deliver = useServerFn(deliverText);
  return async (clientId: string, body: string): Promise<boolean> => {
    const text = body.trim().slice(0, 1600);
    if (!text) return false;
    const id = crypto.randomUUID();
    const live = canText(account);
    const ok = await save(
      supabase.from("messages").insert({
        id,
        client_id: clientId,
        direction: "out",
        sender: "user",
        body: text,
        credits: creditsFor(text),
        delivery: "waiting",
      }),
      ["messages"],
      live ? undefined : "Saved in the conversation. It isn’t sent as a text yet.",
    );
    if (!ok) return false;
    await save(
      supabase
        .from("clients")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", clientId),
      ["clients"],
    );
    if (!live) return true;
    let reason: string | null = "failed";
    try {
      const result = await deliver({ data: { messageId: id } });
      reason = result.status === "sent" ? null : (result.reason ?? "failed");
    } catch (error) {
      console.error(error);
    }
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["messages"] }),
      qc.invalidateQueries({ queryKey: ["account"] }),
    ]);
    if (reason) toast.error(sendFailText(reason));
    else toast.success("Text sent");
    return true;
  };
}

export function periodFor(periods: WorkPeriod[] | undefined, day: Date): WorkPeriod | undefined {
  const key = dayKey(day);
  return periods?.find((p) => p.start_date <= key && p.end_date >= key);
}

/** Finds the client for a number, or creates it tagged with today's working location. */
export async function findOrCreateClient(
  phone: string,
  periods: WorkPeriod[] | undefined,
): Promise<Client | null> {
  const existing = await supabase.from("clients").select("*").eq("phone", phone).maybeSingle();
  if (existing.data) return existing.data;
  const { data, error } = await supabase
    .from("clients")
    .insert({ phone, location: periodFor(periods, new Date())?.location ?? "" })
    .select("*")
    .single();
  if (error) {
    console.error(error.message);
    return null;
  }
  return data;
}

/** Whether payments are on (a Stripe key is set) and whether they're test payments. */
export function useBilling() {
  const status = useServerFn(billingStatus);
  return useQuery({
    queryKey: ["billing"],
    queryFn: () => status(),
    staleTime: 5 * 60 * 1000,
  });
}

/** Her payments, newest first (Settings › Billing). */
export function usePayments() {
  return useQuery({
    queryKey: ["payments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("id, kind, amount_cents, status, created_at, paid_at")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) fail(error.message);
      return data;
    },
  });
}

/** Opens Stripe's payment page for the sign-up or a top-up. */
export function useStartCheckout() {
  const start = useServerFn(startCheckout);
  return async (kind: "signup" | "topup", pack?: PackId): Promise<void> => {
    let result: Awaited<ReturnType<typeof start>> = { error: "failed" };
    try {
      result = await start({ data: { kind, origin: window.location.origin, pack } });
    } catch (error) {
      console.error(error);
    }
    if ("url" in result) {
      window.location.assign(result.url);
      return;
    }
    if (result.error === "off") toast("Payments aren’t switched on yet.");
    else if (result.error === "paid") toast("You’ve already paid for your number.");
    else if (result.error === "no_number") toast("Top-ups start once you have your number.");
    else toast.error("The payment page didn’t open. Please try again.");
  };
}

/**
 * When she comes back from Stripe (?paid=… on the address): checks the payment, gets her number
 * after a sign-up, and says how it went. Runs once per return.
 */
export function usePaymentReturn() {
  const qc = useQueryClient();
  const confirm = useServerFn(confirmCheckout);
  const activate = useActivateNumber();
  useEffect(() => {
    const url = new URL(window.location.href);
    const paid = url.searchParams.get("paid");
    if (!paid) return;
    url.searchParams.delete("paid");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (paid === "cancelled") {
      toast("Payment cancelled. Nothing was charged.");
      return;
    }
    if (!/^cs_[A-Za-z0-9_]+$/.test(paid)) return;
    void (async () => {
      let result: Awaited<ReturnType<typeof confirm>> = { status: "waiting", kind: null };
      // Stripe can take a few seconds to mark it paid.
      for (let i = 0; i < 5; i++) {
        try {
          result = await confirm({ data: { sessionId: paid } });
        } catch (error) {
          console.error(error);
        }
        if (result.status !== "waiting") break;
        await new Promise((r) => setTimeout(r, 2000));
      }
      await Promise.all(
        ["account", "payments"].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      if (result.status === "paid" && result.kind === "signup") {
        if (ISSUE_NUMBERS) {
          toast.success("Payment received. Getting your number…");
          await activate();
        } else {
          toast.success(`Payment received: ${count(SIGNUP_CREDITS)} messages.`);
        }
      } else if (result.status === "paid") {
        toast.success("Topped up. Your new messages are ready to use.");
      } else if (result.status === "waiting") {
        toast("Your payment is still going through. It’ll show here shortly.");
      } else {
        toast.error("That payment didn’t go through. Nothing was charged.");
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Whether the owner's Sales area shows (only for his mobile). */
export function useSalesAccess() {
  const access = useServerFn(salesAccess);
  return useQuery({
    queryKey: ["sales-access"],
    queryFn: () => access(),
    staleTime: 10 * 60 * 1000,
  });
}

/** Her feedback on her assistant's replies, newest first (what her assistant has learned). */
export function useReplyFeedback() {
  return useQuery({
    queryKey: ["reply_feedback"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("reply_feedback")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) fail(error.message);
      return data;
    },
  });
}

/**
 * Up to 3 of her assistant's replies worth checking (`pickForReview`), from the last week, never
 * her Me conversation, never one she's checked. Shown without her signature.
 */
export function useReviewItems() {
  const { data: profile } = useProfile();
  const { data: clients } = useClients();
  const { data: feedback } = useReplyFeedback();
  const recent = useQuery({
    queryKey: ["review_messages"],
    queryFn: async () => {
      const since = new Date(Date.now() - (REVIEW_DAYS + 1) * 86_400_000).toISOString();
      const { data, error } = await supabase
        .from("messages")
        .select("id, client_id, direction, sender, from_grok, body, booking_id, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) fail(error.message);
      return data;
    },
    staleTime: 5 * 60_000,
  });
  return useMemo(() => {
    if (!profile || !clients || !feedback || !recent.data) return undefined;
    const theirs = new Set(clients.map((c) => c.id));
    const reviewed = new Set(feedback.map((f) => f.message_id).filter((x): x is string => !!x));
    const items: ReviewItem[] = pickForReview(
      recent.data.filter((m) => theirs.has(m.client_id)),
      reviewed,
      new Date(),
    );
    return items.map((i) => ({
      ...i,
      aiText: unsigned(i.aiText, profile.working_name, profile.signature_on),
    }));
  }, [profile, clients, feedback, recent.data]);
}

/**
 * Saves her feedback on one reply (Good, or her own words), then lets the server keep her newest
 * pieces and rewrite her style note when it's due. Returns the style note, or null if it didn't save.
 */
export function useGiveFeedback() {
  const qc = useQueryClient();
  const after = useServerFn(afterFeedback);
  const save = useCallback(
    async (f: {
      messageId: string | null;
      clientText: string;
      aiText: string;
      herText: string;
      good: boolean;
    }): Promise<boolean> => {
      const { error } = await supabase.from("reply_feedback").insert({
        message_id: f.messageId,
        client_text: f.clientText.slice(0, 1000),
        ai_text: f.aiText.slice(0, 1000),
        her_text: f.good ? "" : f.herText.trim().slice(0, 1000),
        verdict: f.good ? "good" : "edited",
      });
      if (error && !error.message.includes("duplicate")) {
        console.error(error.message);
        toast.error("That didn’t save. Please try again.");
        return false;
      }
      return true;
    },
    [],
  );
  const finish = useCallback(
    async (endOfCheck: boolean): Promise<string> => {
      let note = "";
      try {
        note = (await after({ data: { endOfCheck } })).note;
      } catch (e) {
        console.error(e);
      }
      await Promise.all(
        ["reply_feedback", "profile"].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      return note;
    },
    [after, qc],
  );
  return { save, finish };
}
