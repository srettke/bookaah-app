import {
  createFileRoute,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { CalendarDays, Home, ListChecks, MessageCircle, Settings, Users } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { HomeScreenBanner, InstallGuide } from "@/components/app/install-guide";
import { NumberReady, numberReadyShown } from "@/components/app/number-ready";
import { WelcomeTour } from "@/components/app/welcome-tour";
import {
  useAccount,
  useBadgeCount,
  usePaymentReturn,
  useProfile,
  useSave,
  useUnreadTexts,
} from "@/hooks/use-app-data";
import { InstallContext } from "@/hooks/use-install";
import { TourContext } from "@/hooks/use-tour";
import { supabase } from "@/integrations/supabase/client";
import {
  homeScreenDone,
  markHomeScreenDone,
  markHomeScreenLater,
  shouldOpenInstallGuide,
  installPlatform,
} from "@/lib/install";
import { notificationsPaused } from "@/lib/app-types";
import { pushSupport, SERVICE_WORKER_URL, showBadge } from "@/lib/push-support";
import type { TourTab } from "@/lib/tour";
import { sendWelcome } from "@/lib/welcome.functions";
import { phoneTimeZone } from "@/lib/zoned-time";
import { cn } from "@/lib/utils";

// Setup is finished once, so after the first check for a user it isn't asked again on every
// screen change.
let setupDoneFor: string | null = null;

export const Route = createFileRoute("/_authenticated/app")({
  beforeLoad: async ({ context }) => {
    if (setupDoneFor === context.userId) return;
    const { data } = await supabase.from("profiles").select("setup_done_at").maybeSingle();
    if (!data?.setup_done_at) throw redirect({ to: "/setup" });
    setupDoneFor = context.userId;
  },
  head: () => ({ meta: [{ title: "Bookaah" }] }),
  component: AppShell,
});

const TABS = [
  { to: "/app", label: "Home", icon: Home, exact: true },
  { to: "/app/messages", label: "Messages", icon: MessageCircle, exact: false },
  { to: "/app/calendar", label: "Calendar", icon: CalendarDays, exact: false },
  { to: "/app/services", label: "Services", icon: ListChecks, exact: false },
  { to: "/app/clients", label: "Clients", icon: Users, exact: false },
  { to: "/app/settings", label: "Settings", icon: Settings, exact: false },
] as const;

function AppShell() {
  const { data: profile } = useProfile();
  usePaymentReturn();
  const save = useSave();
  const navigate = useNavigate();
  const router = useRouter();
  const [again, setAgain] = useState(false);
  const [finished, setFinished] = useState(false);
  const [lit, setLit] = useState<TourTab | null>(null);
  // The Home Screen guide comes first: straight after setup, and each time Bookaah is opened in a
  // browser until it's on the Home Screen. It's checked once the app is on screen.
  const [guideChecked, setGuideChecked] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [homeDone, setHomeDone] = useState(true);
  useEffect(() => {
    setHomeDone(homeScreenDone());
    setGuideOpen(shouldOpenInstallGuide());
    setGuideChecked(true);
  }, []);
  const openGuide = useCallback(() => setGuideOpen(true), []);
  // A phone's browser, not the Home Screen app: the banner shows on every screen.
  const [inPhoneBrowser, setInPhoneBrowser] = useState(false);
  useEffect(() => {
    const p = installPlatform();
    setInPhoneBrowser(p !== "installed" && p !== "desktop");
  }, []);
  const install = useMemo(() => ({ done: homeDone, open: openGuide }), [homeDone, openGuide]);
  // The tour shows once when setup is finished, and again whenever they ask for it in Settings.
  const touring =
    guideChecked && !guideOpen && (again || (!!profile && !profile.tour_done_at && !finished));
  const startTour = useCallback(() => setAgain(true), []);
  const { data: badge } = useBadgeCount();
  const { data: unread } = useUnreadTexts();
  const unreadTexts = unread ? [...unread.values()].reduce((a, b) => a + b, 0) : 0;

  // The red number on the app icon follows what's waiting in the app, unless she has
  // notifications switched off.
  const paused = notificationsPaused(profile?.notifications);
  useEffect(() => {
    if (paused) showBadge(0);
    else if (typeof badge === "number") showBadge(badge);
  }, [badge, paused]);

  // The AI talks about times in her local time, so her time zone is kept from this phone.
  const profileId = profile?.id;
  const savedZone = profile?.time_zone;
  useEffect(() => {
    const zone = phoneTimeZone();
    if (!profileId || !zone || zone === savedZone) return;
    void supabase.from("profiles").update({ time_zone: zone }).eq("id", profileId);
  }, [profileId, savedZone]);

  // Her assistant's welcome text goes once her number is ready, if it hasn't already (accounts
  // whose number came another way get it here too).
  const { data: account } = useAccount();
  const welcome = useServerFn(sendWelcome);
  const welcomeAsked = useRef(false);
  const numberReady = account?.number_status === "active";
  const welcomed = !profile || profile.welcome_sent_at !== null;
  useEffect(() => {
    if (welcomeAsked.current || welcomed || !numberReady) return;
    welcomeAsked.current = true;
    welcome().catch(() => undefined);
  }, [welcomed, numberReady, welcome]);

  // The first time her number is there (on this phone): what it is, and to switch her assistant on.
  const number = account?.bookaah_number ?? null;
  const [numberSeen, setNumberSeen] = useState(true);
  useEffect(() => {
    if (number) setNumberSeen(numberReadyShown(number));
  }, [number]);
  const showNumber = Boolean(
    number && profile && guideChecked && !guideOpen && !touring && !numberSeen,
  );

  // The service worker shows notifications; a tapped one asks the open app to change screen.
  useEffect(() => {
    if (pushSupport() !== "supported") return;
    navigator.serviceWorker.register(SERVICE_WORKER_URL).catch(() => undefined);
    const open = (e: MessageEvent) => {
      const data = e.data as { type?: string; path?: string } | null;
      if (data?.type === "bookaah:open" && data.path?.startsWith("/"))
        router.history.push(data.path);
    };
    navigator.serviceWorker.addEventListener("message", open);
    return () => navigator.serviceWorker.removeEventListener("message", open);
  }, [router]);

  function closeGuide(how: "done" | "later") {
    if (how === "done") {
      markHomeScreenDone();
      setHomeDone(true);
    } else markHomeScreenLater();
    setGuideOpen(false);
  }

  function showTab(tab: TourTab | null) {
    setLit(tab);
    if (tab) void navigate({ to: tab });
  }

  function endTour() {
    setAgain(false);
    setFinished(true);
    setLit(null);
    void navigate({ to: "/app" });
    if (profile && !profile.tour_done_at) {
      void save(
        supabase
          .from("profiles")
          .update({ tour_done_at: new Date().toISOString() })
          .eq("id", profile.id),
        ["profile"],
      );
    }
  }

  return (
    <InstallContext.Provider value={install}>
      <TourContext.Provider value={startTour}>
        <div className="min-h-dvh bg-(--bk-tint) font-nunito text-(--bk-ink)">
          <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))]">
            {inPhoneBrowser ? <HomeScreenBanner done={homeDone} onShow={openGuide} /> : null}
            <Outlet />
          </main>
          <nav
            aria-label="App"
            className={cn(
              "fixed inset-x-0 bottom-0 border-t border-(--bk-border) bg-(--bk-white) pb-[env(safe-area-inset-bottom)]",
              // During the tour the tab bar sits above the dimmed screen, with the tab being explained lit up.
              touring ? "pointer-events-none z-[60]" : "z-40",
            )}
          >
            <div className="mx-auto grid w-full max-w-xl grid-cols-6 gap-0.5 px-0.5">
              {TABS.map((t) => (
                <Link
                  key={t.to}
                  to={t.to}
                  activeOptions={{ exact: t.exact }}
                  className={cn(
                    "flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl text-(--bk-muted) transition data-[status=active]:text-(--bk-pink)",
                    touring && lit && (lit === t.to ? "bg-(--bk-pink-soft)" : "opacity-30"),
                  )}
                >
                  <span className="relative">
                    <t.icon className="size-6" aria-hidden="true" />
                    {t.to === "/app/messages" && unreadTexts > 0 ? (
                      <span className="absolute -top-1.5 -right-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-(--bk-red) px-1 text-[11px] leading-none font-black text-(--bk-white)">
                        {unreadTexts > 99 ? "99+" : unreadTexts}
                        <span className="sr-only"> unread</span>
                      </span>
                    ) : null}
                  </span>
                  <span className="max-w-full truncate text-[11.5px] font-extrabold">
                    {t.label}
                  </span>
                </Link>
              ))}
            </div>
          </nav>
          {touring ? (
            <WelcomeTour name={profile?.working_name ?? ""} onTab={showTab} onFinish={endTour} />
          ) : null}
          {guideOpen ? <InstallGuide onClose={closeGuide} /> : null}
          {showNumber && number && profile ? (
            <NumberReady number={number} profile={profile} onClose={() => setNumberSeen(true)} />
          ) : null}
        </div>
      </TourContext.Provider>
    </InstallContext.Provider>
  );
}
