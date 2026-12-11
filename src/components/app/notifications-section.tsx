import { Btn, Choice, ToggleRow } from "@/components/app/ui";
import { Switch } from "@/components/ui/switch";
import { useSave, type Profile } from "@/hooks/use-app-data";
import { useInstallGuide } from "@/hooks/use-install";
import { usePush, type PushState } from "@/hooks/use-push";
import { supabase } from "@/integrations/supabase/client";
import { NOTIFY_PREVIEWS, parsePreview, type NotifyPreview } from "@/lib/notify";

const HELP: Partial<Record<PushState, string[]>> = {
  "install-first": [
    "On an iPhone, Bookaah has to be on your Home Screen to send notifications:",
    "1. In Safari, tap the Share button (the square with the arrow).",
    "2. Tap Add to Home Screen, then Add.",
    "3. Open Bookaah from your Home Screen, come back to Settings and turn notifications on.",
  ],
  "update-phone": [
    "This iPhone is too old a version for notifications. Update it (Settings › General › Software Update) to iOS 16.4 or later.",
  ],
  unsupported: [
    "This browser can’t show Bookaah notifications. On Android, use Chrome; on an iPhone, add Bookaah to your Home Screen from Safari.",
  ],
  blocked: [
    "Notifications are blocked for Bookaah on this phone. Turn them on in your phone’s settings (on an iPhone: Settings › Notifications › Bookaah), then come back here.",
  ],
};

/** This phone's notifications, the test button, and what a locked phone shows. */
export function NotificationsSection({ profile }: { profile: Profile }) {
  const push = usePush();
  const save = useSave();
  const install = useInstallGuide();
  const preview = parsePreview(profile.notify_preview);
  const help = HELP[push.state];

  return (
    <div className="flex flex-col gap-3">
      {help ? (
        <div className="flex flex-col gap-1 rounded-2xl bg-(--bk-lilac) p-3 text-[15px] leading-snug text-(--bk-text)">
          {help.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {push.state === "install-first" ? (
            <Btn size="md" className="mt-2 self-start" onClick={install.open}>
              Show me how
            </Btn>
          ) : null}
        </div>
      ) : (
        <ToggleRow
          label="Notifications on this phone"
          hint="Pops up when a client texts you, and puts a red number on the Bookaah icon for texts you haven’t read."
        >
          <Switch
            aria-label="Notifications on this phone"
            checked={push.state === "on"}
            disabled={push.busy || push.state === "checking"}
            onCheckedChange={(on) => void (on ? push.turnOn() : push.turnOff())}
          />
        </ToggleRow>
      )}
      {push.state === "on" ? (
        <Btn variant="outline" disabled={push.busy} onClick={() => void push.sendTest()}>
          Send me a test notification
        </Btn>
      ) : null}

      <div role="group" aria-label="On a locked phone, show" className="flex flex-col gap-1.5">
        <span className="text-[16px] font-extrabold text-(--bk-plum)">On a locked phone, show</span>
        <Choice<NotifyPreview>
          value={preview}
          onChange={(v) =>
            void save(
              supabase.from("profiles").update({ notify_preview: v }).eq("id", profile.id),
              ["profile"],
            )
          }
          options={NOTIFY_PREVIEWS.map((o) => ({ value: o.value, label: o.label }))}
        />
        <span className="text-[14px] leading-snug text-(--bk-muted)">
          {NOTIFY_PREVIEWS.find((o) => o.value === preview)?.example} Anyone holding your phone can
          see a notification, so choose how much it gives away.
        </span>
      </div>
    </div>
  );
}
