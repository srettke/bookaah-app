import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { updates } = vi.hoisted(() => ({ updates: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      update: (patch: unknown) => {
        updates.push(patch);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
  },
}));
vi.mock("@/hooks/use-app-data", () => ({
  useSave: () => async (work: PromiseLike<unknown>) => {
    await work;
    return true;
  },
}));

const { NumberReady, numberReadyShown } = await import("@/components/app/number-ready");

describe("Your number is ready", () => {
  it("shows the number, turns the assistant on, and doesn't show again on this phone", async () => {
    const onClose = vi.fn();
    const profile = { id: "p1", ai_on: false, assistant_name: "Jess" } as never;
    expect(numberReadyShown("+61412345678")).toBe(false);
    render(<NumberReady number="+61412345678" profile={profile} onClose={onClose} />);
    expect(screen.getByText("0412 345 678")).toBeTruthy();
    expect(
      screen.getByText(/We recommend having Jess on whenever you’re not working/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Turn my assistant on" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(updates).toEqual([{ ai_on: true }]);
    expect(numberReadyShown("+61412345678")).toBe(true);
  });
});
