import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Bookaah runs on Cloudflare Workers. `vite build` writes the Worker to .output/ plus a deploy
// config that `wrangler deploy` picks up on its own. Settings: see README, "Settings".
export default defineConfig(({ command, mode }) => {
  // The two public values (Supabase address and publishable key), read at build time from
  // .env locally, or from the build variables in Cloudflare.
  const env = loadEnv(mode, process.cwd(), "VITE_");

  if (command === "serve") {
    // Local development: server code reads its settings from process.env, as on Cloudflare.
    for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ""))) {
      process.env[key] ??= value;
    }
  }

  return {
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // src/server.ts wraps TanStack Start's server entry with Bookaah's error page.
        server: { entry: "server" },
        // Code under a server/ folder, or importing "server-only", never reaches the browser.
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
      }),
      ...(command === "build"
        ? [
            nitro({
              preset: "cloudflare-module",
              // The job that runs every minute (wrangler.jsonc, "triggers"): the AI's replies.
              plugins: ["./src/nitro/every-minute.ts"],
              cloudflare: {
                nodeCompat: true,
                deployConfig: true,
                // Name, date and other Worker settings live in wrangler.jsonc, merged in here.
                wrangler: {
                  // The server reads the same public values as the browser.
                  vars: {
                    SUPABASE_URL: env["VITE_SUPABASE_URL"] ?? "",
                    SUPABASE_PUBLISHABLE_KEY: env["VITE_SUPABASE_PUBLISHABLE_KEY"] ?? "",
                  },
                },
              },
            }),
          ]
        : []),
      viteReact(),
    ],
    css: { transformer: "lightningcss" },
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
  };
});
