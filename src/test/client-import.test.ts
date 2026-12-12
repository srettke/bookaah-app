import { describe, expect, it } from "vitest";

import {
  fileKind,
  importPlan,
  mergeReadings,
  readContactsFile,
  readScreenshotAnswer,
  readTextBackup,
  TextBackupReader,
} from "@/lib/client-import";

const VCF = [
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:Smith;Tom;;;",
  "FN:Tom Smith",
  "TEL;type=CELL;type=VOICE;type=pref:0412 345 678",
  "TEL;type=HOME:(08) 9123 4567",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:2.1",
  "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:;=4A=6F=C3=A9;;;",
  "TEL;CELL:+61 423 456 789",
  "END:VCARD",
  "BEGIN:VCARD",
  "VERSION:3.0",
  "FN:Ben",
  "item1.TEL:+614 3445 6789",
  "END:VCARD",
  "BEGIN:VCARD",
  "FN:Folded",
  "TEL:0400",
  " 111222",
  "END:VCARD",
].join("\r\n");

describe("readContactsFile", () => {
  it("keeps Australian mobiles with their names and skips landlines", () => {
    const r = readContactsFile(VCF);
    expect(r.found.map((f) => [f.phone, f.name])).toEqual([
      ["+61412345678", "Tom Smith"],
      ["+61423456789", "Joé"],
      ["+61434456789", "Ben"],
      ["+61400111222", "Folded"],
    ]);
    expect(r.skipped).toBe(1);
    expect(r.found[0]?.sources).toEqual(["contacts"]);
  });
});

const XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<smses count="5">
  <sms protocol="0" address="+61412345678" date="1765500000000" type="1" body="Free tonight?" contact_name="Tom &amp; Co" />
  <sms protocol="0" address="0412 345 678" date="1765600000000" type="2" body="Yes x" contact_name="(Unknown)" />
  <sms protocol="0" address="0499888777" date="1765400000000" type="1" body="hi" contact_name="(Unknown)" />
  <sms protocol="0" address="Telstra" date="1765400000000" type="1" body="Your bill" contact_name="(Unknown)" />
  <mms date="1765700000" address="+61499888777~+61455666777" contact_name="A, B"><parts><part data="AAAA&lt;sms " /></parts></mms>
</smses>`;

describe("readTextBackup", () => {
  it("counts texts per number, keeps the latest date and a name only from one-to-one texts", () => {
    const r = readTextBackup(XML);
    const tom = r.found.find((f) => f.phone === "+61412345678");
    expect(tom).toMatchObject({ name: "Tom & Co", texts: 2 });
    expect(tom?.lastAt).toBe(new Date(1765600000000).toISOString());
    const other = r.found.find((f) => f.phone === "+61499888777");
    expect(other).toMatchObject({ name: "", texts: 2 });
    expect(other?.lastAt).toBe(new Date(1765700000000).toISOString());
    expect(r.found.find((f) => f.phone === "+61455666777")?.name).toBe("");
    expect(r.skipped).toBe(1);
  });

  it("reads the same when the file arrives in small pieces", () => {
    const reader = new TextBackupReader();
    for (let i = 0; i < XML.length; i += 7) reader.push(XML.slice(i, i + 7));
    const pieces = reader.done();
    expect(mergeReadings([pieces])).toEqual(mergeReadings([readTextBackup(XML)]));
    expect(reader.messages).toBe(5);
  });
});

describe("readScreenshotAnswer", () => {
  it("keeps clear Australian mobiles from the AI's answer", () => {
    const r = readScreenshotAnswer(
      JSON.stringify({
        entries: [
          { phone: "0412 345 678", name: "Tom" },
          { phone: "0412 345 678", name: "" },
          { phone: "13 22 00", name: "Bank" },
          { phone: "+61 455 666 777", name: "0455 666 777" },
        ],
      }),
    );
    expect(r.found.map((f) => [f.phone, f.name])).toEqual([
      ["+61412345678", "Tom"],
      ["+61455666777", ""],
    ]);
    expect(r.skipped).toBe(1);
  });

  it("finds nothing in an answer it can't read", () => {
    expect(readScreenshotAnswer("not json").found).toEqual([]);
    expect(readScreenshotAnswer({ entries: "x" }).found).toEqual([]);
  });
});

describe("mergeReadings and importPlan", () => {
  it("merges sources by number, most texted (then most recent) first", () => {
    const merged = mergeReadings([readContactsFile(VCF), readTextBackup(XML)]);
    expect(merged[0]?.phone).toBe("+61499888777");
    expect(merged.find((f) => f.phone === "+61412345678")).toMatchObject({
      phone: "+61412345678",
      name: "Tom Smith",
      texts: 2,
      sources: ["contacts", "texts"],
    });
  });

  it("leaves out clients she already has and her own numbers", () => {
    const merged = mergeReadings([readContactsFile(VCF)]);
    const plan = importPlan(merged, ["+61423456789"], ["+61434456789", null]);
    expect(plan.already).toBe(1);
    expect(plan.fresh.map((f) => f.phone)).toEqual(["+61400111222", "+61412345678"]);
  });

  it("tells files apart", () => {
    expect(fileKind("Contacts.vcf", "")).toBe("contacts");
    expect(fileKind("export", "BEGIN:VCARD")).toBe("contacts");
    expect(fileKind("sms-20261212.xml", "")).toBe("texts");
    expect(fileKind("IMG_1234.PNG", "")).toBe("image");
    expect(fileKind("notes.txt", "hello")).toBeNull();
  });
});
