import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { toast } from "sonner";

import { Btn, Choice, ToggleRow } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useBilling, usePayments, useSave, useStartCheckout } from "@/hooks/use-app-data";
import type { Tables } from "@/integrations/supabase/types";
import { formatPhone } from "@/lib/phone";
import { REFERRAL_CREDITS, referralLink } from "@/lib/referrals";
import { myReferralCode } from "@/lib/referrals.functions";
import {
  autoTopupRule,
  count,
  dollars,
  isPackId,
  PACKS,
  PACKS_LINE,
  packOf,
  PAYMENT_TERMS,
  paymentLine,
  perMessage,
  SIGNUP_CENTS,
  SIGNUP_CREDITS,
  type PackId,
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

  const pay = (kind: "signup" | "topup", pack?: PackId) => {
    setPaying(true);
    void startCheckout(kind, pack).finally(() => setPaying(false));
  };
  const autoPack = packOf(profile.auto_topup_pack);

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
        Then top up any time: {PACKS_LINE} messages. {PAYMENT_TERMS}
      </p>
      {account?.card_label ? (
        <p className="text-[15px] font-bold text-(--bk-plum)">Saved card: {account.card_label}</p>
      ) : null}
      <ToggleRow
        label="Auto top-up"
        hint={
          account?.card_label
            ? autoTopupRule(autoPack)
            : `${autoTopupRule(autoPack)} Your card is saved the first time you pay.`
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
      {profile.auto_topup ? (
        <div className="flex flex-col gap-2">
          <p className="text-[15px] font-bold text-(--bk-plum)">Auto top-up buys</p>
          <Choice
            value={autoPack.id}
            onChange={(v) =>
              isPackId(v) &&
              void save(
                supabase.from("profiles").update({ auto_topup_pack: v }).eq("id", profile.id),
                ["profile"],
                `Auto top-up: ${dollars(packOf(v).cents)}`,
              )
            }
            options={PACKS.map((p) => ({
              value: p.id,
              label: `${dollars(p.cents)} · ${count(p.credits)}`,
            }))}
          />
        </div>
      ) : null}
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
        <div className="flex flex-col gap-2">
          <p className="text-[15px] font-bold text-(--bk-plum)">Top up</p>
          {PACKS.map((p, i) => (
            <Btn
              key={p.id}
              variant={i === 0 ? "primary" : "outline"}
              disabled={paying || (!account?.bookaah_number && !account?.signup_paid_at)}
              onClick={() => pay("topup", p.id)}
            >
              {paying
                ? "Opening payment…"
                : `${dollars(p.cents)} · ${count(p.credits)} messages · ${perMessage(p)} each`}
            </Btn>
          ))}
        </div>
      )}
      {account?.bookaah_number ? <InviteFriend /> : null}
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

/** Her invite link: a friend who joins from it gets her free messages (owner's request). */
function InviteFriend() {
  const getCode = useServerFn(myReferralCode);
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => {
    getCode()
      .then((r) => setCode(r.code))
      .catch(() => undefined);
  }, [getCode]);
  if (!code) return null;
  const link = `https://${referralLink(code)}`;
  const share = async () => {
    const text = `I use Bookaah to book my clients by text. Have a look: ${link}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(link);
        toast("Link copied");
      }
    } catch {
      // She closed the share sheet.
    }
  };
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-(--bk-tint) p-3">
      <p className="text-[15px] font-extrabold text-(--bk-plum)">Invite a friend</p>
      <p className="text-[15px] leading-snug text-(--bk-text)">
        Get {REFERRAL_CREDITS} free messages when someone joins from your link:{" "}
        <span className="font-bold">{referralLink(code)}</span>
      </p>
      <Btn size="md" variant="soft" onClick={() => void share()}>
        Share my link
      </Btn>
    </div>
  );
}
