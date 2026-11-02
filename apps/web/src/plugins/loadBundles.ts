import { pluginWebUrl } from "@xentium/contracts";

/**
 * Fetch and run enabled plugins' compiled bundles. Each reads shared deps from
 * window.__XENTIUM_HOST__ and registers into slotRegistry as a side effect.
 *
 * All at once, because the first paint waits for them: one at a time added a round
 * trip per plugin. `async = false` still RUNS them in the order they were added, so
 * registration order does not depend on which download finishes first.
 *
 * A bundle that fails is logged and skipped; the site still renders without it.
 */
export function loadPluginBundles(plugins: { id: string; version?: string }[]): Promise<void[]> {
  return Promise.all(plugins.map((p) => new Promise<void>((resolve) => {
    const s = document.createElement("script");
    // Cache-bust by installed version so a plugin update always loads the new
    // bundle (dynamically-injected scripts otherwise hit the HTTP cache).
    s.src = pluginWebUrl(p.id, p.version);
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => { console.error(`Failed to load plugin web bundle: ${p.id}`); resolve(); };
    document.head.appendChild(s);
  })));
}
