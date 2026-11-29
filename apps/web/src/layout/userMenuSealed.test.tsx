/**
 * The account menu is ONE block in the editor (user decision 2026-11-07): its icons
 * are parts, switched in its settings, never placed, dropped into or listed alone.
 */
import { describe, expect, it } from "vitest";
import "./blocks/chromeBlocks";
import { acceptsChild, getBlock, isSealed, listPlaceableBlocks } from "./blockRegistry";
import { USER_MENU_PARTS } from "./userMenuParts";

describe("the sealed account menu", () => {
  it("is a sealed container whose children are exactly its parts", () => {
    const def = getBlock("userMenu");
    expect(def?.container).toBe(true);
    expect(isSealed("userMenu")).toBe(true);
    expect(def?.childTypes).toEqual([...USER_MENU_PARTS]);
  });

  it("accepts no drop, not even one of its own parts", () => {
    for (const part of USER_MENU_PARTS) expect(acceptsChild("userMenu", part)).toBe(false);
    expect(listPlaceableBlocks("chrome.header", "userMenu")).toEqual([]);
  });

  it("offers its parts nowhere on their own, except search", () => {
    const offered = listPlaceableBlocks("chrome.header").map((b) => b.type);
    expect(offered).toContain("userMenu");
    expect(offered).toContain("search");
    for (const part of ["modTool", "notifications", "headerWidgets", "adminLink"]) {
      expect(offered).not.toContain(part);
      // Still registered: a stored header that places one keeps rendering it.
      expect(getBlock(part)).toBeDefined();
    }
  });
});
