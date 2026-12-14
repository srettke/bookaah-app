import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Tables } from "@/integrations/supabase/types";
import { normaliseAuMobile } from "./phone";
import {
  firstMessageFor,
  SALES_NUMBER,
  TRIAL_MESSAGES,
  trialSplit,
  withPersonalLink,
} from "./sales";
import { isSalesAdmin, sendSalesText, textFromSalesNumber } from "./sales.server";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/** Every Sales call checks the caller is the owner first. */
async function ownerOnly(userId: string) {
  const db = await admin();
  if (!(await isSalesAdmin(db, userId))) throw new Error("Not allowed");
  return db;
}

export type SalesLead = Pick<
  Tables<"sales_leads">,
  | "id"
  | "phone"
  | "name"
  | "source"
  | "status"
  | "ai_on"
  | "unread"
  | "last_message_at"
  | "created_at"
  | "variant"
  | "code"
  | "clicked_at"
  | "paid_at"
>;

/** Whether the Sales area shows for this person. */
export const salesAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ allowed: boolean; number: string }> => ({
    allowed: await isSalesAdmin(await admin(), context.userId),
    number: SALES_NUMBER,
  }));

export const salesLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SalesLead[]> => {
    const db = await ownerOnly(context.userId);
    const { data } = await db
      .from("sales_leads")
      .select(
        "id, phone, name, source, status, ai_on, unread, last_message_at, created_at, variant, code, clicked_at, paid_at",
      )
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(5000);
    return data ?? [];
  });

export const salesThread = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leadId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await ownerOnly(context.userId);
    const { data: messages } = await db
      .from("sales_messages")
      .select("id, direction, author, body, delivery, created_at")
      .eq("lead_id", data.leadId)
      .order("created_at")
      .limit(500);
    await db.from("sales_leads").update({ unread: false }).eq("id", data.leadId);
    return messages ?? [];
  });

const leadRow = z.object({
  phone: z.string().max(20),
  name: z.string().max(60),
  source: z.string().trim().min(1).max(200),
});

/** Adds people to the list. Numbers already there are left as they are. */
export const importSalesLeads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ rows: z.array(leadRow).max(2000) }).parse(d))
  .handler(async ({ data, context }): Promise<{ added: number }> => {
    const db = await ownerOnly(context.userId);
    const rows = data.rows
      .map((r) => ({ ...r, phone: normaliseAuMobile(r.phone) ?? "" }))
      .filter((r) => r.phone);
    if (rows.length === 0) return { added: 0 };
    const { data: added, error } = await db
      .from("sales_leads")
      .upsert(rows, { onConflict: "phone", ignoreDuplicates: true })
      .select("id");
    if (error) throw new Error(error.message);
    return { added: added?.length ?? 0 };
  });

/** Queues the first message for leads that haven't been texted; they all go out in the next minute. */
export const queueFirstMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        leadIds: z.array(z.string().uuid()).min(1).max(2000),
        template: z.string().min(20).max(640),
        // A trial shares the people across TRIAL_MESSAGES instead of using the template.
        trial: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<{ queued: number }> => {
    const db = await ownerOnly(context.userId);
    const { data: leads } = await db
      .from("sales_leads")
      .select("id, name, code")
      .in("id", data.leadIds)
      .in("status", ["new", "failed"])
      .order("created_at", { ascending: true });
    const plan = data.trial
      ? trialSplit(leads ?? []).map((t) => ({ lead: t.person, text: t.text, variant: t.key }))
      : (leads ?? []).map((lead) => ({ lead, text: data.template, variant: null }));
    let queued = 0;
    const now = Date.now();
    for (const [i, { lead, text, variant }] of plan.entries()) {
      const { error } = await db
        .from("sales_leads")
        .update({
          status: "queued",
          // Her personal link (bookaah.com/j/<code>) in place of the plain address.
          first_message: withPersonalLink(firstMessageFor(text, lead.name), lead.code),
          variant,
          queued_at: new Date(now + i).toISOString(),
        })
        .eq("id", lead.id)
        .in("status", ["new", "failed"]);
      if (!error) queued += 1;
    }
    return { queued };
  });

