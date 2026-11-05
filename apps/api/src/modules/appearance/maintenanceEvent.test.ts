/**
 * Open pages hear about maintenance on the live stream instead of polling for it,
 * and each process forgets its cached value before the page asks again.
 */
import { EventEmitter } from "node:events";
import type { Response } from "express";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../../infrastructure/db.js";
import { assertDisposableDatabase } from "../../test/testDatabase.js";
import { bustSettingsCache } from "../../shared/utils/settings.js";
import { adminService } from "../admin/admin.service.js";
import { addSseClient, closeAppearanceSse, initAppearanceSse } from "./appearance.sse.js";

const KEY = "maintenance.title";

function client() {
  const frames: string[] = [];
  const res = Object.assign(new EventEmitter(), { write: (f: string) => { frames.push(f); return true; }, end: () => {} });
  addSseClient(res as unknown as Response, 1);
  return frames;
}

describe("maintenance on the live stream", () => {
  beforeAll(async () => {
    assertDisposableDatabase();
    initAppearanceSse();
    await new Promise((r) => setTimeout(r, 200));
  });
  afterAll(async () => {
    await prisma.setting.deleteMany({ where: { key: KEY } });
    bustSettingsCache();
    await closeAppearanceSse();
  });

  it("tells open pages when a maintenance setting changes", async () => {
    const frames = client();
    await adminService.setSetting(KEY, "Back soon");
    await vi.waitFor(() => expect(frames.join("")).toContain("event: maintenance"));
  });

  it("stays quiet for any other setting", async () => {
    const frames = client();
    await adminService.setSetting("site.audit_probe", "x");
    await new Promise((r) => setTimeout(r, 200));
    expect(frames.join("")).not.toContain("event: maintenance");
    await prisma.setting.deleteMany({ where: { key: "site.audit_probe" } });
  });
});
