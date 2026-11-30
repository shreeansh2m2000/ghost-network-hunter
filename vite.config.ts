/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Local dev only: serve /api/npi through the same proxy logic Vercel runs in production. */
function npiDevProxy(): Plugin {
  return {
    name: "npi-dev-proxy",
    configureServer(server) {
      server.middlewares.use("/api/npi", async (req, res) => {
        const mod = (await server.ssrLoadModule("/api/npi.ts")) as typeof import("./api/npi.js");
        const url = new URL(req.url ?? "", "http://localhost");
        const out = await mod.proxyNpi(Object.fromEntries(url.searchParams));
        res.statusCode = out.status;
        for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, String(v));
        res.end(JSON.stringify(out.body));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), npiDevProxy()],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "api/**/*.test.ts", "mcp/**/*.test.ts"],
    environment: "node",
  },
});
