import { prisma } from "../infrastructure/db.js";
import { authMethods, doorwayStats } from "../modules/auth/auth.methods.controller.js";
import { publicBranding } from "../modules/appearance/appearance.routes.js";
import { homeService } from "../modules/home/home.service.js";
import { installerService } from "../modules/installer/installer.service.js";
import { legalService } from "../modules/legal/legal.service.js";
import { maintenanceService } from "../modules/maintenance/maintenance.service.js";
import { publicGroupLegend } from "../modules/members/members.routes.js";
import { siteService } from "../modules/site/site.service.js";
import { themeService } from "../modules/themes/theme.service.js";

/** The plugins whose web bundles a page should run, and their versions. */
export async function enabledPluginList() {
  const plugins = await prisma.installedPlugin.findMany({
    where:  { status: "enabled" },
    select: { id: true, installedVersion: true },
  });
  // The frontend cache-busts the web bundle URL by version, so an update is always
  // fetched fresh instead of served from the browser's cache.
  return plugins.map((p) => ({ id: p.id, version: p.installedVersion }));
}

/** The site's default language, for visitors who have not chosen one. */
export async function siteLocale() {
  const row = await prisma.setting.findUnique({ where: { key: "site.locale" } });
  return { locale: typeof row?.value === "string" ? row.value : null };
}

/** The inlined startup answers (apps/web/src/lib/bootData.ts reads this id). */
const BOOT_SCRIPT_ID = "xentium-boot";
/** A slow answer costs the page one request later, never a slow page now. */
const PIECE_TIMEOUT_MS = 250;

/**
 * ⚠ Only what every visitor gets the same, from routes that are public anyway. HTML
 * must not carry anything that depends on who asks. That is why registration status
 * (an add-on's guard reads the IP) and the online poll (it counts the guest) stay
 * requests, and the footer too: it measures how long its own request took.
 */
const PIECES = {
  plugins:     enabledPluginList,
  locale:      siteLocale,
  branding:    publicBranding,
  config:      () => siteService.getConfig(),
  navItems:    () => siteService.getNavItems(),
  groups:      publicGroupLegend,
  authMethods,
  doorway:     doorwayStats,
  homeStats:   () => homeService.getStats(),
  legal:       () => legalService.listPublished(),
  themes:      async () => ({ themes: await themeService.listThemesForVisitors() }),
} as const;

function withinTime<T>(work: Promise<T>): Promise<T | undefined> {
  return Promise.race([
    work.catch(() => undefined),
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), PIECE_TIMEOUT_MS).unref()),
  ]);
}

/**
 * Answer a page's startup questions in the page. A fresh load asked about twenty
 * small things one by one before it could draw; none of them needs its own trip.
 *
 * Anything missing is simply asked for as before, so a piece that fails or is late
 * costs a request, not the page. During maintenance only the maintenance status
 * goes along: the rest of the API is closed to most visitors then.
 */
export async function injectBootData(html: string, path: string, head: unknown): Promise<string> {
  // Not installed yet: the wizard keeps asking for itself, nothing here is settled.
  const install = await withinTime(installerService.status());
  if (!install?.installed) return html;
  const maintenance = await withinTime(maintenanceService.getStatus());
  const data: Record<string, unknown> = { maintenance, path };
  if (maintenance && !maintenance.enabled) {
    data.head = head;
    data.install = install;
    const names = Object.keys(PIECES) as (keyof typeof PIECES)[];
    const answers = await Promise.all(names.map((n) => withinTime<unknown>(PIECES[n]())));
    names.forEach((n, i) => { if (answers[i] !== undefined) data[n] = answers[i]; });
  }
  // `<` escaped so no string in an answer can close the script element.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  const tag = `<script id="${BOOT_SCRIPT_ID}" type="application/json">${json}</script>`;
  return html.replace(/<\/head>/i, () => `    ${tag}\n  </head>`);
}
