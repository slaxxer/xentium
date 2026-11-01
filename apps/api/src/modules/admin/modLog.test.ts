/**
 * The Moderation Log's reading side against the real test database.
 *
 * What must hold: actions group into the five kinds by prefix (a "ban all" on a
 * case is a ban); every filter narrows, and the chip counts ignore only the kind;
 * targets come back named; and the CSV quotes every cell and defuses formulas.
 * And a ban entry names the ban it issued while that ban still stands (so the page
 * can lift it, a SYSTEM auto-ban too), and never an older, already lifted one.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const { prisma } = await import("../../infrastructure/db.js");
const { assertDisposableDatabase } = await import("../../test/testDatabase.js");
const { modLogService, kindOf, csvCell } = await import("./modLog.service.js");
const { moderationService } = await import("../moderation/moderation.service.js");

const TAG = "mltest";
let mod: { id: string };
let member: { id: string };

async function cleanup() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: "@mltest.example" } }, select: { id: true } });
  const ids = users.map((u) => u.id);
  await prisma.moderationBan.deleteMany({ where: { userId: { in: ids } } });
  await prisma.moderationLog.deleteMany({ where: { OR: [{ reason: { startsWith: TAG } }, { targetId: { in: ids } }] } });
  await prisma.notification.deleteMany({ where: { userId: { in: ids } } }).catch(() => {});
  await prisma.user.deleteMany({ where: { email: { endsWith: "@mltest.example" } } });
}

beforeEach(async () => {
  assertDisposableDatabase();
  await cleanup();
  mod = await prisma.user.create({ data: { email: "mod@mltest.example", username: "mltest_mod", passwordHash: "x" } });
  member = await prisma.user.create({ data: { email: "m@mltest.example", username: "mltest_member", passwordHash: "x" } });
  const old = new Date(Date.now() - 10 * 24 * 60 * 60_000);
  await prisma.moderationLog.createMany({
    data: [
      { actorId: mod.id, actorType: "user", action: "ban.issued", targetType: "user", targetId: member.id, reason: `${TAG} spam links` },
      { actorId: mod.id, actorType: "user", action: "warning.issued", targetType: "user", targetId: member.id, reason: `${TAG} off-topic` },
      { actorId: null, actorType: "system", action: "case.assigned", targetType: "moderation_case", targetId: "nope", reason: `${TAG} auto` },
      { actorId: mod.id, actorType: "user", action: "user.account_edited", targetType: "user", targetId: member.id, reason: `${TAG} Username a → b`, createdAt: old },
      { actorId: mod.id, actorType: "user", action: "case.ban_all", targetType: "moderation_case", targetId: "nope", reason: `${TAG} =HYPERLINK("x")` },
    ],
  });
});
afterEach(cleanup);

const mine = { q: TAG };

describe("kinds", () => {
  it("groups actions by prefix, with a case's ban-all under Bans", () => {
    expect(kindOf("ban.lifted")).toBe("ban");
    expect(kindOf("case.ban_all")).toBe("ban");
    expect(kindOf("case.assigned")).toBe("case");
    expect(kindOf("report.resolved")).toBe("case");
    expect(kindOf("user.account_edited")).toBe("account");
    expect(kindOf("article.comments_closed")).toBe("content");
    expect(kindOf("profile_comment.deleted")).toBe("content");
    expect(kindOf("warning.pardoned")).toBe("warning");
    expect(kindOf("plugin.enabled")).toBe("other");
  });
});

describe("filters", () => {
  it("narrows by kind, and counts every kind under the other filters", async () => {
    const bans = await modLogService.list({ ...mine, kind: "ban", page: 1, limit: 50 });
    expect(bans.data.map((r) => r.action).sort()).toEqual(["ban.issued", "case.ban_all"]);
    const cases = await modLogService.list({ ...mine, kind: "case", page: 1, limit: 50 });
    expect(cases.data.map((r) => r.action)).toEqual(["case.assigned"]);
    const counts = await modLogService.kindCounts({ ...mine, kind: "ban" });
    expect(counts).toMatchObject({ all: 5, ban: 2, warning: 1, case: 1, account: 1, content: 0 });
  });

  it("narrows by who did it", async () => {
    const auto = await modLogService.list({ ...mine, actor: "system", page: 1, limit: 50 });
    expect(auto.data.map((r) => r.action)).toEqual(["case.assigned"]);
    const staff = await modLogService.list({ ...mine, actor: "staff", page: 1, limit: 50 });
    expect(staff.meta.total).toBe(4);
    const one = await modLogService.list({ ...mine, actor: mod.id, page: 1, limit: 50 });
    expect(one.meta.total).toBe(4);
  });

  it("narrows by period", async () => {
    const week = await modLogService.list({ ...mine, since: new Date(Date.now() - 7 * 24 * 60 * 60_000), page: 1, limit: 50 });
    expect(week.data.map((r) => r.action)).not.toContain("user.account_edited");
    expect(week.meta.total).toBe(4);
  });

  it("finds a member by name, and words in the reason", async () => {
    const byName = await modLogService.list({ q: "mltest_member", page: 1, limit: 50 });
    expect(byName.meta.total).toBe(3); // the three entries that target them
    const byReason = await modLogService.list({ q: "spam links", page: 1, limit: 50 });
    expect(byReason.data.map((r) => r.action)).toEqual(["ban.issued"]);
  });
});

describe("rows", () => {
  it("names actors and member targets, and marks automatic entries", async () => {
    const { data } = await modLogService.list({ ...mine, page: 1, limit: 50 });
    const ban = data.find((r) => r.action === "ban.issued")!;
    expect(ban.actor).toMatchObject({ type: "user", username: "mltest_mod" });
    expect(ban.target).toMatchObject({ kind: "user", label: "mltest_member", href: `/admin/users/${member.id}` });
    expect(ban.kind).toBe("ban");
    expect(data.find((r) => r.action === "case.assigned")!.actor.type).toBe("system");
  });

  it("exports CSV with every cell quoted and formulas defused", async () => {
    const csv = await modLogService.csv(mine);
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe('"time","kind","action","actor","target","target detail","reason"');
    expect(lines).toHaveLength(6);
    expect(csv).toContain(`"${TAG} =HYPERLINK(""x"")"`);
  });

  it("defuses a cell that would run as a spreadsheet formula", () => {
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`);
    expect(csvCell("+1")).toBe(`"'+1"`);
    expect(csvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(csvCell("plain, with comma")).toBe(`"plain, with comma"`);
    expect(csvCell(null)).toBe(`""`);
  });
});

describe("lifting a ban from its entry", () => {
  /** A ban plus its log entry, the way the services write them. */
  async function ban(status: "active" | "lifted", system: boolean, at: Date) {
    await prisma.moderationBan.create({
      data: { userId: member.id, issuedById: mod.id, type: "permanent", reason: TAG, status, createdAt: at },
    });
    await prisma.moderationLog.create({
      data: {
        actorId: system ? null : mod.id, actorType: system ? "system" : "user",
        action: system ? "ban.auto_issued" : "ban.issued",
        targetType: "user", targetId: member.id, reason: `${TAG} probe`, createdAt: at,
      },
    });
  }
  const probes = async () =>
    (await modLogService.list({ q: `${TAG} probe`, page: 1, limit: 50 })).data;

  it("a system ban that still stands carries its ban id; an older, lifted one does not", async () => {
    await ban("lifted", false, new Date(Date.now() - 86_400_000));
    await ban("active", true, new Date());
    const active = await prisma.moderationBan.findFirstOrThrow({ where: { userId: member.id, status: "active" } });

    const [newest, older] = await probes();
    expect(newest!.action).toBe("ban.auto_issued");
    expect(newest!.actor.type).toBe("system");
    expect(newest!.activeBanId).toBe(active.id);
    expect(older!.activeBanId).toBeNull();
    // The seeded ban.issued has no ban row behind it: nothing to lift.
    const { data } = await modLogService.list({ q: "spam links", page: 1, limit: 50 });
    expect(data[0]!.activeBanId).toBeNull();
  });

  it("once lifted, no entry offers it any more, and the lift is logged", async () => {
    await ban("active", true, new Date(Date.now() - 1000));
    const [entry] = await probes();
    await moderationService.liftBanById(entry!.activeBanId!, mod.id);

    expect((await probes()).every((e) => !e.activeBanId)).toBe(true);
    const lifted = await prisma.moderationLog.findFirst({ where: { action: "ban.lifted", targetId: member.id } });
    expect(lifted?.actorId).toBe(mod.id);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: member.id } })).bannedUntil).toBeNull();
  });
});
