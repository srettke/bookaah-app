import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { auth, toastError } = vi.hoisted(() => ({
  auth: {
    signInWithOtp: vi.fn(async (_: unknown) => ({ data: {}, error: null as unknown })),
    verifyOtp: vi.fn(async (_: unknown) => ({ data: {}, error: null as unknown })),
  },
  toastError: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: (m: string) => toastError(m), success: vi.fn() }),
}));

const { PhoneSignIn } = await import("@/components/app/phone-sign-in");

function open(mode: "signin" | "signup" = "signin") {
  const onSignedIn = vi.fn();
  const onModeChange = vi.fn();
  render(<PhoneSignIn mode={mode} onModeChange={onModeChange} onSignedIn={onSignedIn} />);
  return { onSignedIn, onModeChange };
}
const typeIn = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  auth.signInWithOtp.mockClear();
  auth.verifyOtp.mockClear();
  auth.signInWithOtp.mockResolvedValue({ data: {}, error: null });
  auth.verifyOtp.mockResolvedValue({ data: {}, error: null });
  toastError.mockClear();
});

describe("signing in with a mobile", () => {
  it("texts a code to the number, then signs in with it", async () => {
    const { onSignedIn } = open();
    typeIn("Your mobile", "0417 000 111");
    press("Text me a code");
    await screen.findByRole("heading", { name: "Check your texts" });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      phone: "+61417000111",
      options: { shouldCreateUser: false },
    });
    expect(screen.getByText("0417 000 111")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Text me a new code in \d+s/ })).toBeTruthy();

    typeIn("Code from the text", "123 456");
    press("Sign in");
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledTimes(1));
    expect(auth.verifyOtp).toHaveBeenCalledWith({
      phone: "+61417000111",
      token: "123456",
      type: "sms",
    });
  });

  it("creates the account when signing up", async () => {
    open("signup");
    expect(screen.getByText(/Move my 1pm to 3pm/)).toBeTruthy();
    typeIn("Your mobile", "0417000111");
    press("Text me a code");
    await screen.findByRole("heading", { name: "Check your texts" });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      phone: "+61417000111",
      options: { shouldCreateUser: true },
    });
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
  });

  it("asks for an Australian mobile", () => {
    open();
    typeIn("Your mobile", "12345");
    press("Text me a code");
    expect(toastError).toHaveBeenCalledWith(
      "Enter your Australian mobile number, like 0412 345 678.",
    );
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("says when there's no account for the number", async () => {
    auth.signInWithOtp.mockResolvedValue({
      data: {},
      error: { status: 422, code: "otp_disabled", message: "Signups not allowed for otp" },
    });
    open();
    typeIn("Your mobile", "0417 000 111");
    press("Text me a code");
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "There’s no account for that number yet. Check it, or create an account.",
      ),
    );
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeTruthy();
  });

  it("refuses a wrong code and lets them change the number", async () => {
    auth.verifyOtp.mockResolvedValue({ data: {}, error: { status: 403, code: "otp_expired" } });
    const { onSignedIn } = open();
    typeIn("Your mobile", "0417 000 111");
    press("Text me a code");
    await screen.findByRole("heading", { name: "Check your texts" });
    typeIn("Code from the text", "999999");
    press("Sign in");
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(expect.stringMatching(/isn’t right/)),
    );
    expect(onSignedIn).not.toHaveBeenCalled();
    press("Use a different number");
    expect(screen.getByLabelText("Your mobile")).toBeTruthy();
  });

  it("asks for all six digits", async () => {
    open();
    typeIn("Your mobile", "0417 000 111");
    press("Text me a code");
    await screen.findByRole("heading", { name: "Check your texts" });
    typeIn("Code from the text", "123");
    press("Sign in");
    expect(toastError).toHaveBeenCalledWith("Enter the 6-digit code from the text.");
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });

  it("switches between signing in and creating an account", () => {
    const { onModeChange } = open();
    press("New here? Create an account");
    expect(onModeChange).toHaveBeenCalledWith("signup");
  });

  it("links the terms and privacy policy when creating an account", () => {
    open("signup");
    const terms = screen.getByRole("link", { name: "Terms and Conditions" });
    expect(terms).toHaveAttribute("href", "/terms");
    expect(terms).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy",
    );
  });

  it("doesn't show the agreement when signing in", () => {
    open("signin");
    expect(screen.queryByRole("link", { name: "Terms and Conditions" })).toBeNull();
  });
});
