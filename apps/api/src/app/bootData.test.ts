/** What a page may carry, and what must stay a request of its own. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { installerService } from "../modules/installer/installer.service.js";
import { maintenanceService } from "../modules/maintenance/maintenance.service.js";
import { siteService } from "../modules/site/site.service.js";
import { injectBootData } from "./bootData.js";

const HTML = "<html><head></head><body></body></html>";

function parse(out: string): Record<string, unknown> {
  const m = /<script id="xentium-boot" type="application\/json">(.*?)<\/script>/s.exec(out);
  return JSON.parse(m![1]!) as Record<string, unknown>;
}

const site = (enabled = false) => {
  vi.spyOn(installerService, "status").mockResolvedValue({ installed: true } as never);
  vi.spyOn(maintenanceService, "getStatus").mockResolvedValue({ enabled } as never);
};

afterEach(() => vi.restoreAllMocks());

describe("injectBootData", () => {
  it("carries the public startup answers", async () => {
    site();
    vi.spyOn(siteService, "getConfig").mockResolvedValue({ features: { home: true } } as never);
    const data = parse(await injectBootData(HTML, "/forum", { title: "Forum" }));
    expect(data.path).toBe("/forum");
    expect(data.head).toEqual({ title: "Forum" });
    expect(data.config).toEqual({ features: { home: true } });
    expect(data.install).toEqual({ installed: true });
  });

  it("leaves out what depends on who is asking", async () => {
    site();
    const data = parse(await injectBootData(HTML, "/", {}));
    for (const key of ["registration", "online", "user", "footer"]) expect(data).not.toHaveProperty(key);
  });

  it("cannot be broken out of", async () => {
    site();
    vi.spyOn(siteService, "getConfig").mockResolvedValue({ note: "</script><script>x</script>" } as never);
    const out = await injectBootData(HTML, "/", {});
    expect(out).not.toContain("</script><script>x");
    expect(parse(out).config).toEqual({ note: "</script><script>x</script>" });
  });

  it("carries only the maintenance status during maintenance", async () => {
    site(true);
    const data = parse(await injectBootData(HTML, "/", { title: "x" }));
    expect(Object.keys(data).sort()).toEqual(["maintenance", "path"]);
  });

  it("adds nothing to a site not installed yet", async () => {
    vi.spyOn(installerService, "status").mockResolvedValue({ installed: false } as never);
    expect(await injectBootData(HTML, "/", {})).toBe(HTML);
  });

  it("leaves out an answer that failed, and the page still goes out", async () => {
    site();
    vi.spyOn(siteService, "getConfig").mockRejectedValue(new Error("down"));
    const data = parse(await injectBootData(HTML, "/", {}));
    expect(data).not.toHaveProperty("config");
    expect(data).toHaveProperty("maintenance");
  });

  it("does not wait for a slow answer", async () => {
    site();
    vi.spyOn(siteService, "getConfig").mockReturnValue(new Promise(() => {}) as never);
    const t0 = Date.now();
    const data = parse(await injectBootData(HTML, "/", {}));
    expect(Date.now() - t0).toBeLessThan(1500);
    expect(data).not.toHaveProperty("config");
  });
});
