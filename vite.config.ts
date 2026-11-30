/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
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

/** Local dev only: serve POST /api/geocode through the same logic Vercel runs in production. */
function geocodeDevProxy(): Plugin {
  return {
    name: "geocode-dev-proxy",
    configureServer(server) {
      server.middlewares.use("/api/geocode", async (req, res) => {
        const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
          res.statusCode = status;
          for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
          res.end(JSON.stringify(body));
        };
        if (req.method !== "POST") return send(405, { error: { code: "METHOD", message: "Use POST." } }, { Allow: "POST" });
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 64_000) return send(413, { error: { code: "BAD_INPUT", message: "Request too large." } });
        }
        let body: unknown = null;
        try {
          body = JSON.parse(raw);
        } catch {
          body = null;
        }
        const mod = (await server.ssrLoadModule("/api/geocode.ts")) as typeof import("./api/geocode.js");
        const out = await mod.geocode(body);
        send(out.status, out.body, out.headers);
      });
    },
  };
}

/** Local dev only: serve POST /api/geocode-intl (OpenStreetMap Nominatim) through the same logic Vercel runs. */
function geocodeIntlDevProxy(): Plugin {
  return {
    name: "geocode-intl-dev-proxy",
    configureServer(server) {
      server.middlewares.use("/api/geocode-intl", async (req, res) => {
        const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
          res.statusCode = status;
          for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
          res.end(JSON.stringify(body));
        };
        if (req.method !== "POST") return send(405, { error: { code: "METHOD", message: "Use POST." } }, { Allow: "POST" });
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 64_000) return send(413, { error: { code: "BAD_INPUT", message: "Request too large." } });
        }
        let body: unknown = null;
        try {
          body = JSON.parse(raw);
        } catch {
          body = null;
        }
        const mod = (await server.ssrLoadModule("/api/geocode-intl.ts")) as typeof import("./api/geocode-intl.js");
        const out = await mod.geocodeIntl(body);
        send(out.status, out.body, out.headers);
      });
    },
  };
}

/** Local dev only: serve POST /api/extract through the same logic Vercel runs. The key stays server-side. */
function extractDevProxy(): Plugin {
  return {
    name: "extract-dev-proxy",
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), "");
      server.middlewares.use("/api/extract", async (req, res) => {
        const mod = (await server.ssrLoadModule("/api/extract.ts")) as typeof import("./api/extract.js");
        const send = (out: { status: number; body: unknown; headers: Record<string, string> }) => {
          res.statusCode = out.status;
          for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, String(v));
          res.end(JSON.stringify(out.body));
        };
        const err = (status: number, code: string, message: string) =>
          send({ status, body: { error: { code, message } }, headers: { "Content-Type": "application/json; charset=utf-8" } });
        if (req.method !== "POST") return err(405, "METHOD", "Use POST.");
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          size += (chunk as Buffer).length;
          if (size > 4_500_000) return err(413, "IMAGE_TOO_LARGE", "Request body is over 4.5 MB.");
          chunks.push(chunk as Buffer);
        }
        let body: unknown = null;
        try {
          body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          body = null;
        }
        send(await mod.extract(body, { env: { NVIDIA_API_KEY: env.NVIDIA_API_KEY }, ip: req.socket.remoteAddress ?? "local" }));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), npiDevProxy(), geocodeDevProxy(), geocodeIntlDevProxy(), extractDevProxy()],
  // MapLibre is a large, lazy-loaded chunk that only loads on #/map.
  build: { chunkSizeWarningLimit: 1200 },
  test: {
    include: ["src/**/*.test.{ts,tsx}", "api/**/*.test.ts", "mcp/**/*.test.ts"],
    environment: "node",
  },
});
