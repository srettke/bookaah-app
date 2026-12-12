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

// Reading a profile link happens on the server; the test says what it found.
const { readings, importProfile } = vi.hoisted(() => {
  const readings: unknown[] = [];
  return {
    readings,
    importProfile: vi.fn(async (_: { data: { link: string } }) => readings.shift()),
  };
});
vi.mock("@tanstack/react-start", async (load) => ({
  ...(await load<typeof import("@tanstack/react-start")>()),
  useServerFn: (fn: unknown) => fn,
}));
vi.mock("@/lib/profile-import.functions", () => ({ importProfile }));

const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: (m: string) => toastError(m), success: vi.fn() }),
}));

const item = (id: string, service_id: string, item_key: string) => ({
  id,
  user_id: "u",
  created_at: "",
  service_id,
  item_key,
  own_item_id: null,
  kind: "included",
  extra_price_cents: null,
});
const extraItem = (id: string, service_id: string, item_key: string, cents: number) => ({
  ...item(id, service_id, item_key),
  kind: "extra",
  extra_price_cents: cents,
});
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
    item("i1", "s1", "light_kissing"),
    item("i2", "s1", "deep_french_kissing"),
    extraItem("i6", "s1", "greek", 20000),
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
    item("i3", "s2", "light_kissing"),
    item("i4", "s2", "deep_french_kissing"),
    item("i5", "s2", "oral_without_protection"),
  ],
};
const pse = { ...standard, id: "s3", name: "PSE", items: [] };
let services = [standard, gfe];
let link = "";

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
    useProfile: () => ({
      data: { id: "u", who_i_see: { couples: false }, personal_link: link },
    }),
    useSave: () => async () => true,
  };
});

const { ServicesEditor } = await import("@/components/app/services-editor");

function wrap(ui: ReactNode) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}
const click = (el: HTMLElement) => act(() => void fireEvent.click(el));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const box = (name: string) => screen.getByRole("checkbox", { name });
const saved = (table: string, op = "insert") =>
  calls.find((c) => c.table === table && c.op === op)?.payload;
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() => {
  calls.length = 0;
  toastError.mockReset();
  services = [standard, gfe];
  link = "";
  readings.length = 0;
  importProfile.mockClear();
});

const EAB = "https://www.escortsandbabes.com.au/Profile/QLD/Brisbane/Independent/Sample/";
const found = {
  status: "found",
  found: {
    items: ["deep_french_kissing", "oral_without_protection"],
    prices: [
      { minutes: 60, incall_cents: 40000, outcall_cents: 50000 },
      { minutes: 90, incall_cents: 60000, outcall_cents: null },
    ],
    extras: [{ key: "greek", price_cents: 30000 }],
  },
};

