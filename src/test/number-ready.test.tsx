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

const { NumberReady, numberReadyShown, smsLink } = await import("@/components/app/number-ready");

describe("Your number is ready", () => {
  it("shows the number, turns the assistant on, and doesn't show again on this phone", async () => {
    const onClose = vi.fn();
    const profile = { id: "p1", ai_on: false, assistant_name: "Jess" } as never;
    expect(numberReadyShown("+61412345678")).toBe(false);
    render(<NumberReady number="+61412345678" profile={profile} onClose={onClose} />);
    expect(screen.getByText("0412 345 678")).toBeTruthy();
    expect(
      screen.getByText(/We recommend having Jess turned on whenever you’re not working/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Turn my assistant on" }));
    expect(await screen.findByText("Go on, have a go")).toBeTruthy();
    expect(updates).toEqual([{ ai_on: true }]);
    expect(screen.getByText("“Put a test booking in at 12pm tomorrow”")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Text it now" }).getAttribute("href")).toMatch(
      /^sms:\+61412345678[?&]body=Put%20a%20test%20booking/,
    );
    fireEvent.click(screen.getByRole("button", { name: "Maybe later" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(numberReadyShown("+61412345678")).toBe(true);
  });
});

describe("the text link", () => {
  it("opens Messages with the text ready, the iPhone way or the Android way", () => {
    expect(smsLink("+61412345678", "Hi there", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe(
      "sms:+61412345678&body=Hi%20there",
    );
    expect(smsLink("+61412345678", "Hi there", "Mozilla/5.0 (Linux; Android 15)")).toBe(
      "sms:+61412345678?body=Hi%20there",
    );
  });
});
