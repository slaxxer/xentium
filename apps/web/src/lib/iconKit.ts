/**
 * The site's FontAwesome kit, and the style it draws in.
 *
 * Xentium bundles the FREE solid set and always will: with no kit, or a kit that
 * fails to load, every icon in the app still draws from the bundle. A kit is
 * additive — it is how an admin with their own Pro subscription gets Pro icons and
 * Pro styles on their own instance.
 *
 * ⚠ Each instance brings its OWN licence. A Pro licence covers the sites its owner
 * operates, and Xentium is installed by strangers on their own servers, so Pro
 * artwork can never be bundled into the build — that would copy licensed assets into
 * every install. A kit is fetched at runtime with the admin's own id and is
 * domain-locked by FontAwesome to their site. Full rationale: `docs/icon-kits.md`.
 *
 * ⚠ This is a STORE, not a pair of getters, and that is load-bearing. The kit script
 * arrives after the first paint — there is no server render to put it in the HTML —
 * so components that mounted before it landed must be told to draw again. Without a
 * subscription the app would keep its free icons until something unrelated happened
 * to re-render it, which reads as "the setting did nothing".
 */
import { useSyncExternalStore } from "react";
import { takeBootValue } from "./bootData";
import { DEFAULT_ICON_STYLE, isIconStyle, iconStyleClasses } from "@xentium/contracts";
import { declareConsent, hasConsent, onConsentChange } from "./consent";

/** Mirrors the server's allowlist. See `modules/appearance/iconKit.ts`. */
const KIT_URL = /^https:\/\/kit\.fontawesome\.com\/[a-z0-9]{6,32}\.js$/;

const CACHE_KEY = "xentium.iconKit";

/** Is this a kit, as the server will judge it? Mirrors `modules/appearance/iconKit.ts`. */
export function looksLikeKit(raw: string): boolean {
  const v = raw.trim();
  return /^[a-z0-9]{6,32}$/.test(v) || KIT_URL.test(v);
}

// ── The store ───────────────────────────────────────────────────────────────

export interface IconKitState {
  /** True only once the kit script has actually LOADED, never merely requested. */
  ready: boolean;
  style: string;
}

let state: IconKitState = { ready: false, style: DEFAULT_ICON_STYLE };
const listeners = new Set<() => void>();

function setState(next: Partial<IconKitState>): void {
  const merged = { ...state, ...next };
  if (merged.ready === state.ready && merged.style === state.style) return;
  state = merged;
  for (const l of listeners) l();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

const getSnapshot = () => state;

/**
 * What a component should draw with right now.
 *
 * Returns `null` whenever the bundled free set should be used — no kit, kit not
 * loaded yet, or the admin chose `solid`. A caller that gets null must render
 * exactly what it rendered before any of this existed.
 */
export function useIconStyle(): string | null {
  const s = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (!s.ready) return null;
  return iconStyleClasses(s.style);
}

/** Non-reactive read, for the few places outside React. */
export function iconKitReady(): boolean {
  return state.ready;
}

/**
 * Whether the kit can draw, as a SUBSCRIPTION.
 *
 * ⚠ `iconKitReady()` read during render does not re-render when the script lands.
 * Anything deciding between a kit class and a bundled icon must use this, or it
 * settles on "no kit" on first paint and stays there.
 */
export function useIconKitReady(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot).ready;
}

// ── Loading ─────────────────────────────────────────────────────────────────

let requested: string | null = null;
let waiting: string | null = null;

/**
 * ⚠ CONSENT FIRST. The kit is a script from Fonticons' servers: loading it sends the
 * visitor's IP address to a third party, which needs consent ("external media").
 * Without it the bundled free icons stand, and the kit loads the moment consent is
 * given (`onConsentChange`). The kit is declared, so a consent dialog lists it.
 */
function inject(url: string): void {
  // ⚠ Re-checked here, not trusted from storage. A cached value is only as good as
  // the browser it came from, and this string becomes a script source.
  if (requested || !KIT_URL.test(url)) return;
  declareConsent({
    id: "core.fontawesome-kit", name: "Font Awesome Kit", kind: "service", category: "media",
    provider: "Fonticons, Inc.", purpose: { key: "consent.core.iconKit", ns: "common" },
    privacyUrl: "https://fontawesome.com/privacy",
  });
  if (!hasConsent("media")) {
    if (!waiting) onConsentChange(() => { if (waiting && hasConsent("media")) { const u = waiting; waiting = null; inject(u); } });
    waiting = url;
    return;
  }
  requested = url;
  const el = document.createElement("script");
  el.src = url;
  el.crossOrigin = "anonymous";
  el.async = true;
  // ⚠ `ready` flips on LOAD, not on append. Claiming a style before the kit can
  // draw it is how you get a page of blank squares instead of icons.
  el.addEventListener("load",  () => setState({ ready: true }));
  el.addEventListener("error", () => { /* offline, blocked, bad id — free set stands */ });
  document.head.appendChild(el);
}

type BootBranding = { iconKitUrl?: string | null; iconStyle?: string | null };

let bootBranding: Promise<unknown> | null = null;

/**
 * The branding answer this load already fetched, once: the logo and favicon want the
 * same endpoint moments later. Taken once, so a refresh after an admin's change asks
 * the server. Null (nothing to reuse) when it failed or has been taken.
 */
export function takeBootBranding(): Promise<unknown> | null {
  const taken = bootBranding;
  bootBranding = null;
  return taken;
}

/**
 * Inject from the last known value, then confirm with the server.
 *
 * ⚠ The cache is what stops the icons visibly swapping on every visit. The app is a
 * static SPA, so without it the kit could only be requested after the config
 * round-trip and every load would start free and change under the reader.
 *
 * A kit or style that has CHANGED takes effect on the next load; a script that has
 * executed cannot be unloaded. Nothing here is awaited: no part of the app's boot
 * should wait on a third-party script.
 */
export function startIconKit(): void {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const { url, style } = JSON.parse(cached) as { url?: string; style?: string };
      if (isIconStyle(style)) setState({ style });
      if (url) inject(url);
    }
  } catch { /* private mode, blocked or corrupt storage — the fetch below still runs */ }

  const inPage = takeBootValue("branding") as BootBranding | undefined;
  const branding = inPage
    ? Promise.resolve(inPage)
    : fetch("/api/appearance/branding", { credentials: "include" })
      .then((r) => (r.ok ? r.json() as Promise<BootBranding> : null))
      .catch(() => null);
  bootBranding = branding;

  void branding
    .then((data) => {
      const url   = data?.iconKitUrl ?? null;
      const style = isIconStyle(data?.iconStyle) ? data!.iconStyle : DEFAULT_ICON_STYLE;
      try {
        if (url) localStorage.setItem(CACHE_KEY, JSON.stringify({ url, style }));
        else localStorage.removeItem(CACHE_KEY);
      } catch { /* nothing to do; this load still works */ }
      setState({ style });
      if (url) inject(url);
    })
    .catch(() => { /* offline or installing — the bundled free set still draws */ });
}

/** Test seam. Not used by the app. */
export function __setIconKitState(next: Partial<IconKitState>): void {
  setState(next);
}
