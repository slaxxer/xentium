import express, { type Express, type Request, type RequestHandler, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { pluginWebUrl } from "@xentium/contracts";
import { env, isProd } from "../config/env.js";
import { prisma } from "../infrastructure/db.js";
import { appearanceService, parseColourwayId } from "../modules/appearance/appearance.service.js";
import { layoutService } from "../modules/layouts/layout.service.js";
import { headFor, renderHead } from "../modules/seo/seo.service.js";
import { injectBootData } from "./bootData.js";

/** Escapes a string for safe interpolation into a double-quoted HTML attribute. */
function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Put the page's head tags (title, description, canonical, preview tags, JSON-LD)
 * into the served index.html, so search engines and link previews that never run
 * our JavaScript read the real page. The tags come from `seo.service` (the SEO
 * plugin when enabled, core's defaults otherwise); the app asks the same service
 * on every navigation, so both agree. The build's own `<title>` is replaced.
 */
export function injectHead(html: string, head: string): string {
  const titleless = html.replace(/<title>[^<]*<\/title>\s*/i, "");
  // A function, not a string: a description may contain `$&`.
  return titleless.replace(/<\/head>/i, () => `    ${head}\n  </head>`);
}

/** The `<style>` the client's live style sync owns (lib/liveStyle.ts `STYLE_ID`). */
const TOKEN_STYLE_ID = "xentium-custom-tokens";

/** One cookie's decoded value, or null. */
function cookie(req: Request, name: string): string | null {
  const hit = (req.headers.cookie ?? "").split(/;\s*/).find((c) => c.startsWith(`${name}=`));
  if (!hit) return null;
  try { return decodeURIComponent(hit.slice(name.length + 1)); } catch { return null; }
}

/** The theme a visitor chose for themselves (lib/viewerTheme.ts), from the request's cookie. */
function viewerTheme(req: Request): string | null {
  const raw = cookie(req, "xt_theme");
  return raw && /^[a-z0-9][a-z0-9._-]{0,63}$/i.test(raw) ? raw : null;
}

/**
 * Inline the stylesheet this visitor will wear into the page's `<head>`.
 *
 * ⚠ The client used to fetch it from a React effect, i.e. only after the bundle had
 * downloaded, parsed and mounted. Until then the page painted with the built-in
 * defaults from tokens.scss, so every load of a themed site flashed the default look
 * before switching. Shipped with the HTML, the first paint is already the theme.
 *
 * The element is the one liveStyle writes to, so a later fetch or a live switch
 * replaces it in place. The version travels with it so the client can tell whether
 * what it holds is current. A visitor's own theme carries none, as on `/css`.
 */
export async function injectThemeCss(html: string, req: Request): Promise<string> {
  const wanted = viewerTheme(req);
  // The colourway the visitor picked of that theme, same as `/css?colourway=`.
  const colourway = parseColourwayId(cookie(req, "xt_cw"));
  let css: string | null = wanted ? await appearanceService.getThemeCss(wanted, colourway) : null;
  let version: number | null = null;
  if (css === null) {
    css = await appearanceService.getLiveCss(colourway);
    version = await appearanceService.getStyleVersion();
  }
  if (!css) return html;
  // A stylesheet cannot end the element early: "</style" inside it would.
  const safe = css.replace(/<\/(style)/gi, "<\\/$1");
  const attr = version !== null ? ` data-style-version="${version}"` : "";
  // A function, not a string: custom CSS may contain `$&`, which a replacement string would expand.
  return html.replace(/<\/head>/i, () => `    <style id="${TOKEN_STYLE_ID}"${attr}>${safe}</style>\n  </head>`);
}

/** The inlined layout documents (apps/web/src/layout/useLayout.ts reads this id). */
const LAYOUTS_SCRIPT_ID = "xentium-layouts";

/**
 * Inline the published layout documents this visitor would fetch from `/layouts`.
 *
 * Same flash as the stylesheet, one layer up: until the query resolved, every page
 * rendered its CODE default arrangement and then jumped to the theme's. With the
 * documents in the HTML the first render is already the right one.
 *
 * `data-theme` records which set this is, so the client only seeds the query it
 * matches: a reader wearing their own theme gets that theme's documents, and a page
 * whose cookie changed since cannot be seeded with the wrong arrangement.
 */
export async function injectLayouts(html: string, req: Request): Promise<string> {
  const wanted = viewerTheme(req);
  const layouts = wanted
    ? await layoutService.getPublishedAllForTheme(wanted)
    : await layoutService.getPublishedAll();
  // `<` escaped so no string in a document can close the script element.
  const json = JSON.stringify(layouts).replace(/</g, "\\u003c");
  const tag = `<script id="${LAYOUTS_SCRIPT_ID}" type="application/json" data-theme="${escapeAttr(wanted ?? "")}">${json}</script>`;
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}

/**
 * Tell the browser about the enabled plugins' bundles with the HTML, so they download
 * from the start instead of after the app's own JavaScript has loaded and asked which
 * plugins there are. Downloading only: the app still runs them, in order (loadBundles.ts).
 */
export async function injectPluginPreloads(html: string): Promise<string> {
  const plugins = await prisma.installedPlugin.findMany({
    where:  { status: "enabled" },
    select: { id: true, installedVersion: true, manifest: true },
  });
  const tags = plugins
    .filter((p) => (p.manifest as { entrypoints?: { web?: string } } | null)?.entrypoints?.web)
    .map((p) => `<link rel="preload" as="script" href="${escapeAttr(pluginWebUrl(p.id, p.installedVersion))}">`);
  if (tags.length === 0) return html;
  return html.replace(/<\/head>/i, () => `    ${tags.join("\n    ")}\n  </head>`);
}

/** Every file in a directory, as URL paths from its root. */
function listFiles(root: string, dir = ""): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = `${dir}/${e.name}`;
    return e.isDirectory() ? listFiles(root, rel) : [rel];
  });
}

