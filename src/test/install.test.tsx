import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { InstallPlatform } from "@/lib/install";

const { platform, prompt, push } = vi.hoisted(() => ({
  platform: { current: "ios-safari" as InstallPlatform },
  prompt: { available: false, accept: vi.fn(async () => true) },
  push: { current: { state: "off", busy: false, turnOn: vi.fn() } as Record<string, unknown> },
}));

vi.mock("@/lib/install", async (original) => ({
  ...(await original<typeof import("@/lib/install")>()),
  installPlatform: () => platform.current,
  canPromptInstall: () => prompt.available,
  promptInstall: prompt.accept,
  watchInstallPrompt: () => () => {},
}));
vi.mock("@/hooks/use-push", () => ({ usePush: () => push.current }));

const { InstallGuide, HomeScreenReminder, NotificationsNudge } =
  await import("@/components/app/install-guide");
const install = await vi.importActual<typeof import("@/lib/install")>("@/lib/install");

describe("which steps someone sees", () => {
  const env = { standalone: false, ios: false, iosSafari: false, android: false };

  it("picks the steps for the phone and browser", () => {
    expect(install.installPlatformFrom({ ...env, standalone: true, ios: true })).toBe("installed");
    expect(install.installPlatformFrom({ ...env, ios: true, iosSafari: true })).toBe("ios-safari");
    expect(install.installPlatformFrom({ ...env, ios: true })).toBe("ios-other");
    expect(install.installPlatformFrom({ ...env, android: true })).toBe("android");
    expect(install.installPlatformFrom(env)).toBe("desktop");
  });

  it("opens the guide until it's done, and holds it back after Later until next time", () => {
    localStorage.clear();
    sessionStorage.clear();
    expect(install.shouldOpenInstallGuide()).toBe(true);
    install.markHomeScreenLater();
    expect(install.shouldOpenInstallGuide()).toBe(false);
    sessionStorage.clear();
    expect(install.shouldOpenInstallGuide()).toBe(true);
    install.markHomeScreenDone();
    expect(install.homeScreenDone()).toBe(true);
    expect(install.shouldOpenInstallGuide()).toBe(false);
  });
});

describe("Home Screen guide", () => {
  beforeEach(() => {
    prompt.available = false;
    prompt.accept.mockClear();
  });

  it("walks an iPhone through Share and Add to Home Screen", () => {
    platform.current = "ios-safari";
    const onClose = vi.fn();
    render(<InstallGuide onClose={onClose} />);
    expect(screen.getByRole("heading", { name: "Put Bookaah on your Home Screen" })).toBeVisible();
    expect(screen.getByText(/Tap the Share button\. On newer iPhones, tap •••/)).toBeVisible();
    expect(screen.getByText(/Tap Add to Home Screen/)).toBeVisible();
    expect(screen.getByText(/sign in with your mobile/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "I’ve added it" }));
    expect(onClose).toHaveBeenCalledWith("done");
  });

  it("lets them put it off", () => {
    platform.current = "ios-safari";
    const onClose = vi.fn();
    render(<InstallGuide onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(onClose).toHaveBeenCalledWith("later");
  });

  it("sends other iPhone browsers to Safari, with the link to copy", () => {
    platform.current = "ios-other";
    render(<InstallGuide onClose={vi.fn()} />);
    expect(screen.getByText(/open Safari and paste it in/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeVisible();
  });

  it("uses Chrome's own prompt on Android when it's offered", async () => {
    platform.current = "android";
    prompt.available = true;
    const onClose = vi.fn();
    render(<InstallGuide onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Add to Home screen" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledWith("done"));
    expect(prompt.accept).toHaveBeenCalled();
  });

  it("shows Android's menu steps when Chrome hasn't offered its prompt", () => {
    platform.current = "android";
    render(<InstallGuide onClose={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Add to Home screen" })).toBeNull();
    expect(screen.getByText(/Tap ⋮ at the top right of Chrome/)).toBeVisible();
  });

  it("tells someone on a computer to open Bookaah on their phone", () => {
    platform.current = "desktop";
    const onClose = vi.fn();
    render(<InstallGuide onClose={onClose} />);
    expect(screen.getByRole("heading", { name: "Bookaah lives on your phone" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(onClose).toHaveBeenCalledWith("done");
  });

  it("shows nothing in the Home Screen app", () => {
    platform.current = "installed";
    const { container } = render(<InstallGuide onClose={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("reminders on Home", () => {
  it("opens the guide from the Home reminder", () => {
    const onShow = vi.fn();
    render(<HomeScreenReminder onShow={onShow} />);
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    expect(onShow).toHaveBeenCalled();
  });

  it("asks once to turn notifications on in the Home Screen app", () => {
    localStorage.clear();
    const { unmount } = render(<NotificationsNudge />);
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
    expect(push.current["turnOn"]).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByText("Turn on notifications")).toBeNull();
    unmount();
    render(<NotificationsNudge />);
    expect(screen.queryByText("Turn on notifications")).toBeNull();
  });

  it("doesn't ask once notifications are on", () => {
    localStorage.clear();
    push.current = { ...push.current, state: "on" };
    render(<NotificationsNudge />);
    expect(screen.queryByText("Turn on notifications")).toBeNull();
  });
});
