import { fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { insertInto } from "@/lib/compose";

const { profile } = vi.hoisted(() => ({
  profile: {
    current: {
      personal_link: "https://example.com/mia",
      templates: { not_working: "Off today, back tomorrow.", arrival: "", deposit: "" },
    } as Record<string, unknown>,
  },
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/use-app-data", () => ({ useProfile: () => ({ data: profile.current }) }));

const { AddToText } = await import("@/components/app/add-to-text");

function Box({ start = "", onLink }: { start?: string; onLink?: () => void }) {
  const [value, setValue] = useState(start);
  const box = useRef<HTMLTextAreaElement>(null);
  return (
    <>
      <textarea
        ref={box}
        aria-label="Message"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <AddToText box={box} value={value} onChange={setValue} {...(onLink ? { onLink } : {})} />
    </>
  );
}

const message = () => (screen.getByLabelText("Message") as HTMLTextAreaElement).value;
function openMenu() {
  fireEvent.keyDown(screen.getByRole("button", { name: "Add a template or your profile link" }), {
    key: "Enter",
  });
}

describe("putting things into a message", () => {
  it("adds at the cursor with spaces where needed", () => {
    expect(insertInto("", "link")).toEqual({ text: "link", caret: 4 });
    expect(insertInto("Hi there", "link")).toEqual({ text: "Hi there link", caret: 13 });
    expect(insertInto("Hi there", "link", 2)).toEqual({ text: "Hi link there", caret: 7 });
    expect(insertInto("Hi there ", " link ")).toEqual({ text: "Hi there link", caret: 13 });
    expect(insertInto("Hi XX there", "link", 3, 5)).toEqual({ text: "Hi link there", caret: 7 });
    expect(insertInto("Hi", "   ")).toEqual({ text: "Hi", caret: 2 });
    expect(insertInto("Hi", "link", 99)).toEqual({ text: "Hi link", caret: 7 });
  });
});

describe("Add menu", () => {
  it("adds the profile link to the message", () => {
    render(<Box start="See my profile:" />);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /Profile link/ }));
    expect(message()).toBe("See my profile: https://example.com/mia");
  });

  it("adds at the cursor once they’ve been in the box", () => {
    render(<Box start="Hi there" />);
    const box = screen.getByLabelText("Message") as HTMLTextAreaElement;
    fireEvent.focus(box);
    box.setSelectionRange(2, 2);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /Profile link/ }));
    expect(message()).toBe("Hi https://example.com/mia there");
  });

  it("lists only saved templates and adds the one picked", () => {
    render(<Box />);
    openMenu();
    expect(screen.queryByRole("menuitem", { name: /Client arrived reply/ })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: /Not working/ }));
    expect(message()).toBe("Off today, back tomorrow.");
  });

  it("hands the link over where it’s sent another way", () => {
    const onLink = vi.fn();
    render(<Box start="Working today" onLink={onLink} />);
    openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: /Profile link/ }));
    expect(onLink).toHaveBeenCalledTimes(1);
    expect(message()).toBe("Working today");
  });

  it("says where to set things up when there’s nothing saved", () => {
    profile.current = { personal_link: "", templates: {} };
    render(<Box />);
    openMenu();
    expect(screen.getByText("Add it in Settings first")).toBeTruthy();
    expect(screen.getByText("Write them in Settings, under Message templates")).toBeTruthy();
  });
});
