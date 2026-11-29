// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadPluginBundles } from "./loadBundles";

const scripts = () => [...document.head.querySelectorAll<HTMLScriptElement>("script")];
afterEach(() => { document.head.innerHTML = ""; vi.restoreAllMocks(); });

describe("loadPluginBundles", () => {
  it("starts every download at once, in order, and keeps them running in that order", () => {
    void loadPluginBundles([{ id: "one", version: "1.0.0" }, { id: "two" }]);
    // Both are in the page before either has loaded.
    expect(scripts().map((s) => s.getAttribute("src"))).toEqual(["/api/meta/plugin-web/one?v=1.0.0", "/api/meta/plugin-web/two"]);
    expect(scripts().every((s) => s.async === false)).toBe(true);
  });

  it("settles once all have, a failed one included", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const done = loadPluginBundles([{ id: "good" }, { id: "bad" }]);
    const [good, bad] = scripts();
    bad!.dispatchEvent(new Event("error"));
    good!.dispatchEvent(new Event("load"));
    await expect(done).resolves.toHaveLength(2);
  });
});
