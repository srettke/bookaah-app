import { useState } from "react";

import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { asJson, useSave, type Profile } from "@/hooks/use-app-data";
import {
  DAY_NAMES,
  parseExamples,
  parseHours,
  parseTone,
  stripPhoneNumbers,
  type ToneExample,
} from "@/lib/app-types";
import { normaliseAuMobile, formatPhone } from "@/lib/phone";
import { pinHash, validPin } from "@/lib/owner-assistant";
import { AU_STATES, isAuState } from "@/lib/service-list";
import { toast } from "sonner";
import { areaCls, Btn, Choice, Field, inputCls, ToggleRow } from "./ui";

interface SectionProps {
  profile: Profile;
  onDone?: () => void;
  cta?: string;
}

function useProfileSave(profile: Profile, onDone?: () => void) {
  const save = useSave();
  const [busy, setBusy] = useState(false);
  return {
    busy,
    submit: async (patch: Partial<Profile>) => {
      setBusy(true);
      const ok = await save(
        supabase.from("profiles").update(patch).eq("id", profile.id),
        ["profile"],
        onDone ? undefined : "Saved",
      );
      setBusy(false);
      if (ok) onDone?.();
    },
  };
}

export function NamesSection({ profile, onDone, cta = "Save" }: SectionProps) {
  const [working, setWorking] = useState(profile.working_name);
  const [assistant, setAssistant] = useState(profile.assistant_name);
  const { busy, submit } = useProfileSave(profile, onDone);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!working.trim()) return void toast.error("Add your working name to carry on.");
        void submit({
          working_name: working.trim().slice(0, 40),
          assistant_name: assistant.trim().slice(0, 40),
        });
      }}
    >
      <Field label="Working name" hint="The name you go by. Clients see this.">
        <input
          className={inputCls}
          value={working}
          maxLength={40}
          onChange={(e) => setWorking(e.target.value)}
          placeholder="e.g. Sarah"
        />
      </Field>
      <Field
        label="Your assistant’s name (optional)"
        hint="What your assistant calls herself when you text her, and if a client asks who handles your bookings."
      >
        <input
          className={inputCls}
          value={assistant}
          maxLength={40}
          onChange={(e) => setAssistant(e.target.value)}
          placeholder="e.g. Jess"
        />
      </Field>
      <Btn type="submit" disabled={busy}>
        {cta}
      </Btn>
    </form>
  );
}

/**
 * Settings › Text your assistant (scope 7): texting her Bookaah number from her own phone, and the
 * 4-digit PIN group texts and cancelling more than one booking need by text. The PIN is kept
 * hashed.
 */
export function AssistantPhoneSection({
  profile,
  bookaahNumber,
}: SectionProps & { bookaahNumber: string | null }) {
  const [pin, setPin] = useState("");
  const { busy, submit } = useProfileSave(profile);
  const set = profile.assistant_pin_hash !== "";
  const assistant = profile.assistant_name.trim() || "your assistant";
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!validPin(pin)) return void toast.error("Your PIN is 4 numbers.");
        void (async () => {
          await submit({ assistant_pin_hash: await pinHash(profile.id, pin) });
          setPin("");
        })();
      }}
    >
      <p className="text-[16px] leading-snug text-(--bk-text)">
        Text {bookaahNumber ? formatPhone(bookaahNumber) : "your Bookaah number"} from{" "}
        {profile.primary_mobile ? formatPhone(profile.primary_mobile) : "your mobile"} and{" "}
        {assistant} answers, even while it’s off for clients. Try “What’s my next booking?”, “I’m
        off tomorrow” or “Text everyone I’ve seen in Perth that I’m working today”. It tells you
        what it’s done, and you can reply UNDO to put it back.
      </p>
      <Field
        label={set ? "Change your PIN" : "Set a 4-digit PIN"}
        hint="Needed by text before your assistant sends a group text or cancels more than one booking, because a phone number can be faked."
      >
        <input
          className={inputCls}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          inputMode="numeric"
          autoComplete="off"
          type="password"
          maxLength={4}
          placeholder={set ? "••••" : "4 numbers"}
          aria-label={set ? "New PIN" : "PIN"}
        />
      </Field>
      {set ? <p className="text-[14px] font-bold text-(--bk-muted)">Your PIN is set.</p> : null}
      <Btn type="submit" disabled={busy || pin.length !== 4}>
        {set ? "Change PIN" : "Save PIN"}
      </Btn>
    </form>
  );
}

