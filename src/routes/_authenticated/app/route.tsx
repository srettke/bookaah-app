import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { CalendarDays, Home, ListChecks, MessageCircle, Settings, Users } from "lucide-react";
import { useCallback, useState } from "react";

import { WelcomeTour } from "@/components/app/welcome-tour";
import { useProfile, useSave } from "@/hooks/use-app-data";
import { TourContext } from "@/hooks/use-tour";
import { supabase } from "@/integrations/supabase/client";
import type { TourTab } from "@/lib/tour";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app")({
  beforeLoad: async () => {
    const { data } = await supabase.from("profiles").select("setup_done_at").maybeSingle();
    if (!data?.setup_done_at) throw redirect({ to: "/setup" });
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
  const save = useSave();
  const navigate = useNavigate();
  const [again, setAgain] = useState(false);
  const [finished, setFinished] = useState(false);
  const [lit, setLit] = useState<TourTab | null>(null);
  // Shown once when setup is finished, and again whenever they ask for it in Settings.
  const touring = again || (!!profile && !profile.tour_done_at && !finished);
  const startTour = useCallback(() => setAgain(true), []);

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
    <TourContext.Provider value={startTour}>
      <div className="min-h-dvh bg-(--bk-tint) font-nunito text-(--bk-ink)">
        <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-5 pb-28">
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
                <t.icon className="size-6" aria-hidden="true" />
                <span className="max-w-full truncate text-[11.5px] font-extrabold">{t.label}</span>
              </Link>
            ))}
          </div>
        </nav>
        {touring ? (
          <WelcomeTour name={profile?.working_name ?? ""} onTab={showTab} onFinish={endTour} />
        ) : null}
      </div>
    </TourContext.Provider>
  );
}
