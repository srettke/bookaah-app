import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { BottomSheet, Btn, Dot, Field, inputCls, PageTitle, Panel, Tag } from "@/components/app/ui";
import {
  clientName,
  colourOf,
  findOrCreateClient,
  useClients,
  useLastMessages,
  useNetworkColours,
  useWorkPeriods,
} from "@/hooks/use-app-data";
import { dayHeading, timeLabel } from "@/lib/format";
import { normaliseAuMobile } from "@/lib/phone";
import { useQueryClient } from "@tanstack/react-query";

export const Route = createFileRoute("/_authenticated/app/messages/")({
  head: () => ({ meta: [{ title: "Messages — Bookaah" }] }),
  component: MessagesScreen,
});

function MessagesScreen() {
  const { data: clients, isLoading } = useClients();
  const { data: last } = useLastMessages();
  const { data: colours } = useNetworkColours();
  const { data: periods } = useWorkPeriods();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");

  async function start() {
    const e164 = normaliseAuMobile(phone);
    if (!e164) return void toast.error("That mobile number doesn’t look right.");
    const c = await findOrCreateClient(e164, periods);
    if (!c) return void toast.error("That didn’t save. Please try again.");
    await qc.invalidateQueries({ queryKey: ["clients"] });
    setOpen(false);
    setPhone("");
    void navigate({ to: "/app/messages/$clientId", params: { clientId: c.id } });
  }

  return (
    <>
      <PageTitle
        title="Messages"
        action={
          <Btn size="sm" variant="soft" onClick={() => setOpen(true)}>
            <Plus className="size-4" /> New
          </Btn>
        }
      />
      {isLoading ? <p className="text-(--bk-muted)">Loading…</p> : null}
      {clients?.length === 0 ? (
        <Panel className="text-[16px] leading-snug text-(--bk-text)">
          No conversations yet. Every number that texts you shows up here.
        </Panel>
      ) : null}
      <div className="flex flex-col gap-2">
        {clients?.map((c) => {
          const m = last?.latest.get(c.id);
          const when = m ? new Date(m.created_at) : null;
          return (
            <Link key={c.id} to="/app/messages/$clientId" params={{ clientId: c.id }}>
              <Panel className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <Dot colour={colourOf(colours, c.phone)} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[18px] font-black text-(--bk-plum)">
                    {clientName(c)}
                  </span>
                  <span className="truncate text-[15px] text-(--bk-text)">
                    {m ? m.body : "No messages yet"}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  {when ? (
                    <span className="text-[13px] font-bold text-(--bk-muted)">
                      {dayHeading(when) === "Today" ? timeLabel(when) : dayHeading(when)}
                    </span>
                  ) : null}
                  {c.is_spam ? <Tag tone="grey">Spam</Tag> : null}
                  {c.blocked ? <Tag tone="red">Blocked</Tag> : null}
                </span>
              </Panel>
            </Link>
          );
        })}
      </div>

      <BottomSheet open={open} onOpenChange={setOpen} title="New message">
        <Field label="Mobile number">
          <input
            className={inputCls}
            type="tel"
            inputMode="tel"
            placeholder="04xx xxx xxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Btn onClick={() => void start()}>Start conversation</Btn>
      </BottomSheet>
    </>
  );
}