/** Stops leads still waiting to be texted. */
export const unqueueFirstMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ stopped: number }> => {
    const db = await ownerOnly(context.userId);
    const { data } = await db
      .from("sales_leads")
      .update({ status: "new", queued_at: null })
      .eq("status", "queued")
      .select("id");
    return { stopped: data?.length ?? 0 };
  });

/** Sam texts a lead himself. */
export const sendSalesReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ leadId: z.string().uuid(), body: z.string().trim().min(1).max(640) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const db = await ownerOnly(context.userId);
    const { data: lead } = await db
      .from("sales_leads")
      .select("id, phone, status")
      .eq("id", data.leadId)
      .maybeSingle();
    if (!lead || lead.status === "opted_out") return { ok: false };
    return { ok: await sendSalesText(db, lead, data.body, "sam") };
  });

/** Switches the sales AI on or off for one lead (and clears "Needs you" when switched back on). */
export const setSalesAi = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leadId: z.string().uuid(), on: z.boolean() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const db = await ownerOnly(context.userId);
    const { data: lead } = await db
      .from("sales_leads")
      .select("status")
      .eq("id", data.leadId)
      .maybeSingle();
    if (!lead) return { ok: false };
    const { error } = await db
      .from("sales_leads")
      .update({
        ai_on: data.on && lead.status !== "opted_out",
        ...(data.on && lead.status === "handover" ? { status: "replied" } : {}),
        ...(data.on ? {} : { ai_due_at: null }),
      })
      .eq("id", data.leadId);
    return { ok: !error };
  });

/** Takes a lead off the list. */
export const deleteSalesLead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ leadId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const db = await ownerOnly(context.userId);
    const { error } = await db.from("sales_leads").delete().eq("id", data.leadId);
    return { ok: !error };
  });

export type WaitingCustomer = {
  userId: string;
  name: string;
  mobile: string;
  paidAt: string;
  status: string;
  error: string | null;
};

/** Paid sign-ups still without a Bookaah number, with why (the owner's view). */
export const customersWaiting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WaitingCustomer[]> => {
    const db = await ownerOnly(context.userId);
    const { data: accounts } = await db
      .from("accounts")
      .select("user_id, signup_paid_at, number_status, number_error")
      .not("signup_paid_at", "is", null)
      .is("bookaah_number", null)
      .order("signup_paid_at");
    if (!accounts?.length) return [];
    const { data: profiles } = await db
      .from("profiles")
      .select("id, working_name, primary_mobile")
      .in(
        "id",
        accounts.map((a) => a.user_id),
      );
    return accounts.map((a) => {
      const p = profiles?.find((x) => x.id === a.user_id);
      return {
        userId: a.user_id,
        name: p?.working_name ?? "",
        mobile: p?.primary_mobile ?? "",
        paidAt: a.signup_paid_at ?? "",
        status: a.number_status,
        error: a.number_error,
      };
    });
  });

/**
 * The owner orders a paid customer's number by hand (one tap, for one customer): the same order
 * as after payment (claimed first, so never twice), then the welcome text from her number and the
 * "your number is ready" text from the sales number.
 */
export const issueNumberFor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ status: string; number: string | null }> => {
    const db = await ownerOnly(context.userId);
    const { data: account } = await db
      .from("accounts")
      .select("signup_paid_at, bookaah_number")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (!account?.signup_paid_at) return { status: "unpaid", number: null };
    if (account.bookaah_number) return { status: "active", number: account.bookaah_number };
    const { orderNumberFor } = await import("./number.server");
    const result = await orderNumberFor(data.userId);
    if (result.status === "active") {
      const { numberIssued } = await import("./payments.server");
      await numberIssued(db, data.userId);
    }
    return result;
  });

export type SalesReportRow = {
  userId: string;
  assistantName: string;
  hasProfileLink: boolean;
  mobile: string;
  name: string;
  registeredAt: string;
  setupAt: string | null;
  paidAt: string | null;
  number: string | null;
  numberStatus: string;
  credits: number;
  /** Her sales lead's code, if she came from our texts. */
  leadCode: string | null;
};

