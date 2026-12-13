import { useState } from "react";

import { Btn, ToggleRow } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useBilling, usePayments, useSave, useStartCheckout } from "@/hooks/use-app-data";
import type { Tables } from "@/integrations/supabase/types";
import { formatPhone } from "@/lib/phone";
import {
  AUTO_TOPUP_RULE,
  count,
  dollars,
  PACK_CREDITS,
  PAYMENT_TERMS,
  paymentLine,
  SIGNUP_CENTS,
  SIGNUP_CREDITS,
  TOPUP_CENTS,
} from "@/lib/payments";

type Profile = Tables<"profiles">;
type Account = Tables<"accounts">;

/** Settings › Billing: number and credits, the saved card, auto top-up, Top up and past payments. */
export function BillingSection({
  profile,
  account,
}: {
  profile: Profile;
  account: Account | null | undefined;
}) {
  const { data: billing } = useBilling();
  const { data: payments } = usePayments();
  const startCheckout = useStartCheckout();
  const save = useSave();
  const [paying, setPaying] = useState(false);
  const on = Boolean(billing?.on);
  const mustPay = on && !account?.bookaah_number && !account?.signup_paid_at;

  const pay = (kind: "signup" | "topup") => {
    setPaying(true);
    void startCheckout(kind).finally(() => setPaying(false));
  };

  return (
    <>
      <p className="text-[17px] font-extrabold text-(--bk-plum)">
        {account?.bookaah_number
          ? `${formatPhone(account.bookaah_number)} · ${account.credits} credits`
          : "No number yet"}
      </p>
      {billing?.test ? (
        <p className="rounded-xl bg-(--bk-orange-deep) px-3 py-2 text-[14px] font-extrabold text-(--bk-white)">
          Test payments: no real money is taken.
        </p>
      ) : null}
      <p className="text-[15px] leading-snug text-(--bk-text)">
        {dollars(SIGNUP_CENTS)} to start: {count(SIGNUP_CREDITS)} messages and your number free.
        Then {dollars(TOPUP_CENTS)} for another {count(PACK_CREDITS)} messages and a fresh 7 days.{" "}
        {PAYMENT_TERMS}
      </p>
      {account?.card_label ? (
        <p className="text-[15px] font-bold text-(--bk-plum)">Saved card: {account.card_label}</p>
      ) : null}
      <ToggleRow
        label="Auto top-up"
        hint={
          account?.card_label
            ? AUTO_TOPUP_RULE
            : `${AUTO_TOPUP_RULE} Your card is saved the first time you pay.`
        }
      >
        <Switch
          aria-label="Auto top-up"
          checked={profile.auto_topup}
          onCheckedChange={(v) =>
            void save(
              supabase.from("profiles").update({ auto_topup: v }).eq("id", profile.id),
              ["profile"],
              v ? "Auto top-up on" : "Auto top-up off",
            )
          }
        />
      </ToggleRow>
      {account?.auto_topup_failed_at && profile.auto_topup ? (
        <p className="rounded-xl bg-(--bk-red-soft) px-3 py-2 text-[14px] leading-snug font-bold text-(--bk-red-deep)">
          Your last auto top-up didn’t go through. Tap Top up to pay, and your card is saved again.
        </p>
      ) : null}
      {mustPay ? (
        <Btn disabled={paying} onClick={() => pay("signup")}>
          {paying ? "Opening payment…" : `Pay ${dollars(SIGNUP_CENTS)} and get my number`}
        </Btn>
      ) : (
        <Btn
          disabled={paying || (!account?.bookaah_number && !account?.signup_paid_at)}
          onClick={() => pay("topup")}
        >
          {paying ? "Opening payment…" : `Top up ${dollars(TOPUP_CENTS)}`}
        </Btn>
      )}
      {payments && payments.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="text-[15px] font-extrabold text-(--bk-plum)">Payments</p>
          <ul className="flex flex-col rounded-2xl border border-(--bk-hairline)">
            {payments.map((p) => (
              <li
                key={p.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b border-(--bk-hairline) px-3 py-2 text-[14px] last:border-0"
              >
                <span className="truncate text-(--bk-text)">{paymentLine(p)}</span>
                <span className="text-(--bk-muted)">
                  {new Date(p.paid_at ?? p.created_at).toLocaleDateString("en-AU", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}
