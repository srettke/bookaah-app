import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const DIR = "drizzle/migrations";
const files = readdirSync(DIR)
  .filter((f) => /^\d{4}_.+\.sql$/.test(f))
  .sort();
const sql = (f: string) => readFileSync(`${DIR}/${f}`, "utf8");
const all = files.map(sql).join("\n");

/** From 0010 on, this Supabase project gives new tables no privileges unless a migration does. */
const FIRST_WITHOUT_DEFAULT_GRANTS = 10;

describe("database migrations", () => {
  it("give the server access to every table made since 0010", () => {
    const recent = files.filter((f) => Number(f.slice(0, 4)) >= FIRST_WITHOUT_DEFAULT_GRANTS);
    const tables = recent.flatMap((f) =>
      [...sql(f).matchAll(/CREATE TABLE (?:IF NOT EXISTS )?public\.(\w+)/gi)].map((m) => m[1]),
    );
    expect(tables).toContain("server_keys");
    for (const table of tables) {
      const grant = new RegExp(`GRANT[^;]*ON public\\.${table}\\b[^;]*\\bservice_role\\b`, "i");
      expect(all, `no GRANT ... TO service_role for ${table}`).toMatch(grant);
    }
  });

  it("leave her own Me conversation out of the icon number and unread counts", () => {
    for (const fn of ["badge_count", "unread_texts"]) {
      const defs = all.split(new RegExp(`CREATE OR REPLACE FUNCTION public\\.${fn}\\(`)).slice(1);
      expect(defs.length, fn).toBeGreaterThan(0);
      const latest = (defs.at(-1) ?? "").split("$$;")[0];
      expect(latest, fn).toMatch(/NOT c\.is_me/);
    }
  });

  it("are numbered without gaps", () => {
    files.forEach((f, i) => expect(Number(f.slice(0, 4)), f).toBe(i));
  });
});
