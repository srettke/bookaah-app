import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { newTextNotification, parsePreview, testNotification } from "@/lib/notify";
import { keyChanged, pushSupportFrom, showBadge } from "@/lib/push-support";

const { push, updates } = vi.hoisted(() => ({
  push: {
    current: {
      state: "off",
      busy: false,
      turnOn: vi.fn(),
      turnOff: vi.fn(),
      sendTest: vi.fn(),
    } as Record<string, unknown>,
  },
  updates: [] as unknown[],
}));
vi.mock("@/hooks/use-push", () => ({ usePush: () => push.current }));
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

const { NotificationsSection } = await import("@/components/app/notifications-section");
const profile = { id: "p1", notify_preview: "private" } as never;

describe("what a notification says", () => {
  const from = { clientId: "c1", name: "Dave" };

  it("gives nothing away by default", () => {
    expect(parsePreview(undefined)).toBe("private");
    expect(parsePreview("anything")).toBe("private");
    expect(newTextNotification("private", from, "Are you free at 3?", 2)).toEqual({
      title: "Bookaah",
      body: "New text",
      tag: "texts",
      url: "/app/messages",
      badge: 2,
    });
  });

  it("names the client, or shows the text, only when chosen", () => {
    expect(newTextNotification("sender", from, "Are you free at 3?", 1)).toMatchObject({
      title: "Bookaah",
      body: "New text from Dave",
      url: "/app/messages/c1",
    });
    expect(newTextNotification("full", from, "Are   you\nfree at 3?", 1)).toMatchObject({
      title: "Dave",
      body: "Are you free at 3?",
      tag: "text-c1",
    });
    const long = newTextNotification("full", from, "x".repeat(300), 1).body;
    expect(long.length).toBe(140);
    expect(long.endsWith("…")).toBe(true);
  });

  it("has a test notification that opens Settings and shows on the icon's number", () => {
    expect(testNotification(0)).toMatchObject({ url: "/app/settings", badge: 1 });
    expect(testNotification(2).badge).toBe(3);
  });
});

describe("whether this phone can get notifications", () => {
  const full = {
    serviceWorker: true,
    pushManager: true,
    notification: true,
    ios: false,
    standalone: false,
  };

  it("works where the browser has the parts", () => {
    expect(pushSupportFrom(full)).toBe("supported");
    expect(pushSupportFrom({ ...full, ios: true, standalone: true })).toBe("supported");
  });

  it("tells an iPhone to add Bookaah to the Home Screen first, or to update", () => {
    const iphone = { ...full, pushManager: false, ios: true };
    expect(pushSupportFrom(iphone)).toBe("install-first");
    expect(pushSupportFrom({ ...iphone, standalone: true })).toBe("update-phone");
    expect(pushSupportFrom({ ...full, pushManager: false })).toBe("unsupported");
  });

  it("notices a subscription made with a different key", () => {
    const key = new Uint8Array([4, 1, 2, 3]);
    expect(keyChanged(null, key)).toBe(false);
    expect(keyChanged(new Uint8Array([4, 1, 2, 3]).buffer, key)).toBe(false);
    expect(keyChanged(new Uint8Array([4, 1, 2, 9]).buffer, key)).toBe(true);
  });

  it("puts the count on the app icon, and clears it at nought", () => {
    const set = vi.fn(() => Promise.resolve());
    const clear = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { setAppBadge: set, clearAppBadge: clear });
    showBadge(3);
    showBadge(0);
    expect(set).toHaveBeenCalledWith(3);
    expect(clear).toHaveBeenCalledTimes(1);
  });
});

describe("Notifications in Settings", () => {
  beforeEach(() => {
    updates.length = 0;
    push.current = { ...push.current, state: "off", busy: false };
  });

  it("turns this phone's notifications on", () => {
    render(<NotificationsSection profile={profile} />);
    fireEvent.click(screen.getByRole("switch", { name: "Notifications on this phone" }));
    expect(push.current["turnOn"]).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Send me a test notification" })).toBeNull();
  });

  it("offers a test once they're on", () => {
    push.current = { ...push.current, state: "on" };
    render(<NotificationsSection profile={profile} />);
    expect(screen.getByRole("switch", { name: "Notifications on this phone" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Send me a test notification" }));
    expect(push.current["sendTest"]).toHaveBeenCalled();
  });

  it("explains how to add Bookaah to an iPhone's Home Screen first", () => {
    push.current = { ...push.current, state: "install-first" };
    render(<NotificationsSection profile={profile} />);
    expect(screen.getByText(/Tap Add to Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole("switch")).toBeNull();
  });

  it("says how to unblock them", () => {
    push.current = { ...push.current, state: "blocked" };
    render(<NotificationsSection profile={profile} />);
    expect(screen.getByText(/Settings › Notifications › Bookaah/)).toBeInTheDocument();
  });

  it("saves what a locked phone shows", () => {
    render(<NotificationsSection profile={profile} />);
    expect(screen.getByRole("button", { name: "Just “New text”" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Who it’s from" }));
    expect(updates).toEqual([{ notify_preview: "sender" }]);
  });
});
