import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { upserts } = vi.hoisted(() => ({ upserts: [] as unknown[] }));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (opts: unknown) => opts,
  Link: ({ children }: { children: unknown }) => <a>{children as never}</a>,
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: async () => {} }),
}));
vi.mock("@/lib/client-import.functions", () => ({ readScreenshots: vi.fn() }));
vi.mock("@/hooks/use-app-data", () => ({
  useProfile: () => ({ data: { primary_mobile: "+61417969021" } }),
  useAccount: () => ({ data: { bookaah_number: "+61420166231" } }),
  useClients: () => ({ data: [{ location: "Perth" }] }),
  useWorkPeriods: () => ({ data: [] }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ limit: async () => ({ data: [{ phone: "+61423456789" }], error: null }) }),
      upsert: async (rows: unknown) => {
        upserts.push(rows);
        return { error: null };
      },
    }),
  },
}));

// jsdom's files have no .text(); every phone browser Bookaah supports does.
if (!Blob.prototype.text) {
  Blob.prototype.text = function text(this: Blob) {
    return new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsText(this);
    });
  };
}

const { ImportClients } = await import("@/routes/_authenticated/app/clients_.import");

const VCF = [
  "BEGIN:VCARD",
  "FN:Tom",
  "TEL:0412 345 678",
  "END:VCARD",
  "BEGIN:VCARD",
  "FN:Already",
  "TEL:0423 456 789",
  "END:VCARD",
  "BEGIN:VCARD",
  "FN:Me",
  "TEL:0417 969 021",
  "END:VCARD",
].join("\n");

describe("Import clients screen", () => {
  it("reads a contacts file, leaves out clients she has and her own number, and imports with a place", async () => {
    const { container } = render(<ImportClients />);
    const input = container.querySelector('input[accept^=".vcf"]') as HTMLInputElement;
    const file = new File([VCF], "Contacts.vcf", { type: "text/vcard" });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByText("1 new number found")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("1 is already in your clients.")).toBeTruthy());
    expect(screen.getByText("Tom")).toBeTruthy();
    expect(screen.queryByText("Me")).toBeNull();

    fireEvent.change(screen.getByLabelText("Where are these clients?"), {
      target: { value: "Melbourne" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Import 1 client" }));
    await waitFor(() =>
      expect(upserts).toEqual([
        [{ phone: "+61412345678", nickname: "Tom", location: "Melbourne" }],
      ]),
    );
    expect(await screen.findByText("1 client imported as Melbourne.")).toBeTruthy();
  });
});
