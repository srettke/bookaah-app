import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Booking, Client } from "@/hooks/use-app-data";

// What the card would save and text, recorded instead of sent.
const { sent, saved, toastError } = vi.hoisted(() => ({
  sent: [] as { clientId: string; body: string }[],
  saved: [] as Record<string, unknown>[],
  toastError: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ update: (patch: unknown) => ({ eq: () => ({ patch }) }) }) },
}));
vi.mock("@/hooks/use-app-data", async (load) => ({
  ...(await load<typeof import("@/hooks/use-app-data")>()),
  useProfile: () => ({
    data: { templates: {}, signature_on: false, working_name: "Mia", personal_link: "" },
  }),
  useSave: () => async (work: { patch: Record<string, unknown> }) => {
    saved.push(work.patch);
    return true;
  },
  useSendText: () => async (clientId: string, body: string) => {
    sent.push({ clientId, body });
    return true;
  },
}));
vi.mock("@tanstack/react-router", async (load) => ({
  ...(await load<typeof import("@tanstack/react-router")>()),
  Link: ({ children }: { children: ReactNode }) => <a href="#conversation">{children}</a>,
}));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: (m: string) => toastError(m), success: vi.fn() }),
}));

const { BookingCard } = await import("@/components/app/booking-card");

const MIN = 60_000;
function booking(startsInMinutes: number, extra: Partial<Booking> = {}): Booking {
  const start = new Date(Date.now() + startsInMinutes * MIN);
  return {
    id: "b1",
    user_id: "u",
    client_id: "c1",
    confirm_sent_at: null,
    reminder_sent_at: null,
    unconfirmed_alert_at: null,
    rate_prompt_at: null,
    deposit_cents: null,
    deposit_paid_at: null,
    demo_until: null,
    made_by: "her",
    starts_at: start.toISOString(),
    ends_at: new Date(start.getTime() + 60 * MIN).toISOString(),
    minutes: 60,
    kind: "incall",
    status: "booked",
    attendance: "unknown",
    rating: null,
    rated_at: null,
    price_cents: 40000,
    service_name: "Standard",
    service_id: null,
    address: "",
    extras: [],
    fees: [],
    state: "WA",
    safe_at: null,
    alert_at: null,
    alert_reason: null,
    deposit_requested_at: null,
    running_late: false,
    created_at: "",
    ...extra,
  };
}
const dave = {
  id: "c1",
  phone: "+61400000101",
  nickname: "Dave",
  opted_out: false,
  blocked: false,
};

function show(b: Booking, client: Partial<Client> = dave) {
  render(<BookingCard booking={b} client={client as Client} colour="green" />);
}
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  sent.length = 0;
  saved.length = 0;
  toastError.mockClear();
});

describe("booking card", () => {
  it("offers They’re here only close to the start", () => {
    show(booking(120));
    expect(screen.queryByRole("button", { name: "They’re here" })).toBeNull();
    expect(screen.queryByRole("button", { name: "No" })).toBeNull();
  });

  it("marks them as here", async () => {
    show(booking(20));
    press("They’re here");
    await waitFor(() => expect(saved).toContainEqual({ attendance: "arrived" }));
  });

  it("shows the running-late text first, and sends it as changed", async () => {
    show(booking(20));
    press("I’m running late");
    const sheet = screen.getByRole("dialog", { name: "Text Dave" });
    const box = within(sheet).getByLabelText("Text to send");
    expect((box as HTMLTextAreaElement).value).toBe("Sorry, I’m running about 10 minutes late.");
    fireEvent.change(box, { target: { value: "Sorry, running 15 minutes late." } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Send text" }));
    await waitFor(() =>
      expect(sent).toEqual([{ clientId: "c1", body: "Sorry, running 15 minutes late." }]),
    );
    expect(saved).toContainEqual({ running_late: true });
  });

  it("asks for the arrival details when none are saved, and won’t send an empty text", async () => {
    show(booking(20));
    press("Arrival details");
    const sheet = screen.getByRole("dialog", { name: "Text Dave" });
    expect(within(sheet).getByText(/Save it in Settings, under Message templates/)).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Send text" }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Write the text first."));
    expect(sent).toEqual([]);
  });

  it("asks before cancelling, and texts them to let them know", async () => {
    show(booking(120));
    press("Cancel booking");
    const sheet = screen.getByRole("dialog", { name: "Cancel this booking?" });
    expect(
      (
        within(sheet).getByRole("switch", { name: "Text Dave to let them know" }) as HTMLElement
      ).getAttribute("aria-checked"),
    ).toBe("true");
    const note = within(sheet).getByLabelText("Text to send") as HTMLTextAreaElement;
    expect(note.value).toMatch(/^Sorry, I need to cancel our booking at /);
    fireEvent.click(within(sheet).getByRole("button", { name: "Cancel booking" }));
    await waitFor(() => expect(saved).toContainEqual({ status: "cancelled" }));
    await waitFor(() => expect(sent).toEqual([{ clientId: "c1", body: note.value }]));
  });

  it("keeps the booking when they change their mind", () => {
    show(booking(120));
    press("Cancel booking");
    const sheet = screen.getByRole("dialog", { name: "Cancel this booking?" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Keep booking" }));
    expect(saved).toEqual([]);
    expect(sent).toEqual([]);
  });

  it("still texts a client who replied STOP about their booking", async () => {
    show(booking(120), { ...dave, opted_out: true });
    press("I’m running late");
    const sheet = screen.getByRole("dialog", { name: "Text Dave" });
    fireEvent.click(within(sheet).getByRole("button", { name: "Send text" }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it("cancels without a text when the client is blocked", async () => {
    show(booking(120), { ...dave, blocked: true });
    press("Cancel booking");
    const sheet = screen.getByRole("dialog", { name: "Cancel this booking?" });
    expect(within(sheet).getByText("You’ve blocked Dave, so they won’t be told.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Cancel booking" }));
    await waitFor(() => expect(saved).toContainEqual({ status: "cancelled" }));
    expect(sent).toEqual([]);
  });

  it("asks whether they came once it has started, and says what a no-show means", async () => {
    show(booking(-20));
    expect(screen.getByText("Did they come?")).toBeTruthy();
    expect(screen.getByText("A no-show counts against them in their Client rating.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cancel booking" })).toBeNull();
    press("No");
    await waitFor(() => expect(saved).toContainEqual({ attendance: "no_show" }));
  });

  it("lets them mark it confirmed themselves", async () => {
    show(booking(120));
    press("They’ve confirmed");
    await waitFor(() => expect(saved).toContainEqual({ status: "confirmed" }));
  });
});
