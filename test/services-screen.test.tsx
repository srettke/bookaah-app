import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The screens talk to Supabase through these; the test records what they would save.
const calls: { table: string; op: string; payload?: unknown }[] = [];
function chain(table: string) {
  const result = { data: { id: `${table}-new` }, error: null };
  const q = {
    insert: (payload: unknown) => (calls.push({ table, op: "insert", payload }), q),
    update: (payload: unknown) => (calls.push({ table, op: "update", payload }), q),
    delete: () => (calls.push({ table, op: "delete" }), q),
    select: () => q,
    eq: () => q,
    single: () => Promise.resolve(result),
    then: (ok: (v: typeof result) => unknown) => Promise.resolve(result).then(ok),
  };
  return q;
}
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => chain(t) } }));

const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: (m: string) => toastError(m), success: vi.fn() }),
}));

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
      item_key: "light_kissing",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
    {
      id: "i2",
      user_id: "u",
      created_at: "",
      service_id: "s1",
      item_key: "deep_french_kissing",
      own_item_id: null,
      kind: "included",
      extra_price_cents: null,
    },
    {
      id: "i3",
      user_id: "u",
      created_at: "",
      service_id: "s1",
      item_key: "oral_without_protection",
      own_item_id: null,
      kind: "extra",
      extra_price_cents: 10000,
    },
  ],
};
const gfe = {
  ...standard,
  id: "s2",
  name: "GFE",
  copied_from: "s1",
  lengths: [
    {
      ...standard.lengths[0]!,
      id: "l2",
      service_id: "s2",
      incall_price_cents: 50000,
      outcall_price_cents: 55000,
    },
  ],
  items: [
    { ...standard.items[0]!, id: "i4", service_id: "s2" },
    { ...standard.items[1]!, id: "i5", service_id: "s2" },
    {
      ...standard.items[2]!,
      id: "i6",
      service_id: "s2",
      kind: "included",
      extra_price_cents: null,
    },
  ],
};
let services = [standard, gfe];

vi.mock("@/hooks/use-app-data", async (load) => {
  const actual = await load<typeof import("@/hooks/use-app-data")>();
  return {
    ...actual,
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
      ],
      isLoading: false,
    }),
    useProfile: () => ({ data: { id: "u", who_i_see: { couples: false } } }),
    useSave: () => async () => true,
  };
});

const { ServicesEditor } = await import("@/components/app/services-editor");

function wrap(ui: ReactNode) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}
const click = (el: HTMLElement) => act(() => void fireEvent.click(el));

beforeEach(() => {
  calls.length = 0;
  toastError.mockReset();
  services = [standard, gfe];
});

describe("Services screen", () => {
  it("opens with the note and shows each service as the design does", () => {
    wrap(<ServicesEditor />);
    expect(
      screen.getByText("Completing this is optional, but highly recommended."),
    ).toBeInTheDocument();
    expect(screen.getAllByText("1 hr · $400 incall · $450 outcall")).toHaveLength(1);
    expect(screen.getByText("Kissing, DFK")).toBeInTheDocument();
    expect(screen.getByText("BBBJ +$100")).toBeInTheDocument();
    expect(screen.getByText("All of Standard, plus BBBJ")).toBeInTheDocument();
    expect(screen.getAllByText(/switched off for bookings in the ACT/)).toHaveLength(2);
    expect(screen.getByText("Travel +$50")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Couples" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Men" })).toBeChecked();
  });

  it("says what happens with no services yet", () => {
    services = [];
    wrap(<ServicesEditor />);
    expect(screen.getByText(/your AI offers your free times/)).toBeInTheDocument();
  });

  it("builds a service from the list and saves lengths, included items and extras", async () => {
    services = [];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    fireEvent.change(screen.getByPlaceholderText("e.g. Standard"), {
      target: { value: "Standard" },
    });
    fireEvent.change(screen.getByLabelText("Incall price in dollars"), {
      target: { value: "400" },
    });

    click(screen.getByRole("button", { name: /Add from list/ }));
    fireEvent.change(screen.getByLabelText("Search services and acronyms"), {
      target: { value: "dfk" },
    });
    click(screen.getByRole("button", { name: "Add Deep French kissing" }));
    expect(screen.getByText("Included")).toBeInTheDocument();

    click(screen.getByRole("button", { name: "Add as extra" }));
    fireEvent.change(screen.getByLabelText("Search services and acronyms"), {
      target: { value: "bbbj" },
    });
    click(screen.getByRole("button", { name: "Add Oral without protection" }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

    expect(screen.getByText("DFK")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("BBBJ extra price in dollars"), {
      target: { value: "100" },
    });
    expect(screen.getAllByText(/switched off for bookings in the ACT/).length).toBeGreaterThan(0);

    await act(
      async () => void fireEvent.click(screen.getByRole("button", { name: "Save service" })),
    );
    expect(toastError).not.toHaveBeenCalled();
    const saved = (table: string) =>
      calls.find((c) => c.table === table && c.op === "insert")?.payload;
    expect(saved("services")).toMatchObject({ name: "Standard", incall: true, outcall: false });
    expect(saved("service_lengths")).toEqual([
      {
        service_id: "services-new",
        minutes: 60,
        incall_price_cents: 40000,
        outcall_price_cents: null,
      },
    ]);
    expect(saved("service_items")).toEqual([
      {
        service_id: "services-new",
        item_key: "deep_french_kissing",
        own_item_id: null,
        kind: "included",
        extra_price_cents: null,
      },
      {
        service_id: "services-new",
        item_key: "oral_without_protection",
        own_item_id: null,
        kind: "extra",
        extra_price_cents: 10000,
      },
    ]);
  });

  it("refuses an extra without a price", async () => {
    services = [];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    fireEvent.change(screen.getByPlaceholderText("e.g. Standard"), {
      target: { value: "Standard" },
    });
    fireEvent.change(screen.getByLabelText("Incall price in dollars"), {
      target: { value: "400" },
    });
    click(screen.getByRole("button", { name: /Add an extra from list/ }));
    fireEvent.change(screen.getByLabelText("Search services and acronyms"), {
      target: { value: "greek" },
    });
    click(screen.getByRole("button", { name: "Add Greek" }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await act(
      async () => void fireEvent.click(screen.getByRole("button", { name: "Save service" })),
    );
    expect(toastError).toHaveBeenCalledWith("Give each extra its price.");
    expect(calls.some((c) => c.op === "insert")).toBe(false);
  });

  it("won't add a blocked item as the user's own", async () => {
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    click(screen.getByRole("button", { name: /Add from list/ }));
    fireEvent.change(screen.getByLabelText("Search services and acronyms"), {
      target: { value: "school uniform role play" },
    });
    await act(
      async () => void fireEvent.click(screen.getByRole("button", { name: /as your own/ })),
    );
    expect(toastError).toHaveBeenCalledWith("That can’t be added to Bookaah.");
    expect(calls.some((c) => c.table === "own_items")).toBe(false);
  });
});
