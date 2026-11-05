/**
 * @vitest-environment jsdom
 */
import { QueryClient } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

function page(json: string | null) {
  document.getElementById("xentium-boot")?.remove();
  if (json === null) return;
  const el = document.createElement("script");
  el.id = "xentium-boot";
  el.type = "application/json";
  el.textContent = json;
  document.head.append(el);
}

describe("bootData", () => {
  beforeEach(() => vi.resetModules());

  it("hands an answer out once, so a later refresh reaches the server", async () => {
    page(JSON.stringify({ locale: { locale: "de" } }));
    const { takeBootValue } = await import("./bootData");
    expect(takeBootValue("locale")).toEqual({ locale: "de" });
    expect(takeBootValue("locale")).toBeUndefined();
  });

  it("seeds the cache keys the hooks read, and only what it has", async () => {
    page(JSON.stringify({ path: "/forum", head: { title: "F" }, navItems: [{ id: "a" }] }));
    const { seedBootQueries } = await import("./bootData");
    const qc = new QueryClient();
    seedBootQueries(qc);
    expect(qc.getQueryData(["pub-nav-items"])).toEqual([{ id: "a" }]);
    expect(qc.getQueryData(["site-head", "/forum"])).toEqual({ title: "F" });
    expect(qc.getQueryState(["site-config"])).toBeUndefined();
  });

  it("works with nothing in the page (the dev server), and with a broken one", async () => {
    page(null);
    let mod = await import("./bootData");
    mod.seedBootQueries(new QueryClient());
    expect(mod.takeBootValue("plugins")).toBeUndefined();
    vi.resetModules();
    page("{not json");
    mod = await import("./bootData");
    expect(mod.takeBootValue("plugins")).toBeUndefined();
  });
});
