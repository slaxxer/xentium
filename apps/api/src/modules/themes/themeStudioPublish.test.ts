/**
 * Theme Studio's one Publish puts a theme's layout draft AND its style draft live
 * together — the reason the two editors were merged.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_LAYOUTS, type LayoutDocument } from "@xentium/contracts";
import { prisma } from "../../infrastructure/db.js";
import { assertDisposableDatabase } from "../../test/testDatabase.js";
import { bustSettingsCache } from "../../shared/utils/settings.js";
import { layoutService } from "../layouts/layout.service.js";
import { appearanceService } from "../appearance/appearance.service.js";
import { publishTheme, stageHistoryEntry, studioStatus, themeHistory } from "./themeStudio.js";

import { publishStyleVersion } from "../appearance/appearance.sse.js";

vi.mock("../appearance/appearance.sse.js", () => ({ publishStyleVersion: vi.fn() }));

const EMAIL = "studio_probe@example.test";
let userId = "";

async function clean() {
  await prisma.layout.deleteMany({});
  layoutService.bustCache();
  await prisma.styleHistory.deleteMany({ where: { savedById: userId } });
  await prisma.themeRevision.deleteMany({ where: { themeKey: "" } });
  const keys = ["appearance.tokens", "appearance.tokens.draft", "appearance.tokens.draft.by",
    "appearance.custom_css_light", "appearance.custom_css.draft", "appearance.custom_css_compiled",
    "appearance.font.draft", "appearance.font.family", "appearance.font.weight", "appearance.font.size"];
  await prisma.setting.deleteMany({ where: { key: { in: keys } } });
  for (const k of keys) bustSettingsCache(k);
}

beforeEach(async () => {
  assertDisposableDatabase();
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  userId = (await prisma.user.create({ data: { email: EMAIL, username: "studio_probe", passwordHash: "x" } })).id;
  await clean();
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  await clean();
  await prisma.user.deleteMany({ where: { email: EMAIL } });
});

describe("Theme Studio publish", () => {
  it("counts both drafts and publishes them together", async () => {
    // A layout change: the footer without its last block.
    const footer = structuredClone(DEFAULT_LAYOUTS["chrome.footer"]) as LayoutDocument;
    const region = Object.keys(footer.regions)[0]!;
    footer.regions[region] = footer.regions[region]!.slice(0, -1);
    await layoutService.saveDraft({ templateKey: "chrome.footer", variant: "" }, footer, userId, undefined, "");
    // A style change.
    await appearanceService.saveDraftTokens({ global: { "--c-accent": "#123456" } }, userId, "");

    const before = await studioStatus("");
    expect(before.layouts.map((s) => s.templateKey)).toEqual(["chrome.footer"]);
    expect(before.styleChanges).toBe(1);
    expect(before.pending).toBe(true);

    const res = await publishTheme(userId, "");
    expect(res.layouts.map((s) => s.templateKey)).toEqual(["chrome.footer"]);
    expect(res.styles).toBe(true);

    const after = await studioStatus("");
    expect(after).toMatchObject({ layouts: [], styleChanges: 0, pending: false });
    expect((await appearanceService.getTokenOverrides("")).global?.["--c-accent"]).toBe("#123456");
  });

  it("keeps the previous revision live and both drafts intact if recording history fails", async () => {
    const selector = { templateKey: "chrome.footer", variant: "" } as const;
    await appearanceService.saveDraftCustomCss(".before { color: blue }", "");
    await publishTheme(userId, "");
    const before = await themeHistory("");
    const version = await appearanceService.getStyleVersion();
    vi.mocked(publishStyleVersion).mockClear();

    const footer = await layoutService.getPublished(selector, "");
    const edited = structuredClone(footer);
    const region = Object.keys(edited.regions)[0]!;
    edited.regions[region]!.pop();
    await layoutService.saveDraft(selector, edited, userId, undefined, "");
    await appearanceService.saveDraftCustomCss(".after { color: red }", "");
    // Layout rows accept an editor id, but history requires an existing user.
    await expect(publishTheme("missing-revision-author", "")).rejects.toMatchObject({ code: "P2003" });
    layoutService.bustCache();
    expect(await layoutService.getPublished(selector, "")).toEqual(footer);
    expect(await appearanceService.getCustomCss("")).toContain(".before");
    expect(await appearanceService.buildCustomCss("")).toContain(".before");
    expect(await studioStatus("")).toMatchObject({ layouts: [selector], cssPending: true });
    expect(await themeHistory("")).toEqual(before);
    expect(await appearanceService.getStyleVersion()).toBe(version);
    expect(publishStyleVersion).not.toHaveBeenCalled();

    expect(await publishTheme(userId, "")).toEqual({ layouts: [selector], styles: true });
    expect(await themeHistory("")).toHaveLength(2);
    expect(publishStyleVersion).toHaveBeenCalledTimes(1);
  });

  it("includes an autosave to a draft after publish takes its snapshot", async () => {
    const selector = { templateKey: "chrome.footer", variant: "" } as const;
    const first = structuredClone(DEFAULT_LAYOUTS["chrome.footer"]);
    const region = Object.keys(first.regions)[0]!;
    first.regions[region]![0]!.id = "first-edit";
    const saved = await layoutService.saveDraft(selector, first, userId, undefined, "");
    const later = structuredClone(first);
    later.regions[region]![0]!.id = "later-edit";
    await appearanceService.saveDraftCustomCss(".before { color: blue }", "");

    // A second connection saves while the publish transaction still sees the first draft.
    const getFont = appearanceService.getFont.bind(appearanceService);
    vi.spyOn(appearanceService, "getFont").mockImplementationOnce(async (key, tx) => {
      const font = await getFont(key, tx);
      await layoutService.saveDraft(selector, later, userId, saved.version, "");
      await appearanceService.saveDraftCustomCss(".later { color: red }", "");
      return font;
    });
    await publishTheme(userId, "");
    expect((await layoutService.getPublished(selector, "")).regions[region]![0]!.id).toBe("later-edit");
    expect(await appearanceService.getCustomCss("")).toContain(".later");
    expect((await studioStatus("")).pending).toBe(false);
    expect(await themeHistory("")).toHaveLength(1);
    expect(publishStyleVersion).toHaveBeenCalledTimes(1);
  });

  it("keeps a new CSS draft saved while the revision is being recorded", async () => {
    await appearanceService.saveDraftTokens({ global: { "--c-accent": "#abcdef" } }, userId, "");
    const snapshot = layoutService.snapshotPublished.bind(layoutService);
    vi.spyOn(layoutService, "snapshotPublished").mockImplementationOnce(async (key, tx) => {
      await appearanceService.saveDraftCustomCss(".next { color: red }", key);
      return snapshot(key, tx);
    });
    await publishTheme(userId, "");
    expect(await appearanceService.getDraftCustomCss("")).toContain(".next");
    expect(await appearanceService.getCustomCss("")).toBe("");
    const revision = await prisma.themeRevision.findFirstOrThrow({ where: { themeKey: "" } });
    expect(revision.customCss).toBe("");
    expect(revision.tokens).toEqual({ global: { "--c-accent": "#abcdef" } });
  });

  it("records and broadcasts a draft only once when two editors publish together", async () => {
    const selector = { templateKey: "chrome.footer", variant: "" } as const;
    const footer = structuredClone(DEFAULT_LAYOUTS["chrome.footer"]);
    footer.regions.footer![0]!.id = "publish-once";
    await layoutService.saveDraft(selector, footer, userId, undefined, "");
    await appearanceService.saveDraftCustomCss(".once { color: red }", "");
    const results = await Promise.all([publishTheme(userId, ""), publishTheme(userId, "")]);
    expect(results).toEqual(expect.arrayContaining([{ layouts: [selector], styles: true }, { layouts: [], styles: false }]));
    expect(await themeHistory("")).toHaveLength(1);
    expect(publishStyleVersion).toHaveBeenCalledTimes(1);
  });

  it("is a no-op with nothing pending", async () => {
    expect(await publishTheme(userId, "")).toEqual({ layouts: [], styles: false });
  });

  it("records ONE revision per publish, and no separate colour entry", async () => {
    await appearanceService.saveDraftTokens({ global: { "--c-accent": "#123456" } }, userId, "");
    await appearanceService.saveDraftCustomCss(".a { color: red; }", "");
    await publishTheme(userId, "");

    const history = await themeHistory("");
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ kind: "revision", changes: { tokens: 1, css: true, font: false, layouts: [] } });
    expect(await prisma.styleHistory.count({ where: { savedById: userId } })).toBe(0);
  });

  it("stages a revision back as the draft: layouts, colours and CSS; live is untouched", async () => {
    // Revision 1: accent A, CSS A, a shorter footer.
    const footer = structuredClone(DEFAULT_LAYOUTS["chrome.footer"]) as LayoutDocument;
    const region = Object.keys(footer.regions)[0]!;
    footer.regions[region] = footer.regions[region]!.slice(0, -1);
    await layoutService.saveDraft({ templateKey: "chrome.footer", variant: "" }, footer, userId, undefined, "");
    await appearanceService.saveDraftTokens({ global: { "--c-accent": "#aaaaaa" } }, userId, "");
    await appearanceService.saveDraftCustomCss(".a { color: red; }", "");
    await publishTheme(userId, "");
    const first = (await themeHistory(""))[0]!;

    // Revision 2: accent B, CSS B, the footer back to the code default.
    await layoutService.reset({ templateKey: "chrome.footer", variant: "" }, "");
    await appearanceService.saveDraftTokens({ global: { "--c-accent": "#bbbbbb" } }, userId, "");
    await appearanceService.saveDraftCustomCss(".b { color: blue; }", "");
    await publishTheme(userId, "");

    const status = await stageHistoryEntry("revision", first.id, userId, "")
      .then(() => studioStatus(""));
    expect(status.pending).toBe(true);
    expect(status.layouts.map((x) => x.templateKey)).toEqual(["chrome.footer"]);
    expect((await appearanceService.getDraftTokens("")).global?.["--c-accent"]).toBe("#aaaaaa");
    expect(await appearanceService.getDraftCustomCss("")).toBe(".a { color: red; }");
    // Nothing went live.
    expect((await appearanceService.getTokenOverrides("")).global?.["--c-accent"]).toBe("#bbbbbb");
    expect(await appearanceService.getCustomCss("")).toBe(".b { color: blue; }");
  });

  it("refuses an entry of another theme", async () => {
    await appearanceService.saveDraftTokens({ global: { "--c-accent": "#123456" } }, userId, "");
    await publishTheme(userId, "");
    const entry = (await themeHistory(""))[0]!;
    await expect(stageHistoryEntry("revision", entry.id, userId, "other-theme")).rejects.toMatchObject({ httpStatus: 404 });
  });
});