export function ToneSection({ profile, onDone, cta = "Save" }: SectionProps) {
  const [mode, setMode] = useState<"describe" | "examples">(
    profile.tone_mode === "examples" ? "examples" : "describe",
  );
  const [style, setStyle] = useState(() => parseTone(profile.tone_style));
  const [examples, setExamples] = useState<ToneExample[]>(() => {
    const saved = parseExamples(profile.tone_examples);
    return Array.from({ length: 5 }, (_, i) => saved[i] ?? { client: "", reply: "" });
  });
  const { busy, submit } = useProfileSave(profile, onDone);

  const setExample = (i: number, patch: Partial<ToneExample>) =>
    setExamples((list) => list.map((ex, idx) => (idx === i ? { ...ex, ...patch } : ex)));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit({
          tone_mode: mode,
          tone_style: asJson({ ...style, notes: style.notes.slice(0, 600) }),
          tone_examples: asJson(
            examples
              .filter((ex) => ex.client.trim() && ex.reply.trim())
              .map((ex) => ({
                client: stripPhoneNumbers(ex.client.trim()).slice(0, 400),
                reply: stripPhoneNumbers(ex.reply.trim()).slice(0, 400),
              })),
          ),
        });
      }}
    >
      <Choice
        value={mode}
        onChange={setMode}
        options={[
          { value: "describe", label: "Describe my style" },
          { value: "examples", label: "Paste examples" },
        ]}
      />
      {mode === "describe" ? (
        <>
          <Field label="How do you text?">
            <Choice
              value={style.length}
              onChange={(v) => setStyle({ ...style, length: v })}
              options={[
                { value: "short", label: "Short" },
                { value: "chatty", label: "Chatty" },
              ]}
            />
          </Field>
          <Field label="Formal or casual?">
            <Choice
              value={style.formality}
              onChange={(v) => setStyle({ ...style, formality: v })}
              options={[
                { value: "casual", label: "Casual" },
                { value: "formal", label: "Formal" },
              ]}
            />
          </Field>
          <ToggleRow label="Emojis" hint="One emoji cuts a text to 70 characters per credit.">
            <Switch
              checked={style.emojis}
              onCheckedChange={(v) => setStyle({ ...style, emojis: v })}
              aria-label="Emojis"
            />
          </ToggleRow>
          <ToggleRow label="Pet names" hint="Like “hun” or “babe”.">
            <Switch
              checked={style.pet_names}
              onCheckedChange={(v) => setStyle({ ...style, pet_names: v })}
              aria-label="Pet names"
            />
          </ToggleRow>
          <Field
            label="Anything else?"
            hint="In your own words. Words you use, words you never use."
          >
            <textarea
              className={areaCls}
              rows={3}
              maxLength={600}
              value={style.notes}
              onChange={(e) => setStyle({ ...style, notes: e.target.value })}
            />
          </Field>
        </>
      ) : (
        <>
          <p className="text-[15px] leading-snug text-(--bk-muted)">
            Paste about 5 real exchanges. Phone numbers are removed before saving.
          </p>
          {examples.map((ex, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-2xl bg-(--bk-tint) p-3">
              <span className="text-[14px] font-extrabold text-(--bk-muted)">Example {i + 1}</span>
              <input
                className={inputCls}
                aria-label={`Example ${i + 1}: client's message`}
                placeholder="Client’s message"
                maxLength={400}
                value={ex.client}
                onChange={(e) => setExample(i, { client: e.target.value })}
              />
              <input
                className={inputCls}
                aria-label={`Example ${i + 1}: your reply`}
                placeholder="Your reply"
                maxLength={400}
                value={ex.reply}
                onChange={(e) => setExample(i, { reply: e.target.value })}
              />
            </div>
          ))}
        </>
      )}
      <Btn type="submit" disabled={busy}>
        {cta}
      </Btn>
    </form>
  );
}

/** Where she's based: her state (her times follow its time zone) and city. */
export function BaseSection({ profile, onDone, cta = "Save" }: SectionProps) {
  const [state, setState] = useState(profile.home_state ?? "");
  const [city, setCity] = useState(profile.home_city);
  const [where, setWhere] = useState(profile.location_text);
  const { busy, submit } = useProfileSave(profile, onDone);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!isAuState(state)) return void toast.error("Choose your state.");
        if (!city.trim()) return void toast.error("Add your city or suburb.");
        void submit({
          home_state: state,
          home_city: city.trim().slice(0, 60),
          location_text: where.trim().slice(0, 120),
        });
      }}
    >
      <Field
        label="State"
        hint="Your hours, and the times your assistant offers, are in this state’s time. Some services are switched off in some states."
      >
        <Choice
          value={state}
          onChange={setState}
          options={AU_STATES.map((st) => ({ value: st, label: st }))}
        />
      </Field>
      <Field label="City or suburb" hint="Used for your client filters and tours, like Perth.">
        <input
          className={inputCls}
          value={city}
          maxLength={60}
          autoComplete="address-level2"
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Perth"
        />
      </Field>
      <Field
        label="Your usual location, for clients"
        hint="What your assistant tells clients when they ask where you are, in your words: “Perth city”, “a hotel near Crown” or a street name. Never your exact address: that goes in your Arrival template, sent once they confirm."
      >
        <input
          className={inputCls}
          value={where}
          maxLength={120}
          onChange={(e) => setWhere(e.target.value)}
          placeholder="e.g. Perth city, near Elizabeth Quay"
        />
      </Field>
      <p className="rounded-2xl bg-(--bk-lilac) p-3 text-[15px] leading-snug text-(--bk-text)">
        You can change this any time in Settings. Touring? Add the city and dates in the Calendar,
        and your times switch to that state while you’re there.
      </p>
      <Btn type="submit" disabled={busy}>
        {cta}
      </Btn>
    </form>
  );
}

