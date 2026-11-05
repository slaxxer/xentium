import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { setLiveTimeConfig } from "./liveTimeConfig";

/**
 * The startup answers the server put in the page (apps/api/src/app/bootData.ts).
 * Anything absent is asked for the usual way, so the dev server and a piece the server
 * could not answer in time simply work as if none of this existed.
 */
interface BootData {
  path?: string;
  head?: unknown;
  maintenance?: unknown;
  install?: unknown;
  plugins?: { id: string; version?: string }[];
  locale?: { locale: string | null };
  branding?: unknown;
  config?: { time?: Parameters<typeof setLiveTimeConfig>[0] };
  navItems?: unknown;
  groups?: unknown;
  authMethods?: unknown;
  doorway?: unknown;
  homeStats?: unknown;
  legal?: unknown;
  themes?: unknown;
}

let parsed: BootData | undefined;
const taken = new Set<keyof BootData>();

function boot(): BootData {
  if (parsed) return parsed;
  parsed = {};
  try {
    const text = document.getElementById("xentium-boot")?.textContent;
    if (text) parsed = JSON.parse(text) as BootData;
  } catch { /* unreadable: ask for everything */ }
  return parsed;
}

/**
 * An answer from the page, once. These describe the moment the page was served, so a
 * later refresh must reach the server. Undefined means ask.
 */
export function takeBootValue<K extends keyof BootData>(key: K): BootData[K] | undefined {
  if (taken.has(key)) return undefined;
  taken.add(key);
  return boot()[key];
}

/** Start the app's cache with the page's answers, before the first render. */
export function seedBootQueries(qc: QueryClient): void {
  const data = boot();
  const seeds: [QueryKey, unknown][] = [
    [["install", "status"], data.install],
    [["pub-branding"], data.branding],
    [["site-config"], data.config],
    [["pub-nav-items"], data.navItems],
    [["legend-groups"], data.groups],
    [["auth-methods"], data.authMethods],
    [["auth-doorway"], data.doorway],
    [["home-stats"], data.homeStats],
    [["legal-links"], data.legal],
    [["maintenance"], data.maintenance],
    [["site-head", data.path], data.head],
  ];
  for (const [key, value] of seeds) {
    if (value !== undefined) qc.setQueryData(key, value);
  }
  // What the config query also does with its answer (useSiteConfig).
  if (data.config) setLiveTimeConfig(data.config.time);
}
