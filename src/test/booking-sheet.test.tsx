import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const inserts: { table: string; payload: unknown }[] = [];
function chain(table: string) {
  const result = { data: { id: `${table}-new` }, error: null };
  const q = {
    insert: (payload: unknown) => (inserts.push({ table, payload }), q),
    update: () => q,
    select: () => q,
    eq: () => q,
    single: () => Promise.resolve(result),
    then: (ok: (v: typeof result) => unknown) => Promise.resolve(result).then(ok),
  };
  return q;
}
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => chain(t) } }));
vi.mock("sonner", () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const standard = {
  id: "s1",
  user_id: "u",
  created_at: "",
  name: "Standard",
  description: "",
  incall: true,
  outcall: true,
  copied_from: null,
  lengths: [
    {
      id: "l1",
      user_id: "u",
      created_at: "",
      service_id: "s1",
      minutes: 60,
      incall_price_cents: 40000,
      outcall_price_cents: 45000,
    },
  ],
  items: [
    {
      id: "i1",
      user_id: "u",
      created_at: "",
      service_id: "s1",
      item_key: "deep_french_kissing",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
    {
      id: "i2",
      user_id: "u",
      created_at: "",
      service_id: "s1",
      item_key: "oral_without_protection",
      own_item_id: null,
      kind: "extra",
      extra_price_cents: 10000,
    },
    {
      id: "i3",
      user_id: "u",
      created_at: "",
      service_id: "s1",
      item_key: "costume_or_uniform",
      own_item_id: null,
      kind: "extra",
      extra_price_cents: 5000,
    },
  ],
};
// GFE: the same lengths, with costumes included and BBBJ an extra at $150.
const gfe = {
  ...standard,
  id: "s2",
  name: "GFE",
  items: [
    {
      id: "g1",
      user_id: "u",
      created_at: "",
      service_id: "s2",
      item_key: "costume_or_uniform",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
    {
      id: "g2",
      user_id: "u",
      created_at: "",
      service_id: "s2",
      item_key: "oral_without_protection",
      own_item_id: null,
      kind: "extra",
      extra_price_cents: 15000,
    },
  ],
};
let services = [standard];
let periods: { start_date: string; end_date: string; location: string; state: string | null }[] =
  [];

vi.mock("@/hooks/use-app-data", async (load) => {
  const actual = await load<typeof import("@/hooks/use-app-data")>();
  return {
    ...actual,
    useClients: () => ({
      data: [{ id: "c1", nickname: "Dave", phone: "+61400111222", blocked: false }],
    }),
    useServiceSetup: () => ({
      services,
      ownItems: [],
      fees: [
        {
          id: "f1",
          user_id: "u",
          created_at: "",
          name: "Travel",
          price_cents: 5000,
          charge: "booking",
        },
        {
          id: "f2",
          user_id: "u",
          created_at: "",
          name: "Extra time",
          price_cents: 7500,
          charge: "per_15_min",
        },
      ],
      isLoading: false,
    }),
    useBookings: () => ({ data: [] }),
    useWorkPeriods: () => ({ data: periods }),
    useProfile: () => ({
      data: {
        id: "u",
        buffer_minutes: 0,
        home_state: "WA",
      },
    }),
    useSave: () => async () => true,
  };
});

const { BookingSheet } = await import("@/components/app/booking-sheet");

function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingSheet open onOpenChange={() => {}} clientId="c1" day="2026-12-14" />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Start"), { target: { value: "15:30" } });
}
const book = () => screen.getByRole("button", { name: /^Book/ });

beforeEach(() => {
  inserts.length = 0;
  periods = [];
  services = [standard];
});

describe("Adding a booking", () => {
  it("prices the length for incall, then adds the extras ticked", () => {
    open();
    expect(book()).toHaveTextContent("Book · 3:30–4:30 pm · $400");
    const [bbbj] = screen.getAllByRole("checkbox");
    act(() => void fireEvent.click(bbbj!));
    expect(book()).toHaveTextContent("$500");
  });

  it("offers the extras set in the service, at that service's prices", () => {
    open();
    expect(screen.getByText("BBBJ")).toBeInTheDocument();
    expect(screen.getByText("Costumes")).toBeInTheDocument();
    cleanup();
    services = [gfe];
    open();
    expect(screen.getByText("BBBJ")).toBeInTheDocument();
    expect(screen.queryByText("Costumes")).toBeNull();
    const [bbbj] = screen.getAllByRole("checkbox");
    act(() => void fireEvent.click(bbbj!));
    expect(book()).toHaveTextContent("$550");
  });

  it("uses the outcall price and ticks travel for an outcall", () => {
    open();
    act(() => void fireEvent.click(screen.getByRole("button", { name: "Outcall" })));
    expect(book()).toHaveTextContent("$500");
  });

  it("adds extra time to the length and the price", () => {
    open();
    const boxes = screen.getAllByRole("checkbox");
    act(() => void fireEvent.click(boxes[boxes.length - 1]!));
    act(() => void fireEvent.click(screen.getByRole("button", { name: "30 min" })));
    expect(book()).toHaveTextContent("Book · 3:30–5 pm · $550");
  });

  it("leaves out items without protection for a booking in the ACT", () => {
    periods = [
      { start_date: "2026-12-14", end_date: "2026-12-20", location: "Canberra", state: "ACT" },
    ];
    open();
    expect(
      screen.getByText(/In the ACT, items without protection are left out: BBBJ/),
    ).toBeInTheDocument();
    const [bbbj] = screen.getAllByRole("checkbox");
    expect(bbbj).toBeDisabled();
  });

  it("saves the service, extras, fees, total and state on the booking", async () => {
    open();
    const [bbbj] = screen.getAllByRole("checkbox");
    act(() => void fireEvent.click(bbbj!));
    await act(async () => void fireEvent.click(book()));
    const booking = inserts.find((i) => i.table === "bookings")?.payload;
    expect(booking).toMatchObject({
      service_id: "s1",
      service_name: "Standard",
      minutes: 60,
      price_cents: 50000,
      kind: "incall",
      extras: [{ name: "BBBJ", price_cents: 10000 }],
      fees: [],
      state: "WA",
    });
    const message = inserts.find((i) => i.table === "messages")?.payload as { body: string };
    expect(message.body).toMatch(/^Booked · .* · 3:30–4:30 pm · \$500$/);
  });
});
