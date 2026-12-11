import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { CalendarDays, Home, ListChecks, MessageCircle, Settings, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";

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
  return (
    <div className="min-h-dvh bg-(--bk-tint) font-nunito text-(--bk-ink)">
      <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-4 pt-5 pb-28">
        <Outlet />
      </main>
      <nav
        aria-label="App"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-(--bk-border) bg-(--bk-white) pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid w-full max-w-xl grid-cols-6">
          {TABS.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              activeOptions={{ exact: t.exact }}
              className="flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 text-(--bk-muted) data-[status=active]:text-(--bk-pink)"
            >
              <t.icon className="size-6" aria-hidden="true" />
              <span className="max-w-full truncate text-[11.5px] font-extrabold">{t.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
