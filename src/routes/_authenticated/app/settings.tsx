import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";

import { AiSection } from "@/components/app/ai-section";
import { DepositSection } from "@/components/app/deposit-section";
import { LegalLinks } from "@/components/app/legal-links";
import { NotificationsSection } from "@/components/app/notifications-section";
import {
  AssistantPhoneSection,
  BaseSection,
  LinkSection,
  NamesSection,
  SafetySection,
  ToneSection,
} from "@/components/app/sections";
import { areaCls, Btn, Field, inputCls, PageTitle, ToggleRow } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { asJson, useAccount, useProfile, useSave, type Profile } from "@/hooks/use-app-data";
import { useSignOut } from "@/hooks/use-sign-out";
import { useStartTour } from "@/hooks/use-tour";
import {
  MAX_CUSTOM_TEMPLATES,
  NOTIFICATION_FIELDS,
  parseCustomTemplates,
  notificationsPaused,
  parseNotifications,
  withNotifications,
  parseTemplates,
  TEMPLATE_FIELDS,
  type CustomTemplate,
} from "@/lib/app-types";
import { formatPhone } from "@/lib/phone";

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
      <Group title="Where you’re based" hint="Your state and city. Tours go in the Calendar.">
        <BaseSection profile={profile} />
      </Group>
      <Group title="Tone of voice" hint="How your assistant texts clients.">
        <ToneSection profile={profile} />
      </Group>
      <Group
        title="Try your assistant"
        hint="See how it would reply to a client while you’re not working. Nothing is sent."
      >
        <AiSection />
      </Group>
      <Group
        title="Text your assistant"
        hint="From your own phone: check bookings, change your calendar, text clients."
      >
        <AssistantPhoneSection profile={profile} bookaahNumber={account?.bookaah_number ?? null} />
      </Group>
      <Group
        title="Notifications and alerts"
        hint="Pop-ups on this phone, and what we tell you about."
      >
        <NotificationsSection profile={profile} />
        <Field
          label="Your mobile"
          hint="You sign in with this number. When notifications are off, alerts come here as texts instead. You can also text your Bookaah number from it to tell your assistant what to do."
        >
          <p className="text-[18px] font-extrabold text-(--bk-plum)">
            {profile.primary_mobile ? formatPhone(profile.primary_mobile) : "Not set"}
          </p>
        </Field>
        <Alerts profile={profile} />
      </Group>
      <Group title="Message templates" hint="The set texts your assistant sends, and your own.">
        <Templates profile={profile} />
      </Group>
      <Group title="Deposits" hint="Your PayID, and which bookings need a deposit first.">
        <DepositSection profile={profile} />
      </Group>
      <Group title="After a booking" hint="What your assistant does once a time is locked in.">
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
      <LegalLinks />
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
      hint="Off: once a client books, your assistant stops replying to them and you take over. Reminders and the confirmation text still send."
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

function Alerts({ profile }: { profile: Profile }) {
  const save = useSave();
  const values = parseNotifications(profile.notifications);
  const paused = notificationsPaused(profile.notifications);
  return (
    <div className="flex flex-col">
      <ToggleRow
        label="Notifications"
        hint={
          paused
            ? "Off for now: no notifications and no number on the Bookaah icon. Bookings your assistant makes still come to your mobile as a text."
            : "Switch off to stop all notifications, e.g. while you’re not working. Bookings your assistant makes still come to your mobile as a text."
        }
      >
        <Switch
          aria-label="Notifications"
          checked={!paused}
          onCheckedChange={(v) =>
            void save(
              supabase
                .from("profiles")
                .update({
                  notifications: asJson(withNotifications(profile.notifications, { paused: !v })),
                })
                .eq("id", profile.id),
              ["profile"],
            )
          }
        />
      </ToggleRow>
      <span className="text-[16px] font-extrabold text-(--bk-plum)">Tell me about</span>
      {NOTIFICATION_FIELDS.map((f) => (
        <ToggleRow key={f.key} label={f.label}>
          <Switch
            aria-label={f.label}
            checked={values[f.key]}
            onCheckedChange={(v) =>
              void save(
                supabase
                  .from("profiles")
                  .update({
                    notifications: asJson(withNotifications(profile.notifications, { [f.key]: v })),
                  })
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
  const [own, setOwn] = useState<CustomTemplate[]>(() => parseCustomTemplates(profile.templates));
  const change = (id: string, patch: Partial<CustomTemplate>) =>
    setOwn(own.map((t) => (t.id === id ? { ...t, ...patch } : t)));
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
      <div className="flex flex-col gap-1 pt-2">
        <span className="text-[18px] font-black text-(--bk-plum)">Your own templates</span>
        <span className="text-[14px] leading-snug text-(--bk-muted)">
          Name them and write them once. Add any of them to a text from the Add menu under every
          message box.
        </span>
      </div>
      {own.map((t, i) => (
        <div key={t.id} className="flex flex-col gap-2 rounded-2xl border border-(--bk-border) p-3">
          <Field label="Name">
            <input
              className={inputCls}
              value={t.name}
              maxLength={40}
              placeholder="e.g. Directions"
              aria-label={`Template ${i + 1} name`}
              onChange={(e) => change(t.id, { name: e.target.value })}
            />
          </Field>
          <Field label="Message" hint={`${t.text.length}/160`}>
            <textarea
              className={areaCls}
              rows={3}
              maxLength={480}
              value={t.text}
              aria-label={`Template ${i + 1} message`}
              onChange={(e) => change(t.id, { text: e.target.value })}
            />
          </Field>
          <Btn size="sm" variant="outline" onClick={() => setOwn(own.filter((x) => x.id !== t.id))}>
            Remove
          </Btn>
        </div>
      ))}
      {own.length < MAX_CUSTOM_TEMPLATES ? (
        <Btn
          variant="soft"
          onClick={() =>
            setOwn([...own, { id: `t${Date.now().toString(36)}`, name: "", text: "" }])
          }
        >
          Add a template
        </Btn>
      ) : null}
      <Btn
        onClick={() =>
          void save(
            supabase
              .from("profiles")
              .update({
                templates: asJson({
                  ...values,
                  custom: own
                    .filter((t) => t.name.trim() || t.text.trim())
                    .map((t) => ({ id: t.id, name: t.name.trim(), text: t.text.trim() })),
                }),
              })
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
