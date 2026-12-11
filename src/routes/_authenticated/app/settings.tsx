import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";

import { LinkSection, NamesSection, SafetySection, ToneSection } from "@/components/app/sections";
import { areaCls, Btn, Field, inputCls, PageTitle, ToggleRow } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { asJson, useAccount, useProfile, useSave, type Profile } from "@/hooks/use-app-data";
import { useSignOut } from "@/hooks/use-sign-out";
import { useStartTour } from "@/hooks/use-tour";
import {
  NOTIFICATION_FIELDS,
  parseNotifications,
  parseTemplates,
  TEMPLATE_FIELDS,
} from "@/lib/app-types";
import { formatPhone, normaliseAuMobile } from "@/lib/phone";

export const Route = createFileRoute("/_authenticated/app/settings")({
  head: () => ({ meta: [{ title: "Settings — Bookaah" }] }),
  component: SettingsScreen,
});

function Group({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <details className="group rounded-3xl border border-(--bk-border) bg-(--bk-white)">
      <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-col">
          <span className="text-[19px] font-black text-(--bk-plum)">{title}</span>
          <span className="text-[15px] leading-snug text-(--bk-muted)">{hint}</span>
        </span>
        <ChevronDown
          className="size-5 text-(--bk-muted) transition group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="flex flex-col gap-4 border-t border-(--bk-hairline) p-4">{children}</div>
    </details>
  );
}

function SettingsScreen() {
  const { data: profile } = useProfile();
  const { data: account } = useAccount();
  const signOut = useSignOut();
  const startTour = useStartTour();
  if (!profile) return <p className="text-(--bk-muted)">Loading…</p>;
  return (
    <>
      <PageTitle title="Settings" />
      <Group title="Names" hint="Your working name and your assistant’s name.">
        <NamesSection profile={profile} />
        <Flag
          profile={profile}
          field="signature_on"
          label="Signature"
          hint="Adds your working name to the end of each text. It counts towards the length."
        />
      </Group>
      <Group title="Tone of voice" hint="How your AI texts.">
        <ToneSection profile={profile} />
      </Group>
      <Group title="Your mobile and alerts" hint="Where we text you, and what about.">
        <Mobile
          profile={profile}
          field="primary_mobile"
          label="Primary mobile"
          hint="Booking alerts and credit warnings go here. You can also text your Bookaah number from it to tell your assistant what to do."
          required
        />
        <Alerts profile={profile} />
      </Group>
      <Group title="Message templates" hint="The set texts your AI sends for you.">
        <Templates profile={profile} />
      </Group>
      <Group title="After a booking" hint="What your AI does once a time is locked in.">
        <KeepAiOn profile={profile} />
      </Group>
      <Group title="I’m Safe" hint="Off unless you switch it on. Check-ins for outcalls.">
        <SafetySection profile={profile} />
      </Group>
      <Group
        title="Profile link"
        hint="Your assistant uses it to reply, and sends it to clients who ask."
      >
        <LinkSection profile={profile} />
      </Group>
      <Group title="Billing" hint="Your number, credits and top-ups.">
        <p className="text-[17px] font-extrabold text-(--bk-plum)">
          {account?.bookaah_number
            ? `${formatPhone(account.bookaah_number)} · ${account.credits} credits`
            : "No number yet"}
        </p>
        <p className="text-[15px] leading-snug text-(--bk-text)">
          $100 a week for 1,000 credits or 7 days, whichever ends first. A $100 top-up adds 1,000
          credits and restarts the 7 days. Unused credits expire after 7 days. Reminders sent when
          you’re out of credits are taken from your next top-up. Prices in AUD, including GST.
        </p>
        <Flag
          profile={profile}
          field="auto_topup"
          label="Auto top-up"
          hint="Tops up for you when credits or days run out."
        />
        <Btn onClick={() => toast("Top-ups aren’t switched on yet.")}>Top up</Btn>
      </Group>
      <Btn variant="outline" onClick={startTour}>
        Show me around again
      </Btn>
      <Btn variant="outline" onClick={() => void signOut()}>
        Sign out
      </Btn>
    </>
  );
}

