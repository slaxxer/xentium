/**
 * The served index.html carries the theme's stylesheet and layout documents, so the first paint is the
 * theme. It used to arrive from a React effect after the bundle mounted, and every
 * load of a themed site flashed the built-in default look first.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Request } from "express";
import { appearanceService } from "../modules/appearance/appearance.service.js";
import { layoutService } from "../modules/layouts/layout.service.js";
import { injectLayouts, injectPluginPreloads, injectThemeCss, servePrecompressed } from "./serveWeb.js";
import { prisma } from "../infrastructure/db.js";
import express from "express";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { compressResponses } from "../shared/middleware/compress.js";

const HTML = "<html><head><title>x</title></head><body></body></html>";
const req = (cookie?: string) => ({ headers: cookie ? { cookie } : {} }) as unknown as Request;

afterEach(() => vi.restoreAllMocks());

describe("injectThemeCss", () => {
  it("inlines the live sheet into the head, stamped with its version", async () => {
    vi.spyOn(appearanceService, "getLiveCss").mockResolvedValue(":root{--c-accent:#e22b2b}");
    vi.spyOn(appearanceService, "getStyleVersion").mockResolvedValue(42);
    const out = await injectThemeCss(HTML, req());
    expect(out).toContain('<style id="xentium-custom-tokens" data-style-version="42">:root{--c-accent:#e22b2b}</style>');
    expect(out.indexOf("<style")).toBeLessThan(out.indexOf("</head>"));
  });

  it("serves a visitor's own theme without a version, and falls back when it names nothing", async () => {
    vi.spyOn(appearanceService, "getLiveCss").mockResolvedValue(":root{--live:1}");
    vi.spyOn(appearanceService, "getStyleVersion").mockResolvedValue(7);
    const themed = vi.spyOn(appearanceService, "getThemeCss").mockResolvedValue(":root{--mine:1}");

    const mine = await injectThemeCss(HTML, req("a=1; xt_theme=redline"));
    expect(themed).toHaveBeenCalledWith("redline", null);
    expect(mine).toContain('<style id="xentium-custom-tokens">:root{--mine:1}</style>');

    themed.mockResolvedValue(null);
    expect(await injectThemeCss(HTML, req("xt_theme=gone"))).toContain('data-style-version="7">:root{--live:1}');
  });

  it("passes the visitor's colourway on, and drops one that is not a colourway id", async () => {
    vi.spyOn(appearanceService, "getStyleVersion").mockResolvedValue(7);
    const themed = vi.spyOn(appearanceService, "getThemeCss").mockResolvedValue(":root{--mine:1}");
    const live = vi.spyOn(appearanceService, "getLiveCss").mockResolvedValue(":root{--live:1}");

    await injectThemeCss(HTML, req("xt_theme=vanguard; xt_cw=ember"));
    expect(themed).toHaveBeenCalledWith("vanguard", "ember");

    // On the site's own theme the colourway rides the LIVE sheet, which keeps its version.
    expect(await injectThemeCss(HTML, req("xt_cw=ember"))).toContain('data-style-version="7"');
    expect(live).toHaveBeenCalledWith("ember");

    await injectThemeCss(HTML, req("xt_cw=%3Cx%3E"));
    expect(live).toHaveBeenLastCalledWith(null);
  });

  it("cannot be broken out of, and leaves $-patterns in the CSS alone", async () => {
    vi.spyOn(appearanceService, "getLiveCss").mockResolvedValue('a::after{content:"$&"}</style><script>x</script>');
    vi.spyOn(appearanceService, "getStyleVersion").mockResolvedValue(1);
    const out = await injectThemeCss(HTML, req());
    expect(out).toContain('content:"$&"');
    expect(out).not.toContain("</style><script>");
  });
});

describe("injectLayouts", () => {
  it("inlines the published documents, tagged with the theme they are for", async () => {
    const site = { templates: { home: { note: "</script><b>" } }, variants: {} } as never;
    vi.spyOn(layoutService, "getPublishedAll").mockResolvedValue(site);
    const forTheme = vi.spyOn(layoutService, "getPublishedAllForTheme").mockResolvedValue(site);

    const plain = await injectLayouts(HTML, req());
    expect(plain).toContain('<script id="xentium-layouts" type="application/json" data-theme="">');
    // A string in a document cannot close the element.
    expect(plain).not.toContain("</script><b>");
    const json = plain.slice(plain.indexOf('data-theme="">') + 14, plain.indexOf("</script>"));
    expect(JSON.parse(json)).toEqual({ templates: { home: { note: "</script><b>" } }, variants: {} });

    const themed = await injectLayouts(HTML, req("xt_theme=redline"));
    expect(forTheme).toHaveBeenCalledWith("redline");
    expect(themed).toContain('data-theme="redline"');
  });
});

describe("injectPluginPreloads", () => {
  const web = { entrypoints: { web: "web.js" } };

  it("names the URL the app's loader will ask for, and only plugins with a web bundle", async () => {
    vi.spyOn(prisma.installedPlugin, "findMany").mockResolvedValue([
      { id: "forum", installedVersion: "1.0.0+a", manifest: web },
      { id: "server-only", installedVersion: "1.0.0", manifest: { entrypoints: {} } },
    ] as never);
    const out = await injectPluginPreloads(HTML);
    expect(out).toContain('<link rel="preload" as="script" href="/api/meta/plugin-web/forum?v=1.0.0%2Ba">');
    expect(out).not.toContain("server-only");
    expect(out.indexOf("preload")).toBeLessThan(out.indexOf("</head>"));
  });

  it("leaves the page alone when there are none", async () => {
    vi.spyOn(prisma.installedPlugin, "findMany").mockResolvedValue([] as never);
    expect(await injectPluginPreloads(HTML)).toBe(HTML);
  });
});

describe("servePrecompressed", () => {
  const JS = "console.log('hello');".repeat(200);
  function site() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "xt-web-"));
    fs.mkdirSync(path.join(root, "assets"));
    fs.writeFileSync(path.join(root, "assets/a.js"), JS);
    fs.writeFileSync(path.join(root, "assets/a.js.br"), brotliCompressSync(JS));
    fs.writeFileSync(path.join(root, "assets/a.js.gz"), gzipSync(JS));
    fs.writeFileSync(path.join(root, "plain.js"), JS);
    const app = express();
    app.use(compressResponses);
    app.use(servePrecompressed(root));
    app.use(express.static(root));
    return app;
  }

  it("serves brotli first, typed as the original file", async () => {
    const res = await request(site()).get("/assets/a.js?v=1").set("Accept-Encoding", "gzip, br");
    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBe("br");
    expect(res.headers["content-type"]).toMatch(/javascript/);
    expect(res.headers.vary).toMatch(/Accept-Encoding/);
    expect(res.text).toBe(JS);
  });

  it("falls back to gzip, then to the plain file", async () => {
    const gz = await request(site()).get("/assets/a.js").set("Accept-Encoding", "gzip");
    expect(gz.headers["content-encoding"]).toBe("gzip");
    expect(gz.text).toBe(JS);
    const plain = await request(site()).get("/assets/a.js").set("Accept-Encoding", "identity");
    expect(plain.headers["content-encoding"]).toBeUndefined();
    expect(plain.text).toBe(JS);
  });

  it("leaves a file with no compressed copy to the per-request compression", async () => {
    const res = await request(site()).get("/plain.js").set("Accept-Encoding", "gzip");
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.text).toBe(JS);
  });
});
