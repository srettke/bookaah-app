import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WelcomeTour } from "@/components/app/welcome-tour";

function open(name = "Mia") {
  const onTab = vi.fn();
  const onFinish = vi.fn();
  render(<WelcomeTour name={name} onTab={onTab} onFinish={onFinish} />);
  return { onTab, onFinish };
}

const heading = (name: string) => screen.getByRole("heading", { name });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const RULE = "Put every booking in your calendar";

describe("welcome tour", () => {
  it("explains every tab in order, and texting the assistant, and ends on the reminder", () => {
    const { onTab, onFinish } = open();
    expect(heading("Welcome to Bookaah, Mia")).toBeTruthy();
    press("Show me");
    expect(heading("Home")).toBeTruthy();
    expect(onTab).toHaveBeenLastCalledWith("/app");

    press("Next");
    expect(heading("Just text your assistant")).toBeTruthy();
    expect(onTab).toHaveBeenLastCalledWith(null);

    press("Next");
    expect(heading("Messages")).toBeTruthy();
    expect(onTab).toHaveBeenLastCalledWith("/app/messages");

    press("Next");
    expect(heading("Calendar")).toBeTruthy();
    expect(onTab).toHaveBeenLastCalledWith("/app/calendar");
    expect(screen.getByText(RULE)).toBeTruthy();
    press("I’ll add every booking");

    for (const [tab, title] of [
      ["/app/services", "Services"],
      ["/app/clients", "Clients"],
      ["/app/settings", "Settings"],
    ]) {
      expect(heading(title!)).toBeTruthy();
      expect(onTab).toHaveBeenLastCalledWith(tab);
      press("Next");
    }

    expect(heading("The more you add, the better it does")).toBeTruthy();
    expect(onTab).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    expect(onFinish).not.toHaveBeenCalled();
    press("Start using Bookaah");
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("goes back a step", () => {
    open();
    press("Show me");
    press("Next");
    press("Back");
    expect(heading("Home")).toBeTruthy();
  });

  it("still shows the calendar rule when they skip, then ends there", () => {
    const { onTab, onFinish } = open();
    press("Skip");
    expect(heading("Calendar")).toBeTruthy();
    expect(onTab).toHaveBeenLastCalledWith("/app/calendar");
    expect(screen.getByText(RULE)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Skip" })).toBeNull();
    press("I’ll add every booking");
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("closes straight away when skipped after the calendar rule", () => {
    const { onFinish } = open();
    press("Show me");
    press("Next");
    press("Next");
    press("Next");
    press("I’ll add every booking");
    expect(heading("Services")).toBeTruthy();
    press("Skip");
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it("treats Escape as skip", () => {
    const { onFinish } = open();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(heading("Calendar")).toBeTruthy();
    expect(onFinish).not.toHaveBeenCalled();
  });

  it("welcomes them without a name when there isn’t one", () => {
    open("  ");
    expect(heading("Welcome to Bookaah")).toBeTruthy();
  });
});
