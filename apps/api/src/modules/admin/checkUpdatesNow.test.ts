/**
 * ACP → Updates → "Check now" checks Xentium itself as well as the plugins. It used
 * to run only the plugin check, so a core release posted today stayed unseen until
 * the next daily sync or worker restart.
 */
import { describe, expect, it, vi } from "vitest";

const pluginCheck = vi.fn(async () => ({ ok: true }));
const coreCheck = vi.fn(async () => {});
vi.mock("../../jobs/updateCheck.js", () => ({ processUpdateCheck: pluginCheck }));
vi.mock("../../jobs/coreUpdateCheck.js", () => ({ processCoreUpdateCheck: coreCheck, readCoreUpdateCache: async () => null }));

const { adminController } = await import("./admin.controller.js");
const { marketplaceService } = await import("./marketplace.service.js");

describe("check for updates now", () => {
  it("runs the plugin check and the core check", async () => {
    vi.spyOn(marketplaceService, "getUpdates").mockResolvedValue({ updates: [] } as never);
    const json = vi.fn();
    await (adminController.checkMarketplaceUpdates as unknown as (req: unknown, res: unknown) => Promise<void>)(
      { userId: "u1" }, { json },
    );
    expect(pluginCheck).toHaveBeenCalledOnce();
    expect(coreCheck).toHaveBeenCalledOnce();
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ check: { ok: true } }));
  });
});