function flagPatch(field: "signature_on" | "auto_topup", v: boolean) {
  const patch: TablesUpdate<"profiles"> = {};
  patch[field] = v;
  return patch;
}

/**
 * By default the AI stops replying to a client once they've booked, and the provider takes over.
 * This switch keeps it replying instead.
 */
function KeepAiOn({ profile }: { profile: Profile }) {
  const save = useSave();
  return (
    <ToggleRow
      label="Keep AI replying after a booking"
      hint="Off: once a client books, your AI stops replying to them and you take over. Reminders and the confirmation text still send."
    >
      <Switch
        aria-label="Keep AI replying after a booking"
        checked={!profile.ai_stops_after_booking}
        onCheckedChange={(v) =>
          void save(
            supabase.from("profiles").update({ ai_stops_after_booking: !v }).eq("id", profile.id),
            ["profile"],
          )
        }
      />
    </ToggleRow>
  );
}

function mobilePatch(field: "primary_mobile", v: string) {
  const patch: TablesUpdate<"profiles"> = {};
  patch[field] = v;
  return patch;
}

function Flag({
  profile,
  field,
  label,
  hint,
}: {
  profile: Profile;
  field: "signature_on" | "auto_topup";
  label: string;
  hint: string;
}) {
  const save = useSave();
  return (
    <ToggleRow label={label} hint={hint}>
      <Switch
        aria-label={label}
        checked={profile[field]}
        onCheckedChange={(v) =>
          void save(supabase.from("profiles").update(flagPatch(field, v)).eq("id", profile.id), [
            "profile",
          ])
        }
      />
    </ToggleRow>
  );
}

function Mobile({
  profile,
  field,
  label,
  hint,
  required,
}: {
  profile: Profile;
  field: "primary_mobile";
  label: string;
  hint: string;
  required?: boolean;
}) {
  const save = useSave();
  const [value, setValue] = useState(profile[field] ? formatPhone(profile[field]) : "");
  return (
    <Field label={label} hint={hint}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input
          className={inputCls}
          type="tel"
          inputMode="tel"
          placeholder="04xx xxx xxx"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <Btn
          size="md"
          variant="soft"
          className="h-12"
          onClick={() => {
            const phone = value.trim() ? normaliseAuMobile(value) : "";
            if (phone === null || (required && !phone))
              return void toast.error("That mobile number doesn’t look right.");
            void save(
              supabase.from("profiles").update(mobilePatch(field, phone)).eq("id", profile.id),
              ["profile"],
              "Saved",
            );
          }}
        >
          Save
        </Btn>
      </div>
    </Field>
  );
}

function Alerts({ profile }: { profile: Profile }) {
  const save = useSave();
  const values = parseNotifications(profile.notifications);
  return (
    <div className="flex flex-col">
      {NOTIFICATION_FIELDS.map((f) => (
        <ToggleRow key={f.key} label={f.label}>
          <Switch
            aria-label={f.label}
            checked={values[f.key]}
            onCheckedChange={(v) =>
              void save(
                supabase
                  .from("profiles")
                  .update({ notifications: asJson({ ...values, [f.key]: v }) })
                  .eq("id", profile.id),
                ["profile"],
              )
            }
          />
        </ToggleRow>
      ))}
    </div>
  );
}

function Templates({ profile }: { profile: Profile }) {
  const save = useSave();
  const [values, setValues] = useState(() => parseTemplates(profile.templates));
  return (
    <>
      {TEMPLATE_FIELDS.map((f) => (
        <Field key={f.key} label={f.label} hint={`${f.hint} ${values[f.key].length}/160`}>
          <textarea
            className={areaCls}
            rows={2}
            maxLength={320}
            value={values[f.key]}
            onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
          />
        </Field>
      ))}
      <Btn
        onClick={() =>
          void save(
            supabase
              .from("profiles")
              .update({ templates: asJson(values) })
              .eq("id", profile.id),
            ["profile"],
            "Saved",
          )
        }
      >
        Save templates
      </Btn>
    </>
  );
}