/** Everyone who has registered: set up or not, paid or not, and the number issued (owner's request). */
export const salesReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SalesReportRow[]> => {
    const db = await ownerOnly(context.userId);
    const [{ data: profiles }, { data: accounts }, { data: leads }] = await Promise.all([
      db
        .from("profiles")
        .select(
          "id, primary_mobile, working_name, assistant_name, personal_link, created_at, setup_done_at",
        )
        .order("created_at", { ascending: false })
        .limit(5000),
      db
        .from("accounts")
        .select("user_id, signup_paid_at, bookaah_number, number_status, credits")
        .limit(5000),
      // Leads made automatically for texts to registered people don't count as "from our texts".
      db
        .from("sales_leads")
        .select("user_id, code")
        .not("user_id", "is", null)
        .not("source", "in", '("Registered on Bookaah","Bookaah customer")')
        .limit(5000),
    ]);
    return (profiles ?? []).map((p) => {
      const a = accounts?.find((x) => x.user_id === p.id);
      return {
        userId: p.id,
        assistantName: p.assistant_name,
        hasProfileLink: p.personal_link.trim() !== "",
        mobile: p.primary_mobile ?? "",
        name: p.working_name,
        registeredAt: p.created_at,
        setupAt: p.setup_done_at,
        paidAt: a?.signup_paid_at ?? null,
        number: a?.bookaah_number ?? null,
        numberStatus: a?.number_status ?? "none",
        credits: a?.credits ?? 0,
        leadCode: leads?.find((l) => l.user_id === p.id)?.code ?? null,
      };
    });
  });

/**
 * The owner texts a customer from her own Bookaah number, as her assistant (owner's request,
 * 14 Dec 2026). It goes through her Me conversation like her assistant's other texts to her, so it
 * shows in Bookaah and uses her credits (1 for a single text).
 */
export const textAsAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ userId: z.string().uuid(), body: z.string().trim().min(2).max(480) }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ sent: boolean; reason?: string }> => {
    const db = await ownerOnly(context.userId);
    const { data: profile } = await db
      .from("profiles")
      .select("id, primary_mobile")
      .eq("id", data.userId)
      .maybeSingle();
    if (!profile?.primary_mobile) return { sent: false, reason: "no mobile" };
    const { textHer } = await import("./me.server");
    const result = await textHer(
      db,
      { id: profile.id, primary_mobile: profile.primary_mobile },
      data.body,
      { sender: "ai" },
    );
    if (!result) return { sent: false, reason: "no number or not saved" };
    return result.status === "sent"
      ? { sent: true }
      : { sent: false, reason: result.reason ?? "failed" };
  });

/** Sends a test email to info@bookaah.com, to check the sign-up and payment emails can go. */
export const testOwnerEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ sent: boolean }> => {
    await ownerOnly(context.userId);
    const { emailOwner } = await import("./owner-email.server");
    const sent = await emailOwner({
      subject: "Test: Bookaah sign-up emails are working",
      text: "This is a test from the Sales area. From now on you'll get an email here when someone new puts their mobile into Bookaah, and another when they pay the sign-up.",
    });
    return { sent };
  });

/** Texts the owner's own mobile each trial message, from the sales number, to see them on a phone. */
export const textMeTrialMessages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ sent: number; total: number }> => {
    const db = await ownerOnly(context.userId);
    const { data } = await db
      .from("profiles")
      .select("primary_mobile")
      .eq("id", context.userId)
      .maybeSingle();
    const to = data?.primary_mobile;
    if (!to) return { sent: 0, total: TRIAL_MESSAGES.length };
    let sent = 0;
    for (const m of TRIAL_MESSAGES) {
      if (await textFromSalesNumber(to, m.text, crypto.randomUUID())) sent += 1;
    }
    return { sent, total: TRIAL_MESSAGES.length };
  });

/**
 * Links the signed-in person to the lead whose personal link she opened (the code the /j/ page
 * left on her phone), so a sign-up on a different number still counts for that text.
 */
export const claimLeadCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ code: z.string().regex(/^\d{4}[a-z]{0,2}$/) }).parse(d))
  .handler(async ({ data, context }): Promise<{ linked: boolean }> => {
    const db = await admin();
    const { data: rows } = await db
      .from("sales_leads")
      .update({ user_id: context.userId })
      .eq("code", data.code)
      .is("user_id", null)
      .select("id");
    if (rows?.length) {
      const { refreshSignUps } = await import("./sales.server");
      await refreshSignUps(db);
    }
    return { linked: Boolean(rows?.length) };
  });
