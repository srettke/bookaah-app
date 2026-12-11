import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";

import { mobileMessageAuth } from "@/lib/mobile-message.server";

describe("Mobile Message login", () => {
  afterEach(() => {
    delete process.env["MOBILE_MESSAGE_API_USERNAME"];
    delete process.env["MOBILE_MESSAGE_API_PASSWORD"];
  });

  it("is missing until both the username and password are set", () => {
    process.env["MOBILE_MESSAGE_API_USERNAME"] = "user123";
    expect(mobileMessageAuth()).toBeNull();
  });

  it("logs in with basic auth", () => {
    process.env["MOBILE_MESSAGE_API_USERNAME"] = "user123";
    process.env["MOBILE_MESSAGE_API_PASSWORD"] = "mypassword";
    expect(mobileMessageAuth()).toBe(
      `Basic ${Buffer.from("user123:mypassword").toString("base64")}`,
    );
  });
});

describe("Database setup file", () => {
  it("includes every migration, so a new Supabase project gets the whole database", () => {
    const setup = readFileSync("supabase/setup.sql", "utf8");
    const migrations = readdirSync("drizzle/migrations").filter((f) => /^\d{4}_.+\.sql$/.test(f));
    expect(migrations.length).toBeGreaterThan(0);
    for (const file of migrations) {
      expect(setup, `${file} is missing: run bun run db:setup-sql`).toContain(
        `-- ===== ${file} =====`,
      );
    }
  });
});
