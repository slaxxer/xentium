import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

/**
 * Write `.br` and `.gz` next to every text file of the build, for the API to serve
 * (apps/api/src/app/serveWeb.ts `servePrecompressed`). index.html stays out: the API
 * rewrites it per request, and compresses that answer itself.
 */
function precompress(): Plugin {
  const TEXT = /\.(js|css|json|svg|webmanifest|txt)$/;
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
    const file = resolve(dir, name);
    return statSync(file).isDirectory() ? walk(file) : [file];
  });
  return {
    name: "xentium-precompress",
    apply: "build",
    closeBundle() {
      for (const file of walk(resolve(__dirname, "dist"))) {
        if (!TEXT.test(file) || statSync(file).size < 1024) continue;
        const bytes = readFileSync(file);
        writeFileSync(`${file}.br`, brotliCompressSync(bytes, {
          params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length },
        }));
        writeFileSync(`${file}.gz`, gzipSync(bytes, { level: 9 }));
      }
    },
  };
}

/**
 * Dev parity for production SEO serving (apps/api/src/app/serveWeb.ts): injects
 * the canonical + Open Graph tags into the served index.html using the site URL
 * configured during install, so `view-source` / unfurlers see them on :5173 too.
 * Best-effort — silently no-ops if the API is down or the site isn't installed.
 */
function seoMetaDev(): Plugin {
  return {
    name: "xentium-seo-meta-dev",
    apply: "serve",
    transformIndexHtml: {
      order: "post",
      async handler(html, ctx) {
        try {
          const res = await fetch("http://localhost:4000/api/site/config", {
            signal: AbortSignal.timeout(800),
          });
          if (!res.ok) return html;
          const cfg = (await res.json()) as { siteUrl?: string; siteName?: string };
          const base = (cfg.siteUrl ?? "").replace(/\/+$/, "");
          if (!base) return html;
          const pathname = (ctx.originalUrl ?? "/").split("?")[0];
          const href = new URL(pathname, base + "/").toString();
          const name = cfg.siteName || "Xentium";
          // Swap the static <title> to the site name (parity with the prod
          // serveWeb.ts path) so view-source shows the configured name. Escape
          // the raw string replace (Vite auto-escapes the tag attrs below).
          const safeName = name.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const titled = html.replace(/<title>[^<]*<\/title>/i, `<title>${safeName}</title>`);
          return {
            html: titled,
            tags: [
              { tag: "link", attrs: { rel: "canonical", href }, injectTo: "head" },
              { tag: "meta", attrs: { property: "og:url", content: href }, injectTo: "head" },
              { tag: "meta", attrs: { property: "og:type", content: "website" }, injectTo: "head" },
              { tag: "meta", attrs: { property: "og:site_name", content: name }, injectTo: "head" },
              { tag: "meta", attrs: { property: "og:title", content: name }, injectTo: "head" },
              { tag: "meta", attrs: { name: "twitter:card", content: "summary" }, injectTo: "head" },
            ],
          };
        } catch {
          return html; // API unreachable / pre-install — leave the head untouched
        }
      },
    },
  };
}

const API_URL = process.env.XT_API_URL ?? "http://localhost:4000";

export default defineConfig({
  plugins: [react(), seoMetaDev(), precompress()],
  resolve: {
    alias: {
      "@web/lib":        resolve(__dirname, "src/lib"),
      "@web/hooks":      resolve(__dirname, "src/hooks"),
      "@web/plugins":    resolve(__dirname, "src/plugins"),
      "@web/components": resolve(__dirname, "src/components"),
      "@web/layout":     resolve(__dirname, "src/layout"),
    },
  },
  server: {
    host: '0.0.0.0',
    // The e2e suite runs its own stack beside the dev one (e2e/e2eEnv.mjs).
    port: Number(process.env.XT_WEB_PORT ?? 5173),
    strictPort: !!process.env.XT_WEB_PORT,
    // The dev instance can be reached through dev.xentium.org (nginx on the VPS →
    // an SSH tunnel to this machine). Vite refuses unknown Host headers otherwise.
    allowedHosts: ['dev.xentium.org'],
    proxy: { "/api": API_URL, "/uploads": API_URL },
  },
  optimizeDeps: { exclude: ["@xentium/ui", "@xentium/contracts", "@xentium/sdk"] },
});
