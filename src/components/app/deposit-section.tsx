import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { asJson, useSave, type Profile } from "@/hooks/use-app-data";
import {
  parseDepositRules,
  ruleLabel,
  type DepositApplies,
  type DepositRule,
} from "@/lib/deposits";
import type { Colour } from "@/lib/traffic-light";
import { Btn, Choice, Field, inputCls } from "./ui";

const APPLIES: { value: DepositApplies; label: string }[] = [
  { value: "all", label: "Every booking" },
  { value: "outcall", label: "Outcalls" },
  { value: "over", label: "Over a price" },
  { value: "colour", label: "Clients by colour" },
];
const COLOURS: { value: Colour; label: string }[] = [
  { value: "red", label: "Red" },
  { value: "orange", label: "Orange" },
  { value: "grey", label: "Grey (new)" },
];

const newRule = (): DepositRule => ({
  id: `d${Date.now().toString(36)}`,
  applies: "colour",
  colour: "red",
  over_cents: 50000,
  amount_type: "dollar",
  amount: 5000,
});

/**
 * Settings › Deposits: her PayID and which bookings need a deposit. Her assistant texts the PayID
 * and holds the booking; when the client says it's paid, she checks her bank and accepts.
 */
export function DepositSection({ profile }: { profile: Profile }) {
  const save = useSave();
  const [payid, setPayid] = useState(profile.payid);
  const [name, setName] = useState(profile.payid_name);
  const [rules, setRules] = useState<DepositRule[]>(() => parseDepositRules(profile.deposit_rules));
  const change = (id: string, patch: Partial<DepositRule>) =>
    setRules(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  function submit() {
    if (rules.length && !payid.trim())
      return void toast.error("Add your PayID so clients know where to pay.");
    void save(
      supabase
        .from("profiles")
        .update({
          payid: payid.trim().slice(0, 80),
          payid_name: name.trim().slice(0, 60),
          deposit_rules: asJson(rules.filter((r) => r.amount > 0)),
        })
        .eq("id", profile.id),
      ["profile"],
      "Saved",
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-[16px] leading-snug text-(--bk-text)">
        When a booking matches a rule, your assistant texts the client your PayID and holds the
        booking. When they say it’s paid, you check your bank and reply ACCEPT. Bookaah never
        touches the money.
      </p>
      <Field label="Your PayID" hint="Your mobile, email or ABN registered for PayID.">
        <input
          className={inputCls}
          value={payid}
          maxLength={80}
          onChange={(e) => setPayid(e.target.value)}
        />
      </Field>
      <Field
        label="Name on your PayID (optional)"
        hint="So clients know they’ve got the right account."
      >
        <input
          className={inputCls}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      {rules.map((r) => (
        <div key={r.id} className="flex flex-col gap-3 rounded-2xl border border-(--bk-border) p-3">
          <span className="text-[16px] font-black text-(--bk-plum)">{ruleLabel(r)}</span>
          <Field label="Which bookings">
            <Choice
              value={r.applies}
              onChange={(v) => change(r.id, { applies: v })}
              options={APPLIES}
            />
          </Field>
          {r.applies === "colour" ? (
            <Field label="Clients coloured">
              <Choice
                value={r.colour}
                onChange={(v) => change(r.id, { colour: v })}
                options={COLOURS}
              />
            </Field>
          ) : null}
          {r.applies === "over" ? (
            <Field label="Bookings over ($)">
              <input
                className={inputCls}
                inputMode="numeric"
                value={String(Math.round(r.over_cents / 100))}
                onChange={(e) =>
                  change(r.id, {
                    over_cents: (Number(e.target.value.replace(/\D/g, "")) || 0) * 100,
                  })
                }
              />
            </Field>
          ) : null}
          <Field label="Deposit">
            <Choice
              value={r.amount_type}
              onChange={(v) =>
                change(r.id, { amount_type: v, amount: v === "percent" ? 20 : 5000 })
              }
              options={[
                { value: "dollar", label: "$ amount" },
                { value: "percent", label: "% of booking" },
              ]}
            />
          </Field>
          <Field label={r.amount_type === "percent" ? "Percent" : "Amount ($)"}>
            <input
              className={inputCls}
              inputMode="numeric"
              value={String(r.amount_type === "percent" ? r.amount : Math.round(r.amount / 100))}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, "")) || 0;
                change(r.id, { amount: r.amount_type === "percent" ? Math.min(n, 100) : n * 100 });
              }}
            />
          </Field>
          <Btn
            size="sm"
            variant="outline"
            onClick={() => setRules(rules.filter((x) => x.id !== r.id))}
          >
            Remove rule
          </Btn>
        </div>
      ))}
      {rules.length < 10 ? (
        <Btn variant="soft" onClick={() => setRules([...rules, newRule()])}>
          Add a deposit rule
        </Btn>
      ) : null}
      <Btn onClick={submit}>Save deposits</Btn>
    </div>
  );
}