describe("Services screen", () => {
  it("opens with the note and shows each service with its extras, fees and who I see", () => {
    wrap(<ServicesEditor />);
    expect(
      screen.getByText("Completing this is optional, but highly recommended."),
    ).toBeInTheDocument();
    expect(screen.getByText("1 hr · $400 incall · $450 outcall")).toBeInTheDocument();
    expect(screen.getByText("Kissing, DFK")).toBeInTheDocument();
    expect(screen.getByText("All of Standard, plus BBBJ")).toBeInTheDocument();
    expect(screen.getAllByText(/switched off for bookings in the ACT/)).toHaveLength(1);
    expect(screen.getByText("Greek +$200")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /extras/ })).toBeNull();
    expect(screen.getByText("Travel +$50")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Couples" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Men" })).toBeChecked();
    expect(screen.getByRole("button", { name: /Add another service/ })).toBeInTheDocument();
  });

  it("asks for the profile link first, and saves it", async () => {
    wrap(<ServicesEditor />);
    expect(screen.getByText("Your profile link")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save link" })).toBeDisabled();
    type("Your profile link", "example.com/me");
    await press("Save link");
    expect(toastError).toHaveBeenCalledWith("Links start with https://");
    expect(calls.some((c) => c.table === "profiles")).toBe(false);
    type("Your profile link", " https://example.com/me ");
    await press("Save link");
    expect(saved("profiles", "update")).toEqual({ personal_link: "https://example.com/me" });
  });

  it("shows the saved profile link", () => {
    link = "https://example.com/me";
    wrap(<ServicesEditor />);
    expect(screen.getByLabelText("Your profile link")).toHaveValue("https://example.com/me");
  });

  it("lists who I see without first-timers or mature clients, and saves 'I won't see'", async () => {
    wrap(<ServicesEditor />);
    expect(screen.queryByRole("switch", { name: "First-timers" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "Mature clients" })).toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    type("I won’t see", "under 25s");
    await press("Save");
    expect(saved("profiles", "update")).toEqual({
      who_i_see: { couples: false, wont_see: "under 25s" },
    });
  });

  it("fills in a service and the extras from an Escorts and Babes profile", async () => {
    link = EAB;
    readings.push(found);
    wrap(<ServicesEditor />);
    await press("Fill in from my profile");
    expect(importProfile).toHaveBeenCalledWith({ data: { link: EAB } });
    expect(
      screen.getByText(/We found 2 services, 1 extra and your prices for 1 hour and 1.5 hours/),
    ).toBeInTheDocument();

    click(screen.getByRole("button", { name: "Start a service with these" }));
    click(screen.getByRole("button", { name: "PSE" }));
    expect(screen.queryByText(/Everything .* includes is ticked/)).toBeNull();
    expect(box("DFK included")).toBeChecked();
    expect(box("BBBJ included")).toBeChecked();
    expect(box("Kissing included")).not.toBeChecked();
    expect(box("Greek extra")).toBeChecked();
    expect(screen.getByLabelText("Greek extra price in dollars")).toHaveValue("300");
    expect(screen.getByLabelText("1 hour incall price in dollars")).toHaveValue("400");
    expect(screen.getByLabelText("1 hour outcall price in dollars")).toHaveValue("500");
    expect(screen.getByLabelText("15 min incall price in dollars")).toHaveValue("");
    expect(screen.getByLabelText("1.5 hours incall price in dollars")).toHaveValue("600");
  });

  it("reads a new Escorts and Babes link as soon as it's saved, and says when it can't", async () => {
    readings.push({ status: "unreadable" });
    wrap(<ServicesEditor />);
    type("Your profile link", EAB);
    await press("Save link");
    expect(importProfile).toHaveBeenCalledWith({ data: { link: EAB } });
    expect(screen.getByText(/We couldn’t read your profile just now/)).toBeInTheDocument();
  });

  it("doesn't offer to fill in from other sites", async () => {
    link = "https://example.com/me";
    wrap(<ServicesEditor />);
    expect(screen.queryByRole("button", { name: "Fill in from my profile" })).toBeNull();
    type("Your profile link", "https://example.com/you");
    await press("Save link");
    expect(importProfile).not.toHaveBeenCalled();
  });

  it("says what happens with no services yet, with and without a profile link", () => {
    services = [];
    const { unmount } = wrap(<ServicesEditor />);
    expect(screen.getByText(/passes questions about services and prices to you/)).toBeTruthy();
    expect(screen.getByText(/Adding your profile link above helps/)).toBeInTheDocument();
    unmount();
    link = "https://example.com/me";
    wrap(<ServicesEditor />);
    expect(screen.getByText(/from your profile link above/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add a service/ })).toBeInTheDocument();
  });

  it("picks Standard, GFE or PSE first, then ticks what's included or extra and saves the prices", async () => {
    services = [];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    expect(screen.queryByText(/Select services for/)).toBeNull();

    click(screen.getByRole("button", { name: "Standard" }));
    expect(screen.getByText("Select services for Standard")).toBeInTheDocument();
    click(box("DFK included"));
    click(box("BBBJ extra"));
    expect(screen.getByLabelText("BBBJ extra price in dollars")).toHaveValue("");
    click(box("BBBJ included"));
    expect(box("BBBJ extra")).not.toBeChecked();
    expect(screen.queryByLabelText("BBBJ extra price in dollars")).toBeNull();
    click(box("Greek extra"));
    type("Greek extra price in dollars", "200");
    expect(box("DFK included")).toBeChecked();
    expect(screen.getByText(/No protection: switched off for bookings in the ACT/)).toBeTruthy();

    type("15 min incall price in dollars", "150");
    type("1 hour incall price in dollars", "400");
    type("1 hour outcall price in dollars", "450");
    await press("Save Standard");

    expect(toastError).not.toHaveBeenCalled();
    expect(saved("services")).toMatchObject({
      name: "Standard",
      incall: true,
      outcall: true,
      copied_from: null,
    });
    expect(saved("service_lengths")).toEqual([
      {
        service_id: "services-new",
        minutes: 15,
        incall_price_cents: 15000,
        outcall_price_cents: null,
      },
      {
        service_id: "services-new",
        minutes: 60,
        incall_price_cents: 40000,
        outcall_price_cents: 45000,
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
        kind: "included",
        extra_price_cents: null,
      },
      {
        service_id: "services-new",
        item_key: "greek",
        own_item_id: null,
        kind: "extra",
        extra_price_cents: 20000,
      },
    ]);
  });

  it("adds a longer length to the price table, and takes it away again", async () => {
    services = [];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    click(screen.getByRole("button", { name: "GFE" }));
    expect(screen.queryByLabelText("2 hours incall price in dollars")).toBeNull();
    click(screen.getByRole("button", { name: "2 hours" }));
    type("2 hours incall price in dollars", "900");
    click(screen.getByRole("button", { name: "45 min" }));
    click(screen.getByRole("button", { name: "Remove 45 min" }));
    expect(screen.queryByLabelText("45 min incall price in dollars")).toBeNull();
    await press("Save GFE");
    expect(saved("service_lengths")).toEqual([
      {
        service_id: "services-new",
        minutes: 120,
        incall_price_cents: 90000,
        outcall_price_cents: null,
      },
    ]);
  });

  it("needs at least one price", async () => {
    services = [];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    click(screen.getByRole("button", { name: "GFE" }));
    await press("Save GFE");
    expect(toastError).toHaveBeenCalledWith("Add at least one price.");
    expect(calls.some((c) => c.op === "insert")).toBe(false);
  });

  it("starts another service with the last one's ticks, and its extras first to tick again", async () => {
    services = [standard];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add another service/ }));
    expect(screen.getByRole("button", { name: "Standard" })).toBeDisabled();
    click(screen.getByRole("button", { name: "PSE" }));
    expect(screen.getByText(/Everything Standard includes is ticked/)).toBeInTheDocument();
    expect(box("Kissing included")).toBeChecked();
    expect(box("DFK included")).toBeChecked();
    expect(screen.getByText("Extras in Standard")).toBeInTheDocument();
    expect(screen.getByText("Extra in Standard for $200")).toBeInTheDocument();
    expect(box("Greek included")).not.toBeChecked();
    expect(box("Greek extra")).not.toBeChecked();
    expect(screen.getAllByRole("checkbox", { name: "Greek extra" })).toHaveLength(1);

    click(box("Greek extra"));
    expect(screen.getByLabelText("Greek extra price in dollars")).toHaveValue("200");
    click(box("Kissing included"));
    click(box("Greek included"));
    expect(box("Greek extra")).not.toBeChecked();
    type("30 min outcall price in dollars", "300");
    await press("Save PSE");

    expect(toastError).not.toHaveBeenCalled();
    expect(saved("services")).toMatchObject({
      name: "PSE",
      incall: false,
      outcall: true,
      copied_from: "s1",
    });
    expect(saved("service_lengths")).toEqual([
      {
        service_id: "services-new",
        minutes: 30,
        incall_price_cents: null,
        outcall_price_cents: 30000,
      },
    ]);
    expect((saved("service_items") as { item_key: string }[]).map((i) => i.item_key)).toEqual([
      "deep_french_kissing",
      "greek",
    ]);
  });

  it("offers no more services once Standard, GFE and PSE are all added", () => {
    services = [standard, gfe, pse];
    wrap(<ServicesEditor />);
    expect(screen.queryByRole("button", { name: /Add another service/ })).toBeNull();
  });

  it("shows a service's extras with their prices when it's changed", () => {
    services = [standard];
    wrap(<ServicesEditor />);
    click(screen.getByText("Standard"));
    expect(box("Greek extra")).toBeChecked();
    expect(screen.getByLabelText("Greek extra price in dollars")).toHaveValue("200");
    expect(screen.queryByText("Extras in Standard")).toBeNull();
  });

  it("refuses an extra without a price", async () => {
    services = [];
    wrap(<ServicesEditor />);
    click(screen.getByRole("button", { name: /Add a service/ }));
    click(screen.getByRole("button", { name: "Standard" }));
    click(box("Greek extra"));
    type("1 hour incall price in dollars", "400");
    await press("Save Standard");
    expect(toastError).toHaveBeenCalledWith("Add a price for Greek as an extra.");
    expect(calls.some((c) => c.op === "insert")).toBe(false);
  });
});