export function HoursSection({ profile, onDone, cta = "Save" }: SectionProps) {
  const [hours, setHours] = useState(() => parseHours(profile.weekly_hours));
  const [buffer, setBuffer] = useState(String(profile.buffer_minutes));
  const { busy, submit } = useProfileSave(profile, onDone);
  const patch = (day: number, p: Partial<(typeof hours)[number]>) =>
    setHours((list) => list.map((d) => (d.day === day ? { ...d, ...p } : d)));
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (hours.some((d) => d.on && d.end <= d.start))
          return void toast.error("Each day needs to finish after it starts.");
        void submit({
          weekly_hours: asJson(hours),
          buffer_minutes: Number(buffer),
        });
      }}
    >
      {hours.map((d) => (
        <div key={d.day} className="flex flex-col gap-2 border-b border-(--bk-hairline) pb-3">
          <ToggleRow label={DAY_NAMES[d.day] ?? ""}>
            <Switch
              checked={d.on}
              onCheckedChange={(v) => patch(d.day, { on: v })}
              aria-label={`Working ${DAY_NAMES[d.day] ?? ""}`}
            />
          </ToggleRow>
          {d.on ? (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                className={inputCls}
                aria-label={`${DAY_NAMES[d.day] ?? ""} start`}
                value={d.start}
                onChange={(e) => patch(d.day, { start: e.target.value })}
              />
              <input
                type="time"
                className={inputCls}
                aria-label={`${DAY_NAMES[d.day] ?? ""} finish`}
                value={d.end}
                onChange={(e) => patch(d.day, { end: e.target.value })}
              />
            </div>
          ) : null}
        </div>
      ))}
      <Field label="Break between bookings" hint="Kept free after each booking.">
        <Choice
          value={buffer}
          onChange={setBuffer}
          options={["0", "15", "30", "60"].map((v) => ({
            value: v,
            label: v === "0" ? "None" : `${v} min`,
          }))}
        />
      </Field>
      <Btn type="submit" disabled={busy}>
        {cta}
      </Btn>
    </form>
  );
}

export function SafetySection({ profile, onDone, cta = "Save" }: SectionProps) {
  const [name, setName] = useState(profile.emergency_name);
  const [mobile, setMobile] = useState(
    profile.emergency_mobile ? formatPhone(profile.emergency_mobile) : "",
  );
  const [on, setOn] = useState(profile.im_safe_on);
  const { busy, submit } = useProfileSave(profile, onDone);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const phone = mobile.trim() ? normaliseAuMobile(mobile) : "";
        if (phone === null) return void toast.error("That mobile number doesn’t look right.");
        if (on && (!phone || !name.trim()))
          return void toast.error("Add your emergency contact to switch I’m Safe on.");
        void submit({
          emergency_name: name.trim().slice(0, 60),
          emergency_mobile: phone,
          im_safe_on: on,
        });
      }}
    >
      <Field label="Emergency contact name">
        <input
          className={inputCls}
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <Field label="Their mobile" hint="They get a one-time text explaining what the alerts mean.">
        <input
          className={inputCls}
          type="tel"
          inputMode="tel"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="04xx xxx xxx"
        />
      </Field>
      <ToggleRow
        label="I’m Safe"
        hint="On outcalls, tap I’m Safe within 10 minutes or your contact is texted."
      >
        <Switch checked={on} onCheckedChange={setOn} aria-label="I'm Safe" />
      </ToggleRow>
      <p className="rounded-2xl bg-(--bk-red-soft) px-4 py-3 text-[15px] font-bold text-(--bk-red-deep)">
        This does not replace calling 000.
      </p>
      <Btn type="submit" disabled={busy}>
        {cta}
      </Btn>
    </form>
  );
}

export function LinkSection({ profile, onDone, cta = "Save" }: SectionProps) {
  const [link, setLink] = useState(profile.personal_link);
  const { busy, submit } = useProfileSave(profile, onDone);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const v = link.trim();
        if (v && !/^https?:\/\/\S+\.\S+/.test(v))
          return void toast.error("Links start with https://");
        void submit({ personal_link: v.slice(0, 300) });
      }}
    >
      <Field
        label="Profile link (optional)"
        hint="For example, your directory listing. Your assistant uses it to reply for you, and sends it to clients who ask."
      >
        <input
          className={inputCls}
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://"
        />
      </Field>
      <Btn type="submit" disabled={busy}>
        {cta}
      </Btn>
    </form>
  );
}
