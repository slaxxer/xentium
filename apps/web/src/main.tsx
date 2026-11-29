import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./lib/i18n";
import { startIconKit } from "./lib/iconKit";
import "./hooks/useFont"; // applies stored font to --ff-sans before first render
import App from "./app/App";
import { loadPluginBundles } from "./plugins/loadBundles";
import { takeBootValue } from "./lib/bootData";
import "./plugins/host-globals"; // sets window.__XENTIUM_HOST__ before any plugin bundle loads
import "./layout/blocks/coreBlocks";   // registers the core block catalogue before first render
import "./layout/blocks/chromeBlocks"; // navbar + footer blocks (ADR-0005 Amendment 1)
import "./layout/blocks/pageTemplateBlocks"; // article.detail (deliberately whole-page)
import "./layout/blocks/profileBlocks";      // profile, decomposed into movable pieces
import "./layout/blocks/memberBlocks";       // members, decomposed into movable pieces
import "./layout/blocks/homeBlocks";         // home, decomposed into movable pieces
import "./layout/blocks/guestBlocks";        // the guest landing, likewise
import "./styles/index.scss";
// Figtree + Bricolage Grotesque: the core look's text and heading faces.
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/500.css";
import "@fontsource/figtree/600.css";
import "@fontsource/figtree/700.css";
import "@fontsource/bricolage-grotesque/500.css";
import "@fontsource/bricolage-grotesque/600.css";
import "@fontsource/bricolage-grotesque/700.css";
import "@fontsource/bricolage-grotesque/800.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/montserrat/700.css";
import "@fontsource/ubuntu/400.css";
import "@fontsource/ubuntu/500.css";
import "@fontsource/ubuntu/700.css";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/500.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "@fontsource/open-sans/400.css";
import "@fontsource/open-sans/500.css";
import "@fontsource/open-sans/600.css";
import "@fontsource/open-sans/700.css";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
config.autoAddCss = false;

// ── Bootstrap: check enabled plugins, then render ─────────────────────────────
async function bootstrap() {
  // The site's FontAwesome kit, if its admin has one. Started FIRST and never
  // awaited: it is additive on top of the bundled free set, so nothing about the
  // app's boot should wait on a third-party script.
  startIconKit();

  // Site default language for visitors with no explicit choice (§60.3) —
  // makes the admin's chosen language take effect on every device, not just
  // the one that ran the installer (which has the wizard's xt_locale cookie).
  const { applySiteDefaultLocale } = await import("./lib/i18n");
  await applySiteDefaultLocale();

  // Fetch enabled plugin IDs from the public meta endpoint.
  // Falls back to empty array (all plugins disabled) on error.
  let enabled: { id: string; version?: string }[] = [];
  let enabledIds: string[] = [];
  let pluginLoadFailed = false;
  try {
    const inPage = takeBootValue("plugins");
    if (inPage) {
      enabled = inPage;
    } else {
      const res = await fetch("/api/meta/enabled-plugins", { credentials: "include" });
      if (res.ok) enabled = await res.json();
    }
    enabledIds = enabled.map((p) => p.id);
  } catch {
    // API unreachable (e.g. installer hasn't run yet, or transient outage) — no plugins active.
    // Set a flag so the app can warn the user if needed.
    pluginLoadFailed = true;
  }

  // Store the flag so App-level banners can warn the user to reload.
  if (pluginLoadFailed) {
    sessionStorage.setItem("pluginLoadFailed", "1");
  }

  // Activate enabled plugins' web entries.
  // Dev: build-time imports (full HMR). Prod: runtime-load compiled bundles.
  if (import.meta.env.DEV) {
    const { loadDevPlugins, DEV_PLUGIN_IDS } = await import("./plugins/dev-plugins");
    await loadDevPlugins(enabledIds);
    // Any enabled plugin without a build-time HMR entry (e.g. an uploaded
    // .xtplugin) is runtime-loaded from its compiled bundle, exactly like prod.
    await loadPluginBundles(enabled.filter((p) => !DEV_PLUGIN_IDS.includes(p.id)));
  } else {
    await loadPluginBundles(enabled);
  }

  // Every plugin slot contribution becomes its own layout block, so an admin can
  // position a plugin's UI as freely as core's. Must run AFTER the bundles have
  // registered their slots, and before the first render reads the registry.
  const { registerSlotBlocks } = await import("./layout/slotBlocks");
  registerSlotBlocks();

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap();