const ENCODINGS = [["br", ".br"], ["gzip", ".gz"]] as const;

/**
 * Answer a build file from the copy compressed at build time (apps/web/vite.config.ts,
 * `precompress`) when the client takes that encoding: better ratios than compressing
 * per request, at no cost per visitor. The list is read once, so a request never
 * touches the disk to find out.
 */
export function servePrecompressed(webDist: string): RequestHandler {
  const files = new Set(listFiles(webDist));
  return (req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const variants = ENCODINGS.filter(([, ext]) => files.has(req.path + ext));
    if (variants.length === 0) return next();
    res.vary("Accept-Encoding");
    // Our order, not the client's: browsers list gzip first and brotli is smaller.
    const hit = variants.find(([name]) => req.acceptsEncodings(name));
    if (!hit) return next();
    res.setHeader("Content-Encoding", hit[0]);
    // By the original's name: the static handler would otherwise type it as `.br`.
    res.type(path.basename(req.path));
    req.url = req.url.replace(req.path, req.path + hit[1]);
    next();
  };
}

// Match every path the SPA owns — i.e. everything except the API and uploads,
// which are handled by their own routers. (Express 5 requires a RegExp here;
// a bare "*" is no longer a valid route pattern.)
const SPA_PATH = /^\/(?!(api|uploads)(\/|$)).*/;

/**
 * In production the API serves the built SPA (apps/web/dist) so it can inject
 * per-request SEO meta from the site settings. Mounted BEFORE installGuard so
 * the installer page and its assets still load on a fresh, uninstalled
 * instance. Self-skips when no build exists (dev: Vite owns the frontend).
 */
export function mountWebApp(app: Express): void {
  // Dev keeps the API port pure (Vite owns the frontend on :5173) unless a dev
  // explicitly opts into prod-style serving via WEB_DIST — otherwise a stale
  // build would be served on :4000. Prod always serves from the default dist.
  if (!isProd && !env.WEB_DIST) return;

  const webDist = env.WEB_DIST
    ? path.resolve(env.WEB_DIST)
    : path.resolve(env.REPO_ROOT, "apps/web/dist");
  const indexPath = path.join(webDist, "index.html");

  if (!fs.existsSync(indexPath)) return; // no build — leave web serving to Vite/dev

  const template = fs.readFileSync(indexPath, "utf8");

  app.use(servePrecompressed(webDist));

  // Content-hashed build assets — safe to cache hard (Vite fingerprints names).
  app.use(
    express.static(webDist, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );

  // SPA fallback: serve index.html (with injected SEO meta) for all app routes.
  app.get(SPA_PATH, (req: Request, res: Response) => {
    void (async () => {
      try {
        const head = await headFor(req.path);
        let html = injectHead(template, renderHead(head));
        // Best-effort: a stylesheet that cannot be built (a fresh, uninstalled
        // instance) must not cost the page, only the early paint.
        html = await injectThemeCss(html, req).catch(() => html);
        html = await injectLayouts(html, req).catch(() => html);
        html = await injectPluginPreloads(html).catch(() => html);
        html = await injectBootData(html, req.path, head).catch(() => html);
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache"); // per-request canonical; keep fresh
        res.send(html);
      } catch {
        // DB unreachable (e.g. pre-migrate) — still serve the shell so the
        // installer can load and the site never hard-fails on a meta lookup.
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        res.send(template);
      }
    })();
  });
}
