/**
 * Where the account menu sits, made LITERAL.
 *
 * The masthead's "account buttons off" switch used to draw the menu in the navbar while
 * the document kept it in the masthead, so the editor showed it in one place and stored
 * it in another, and dragging it could not change where it appeared. Now the menu's
 * position in the tree is where it is drawn: moving it into the masthead turns that
 * switch back on, moving it into the navbar puts it at the navbar's right end.
 *
 * Pure: returns the input unchanged when there is nothing to settle.
 */
import type { BlockNode } from "@xentium/contracts";
import { findNode, moveBlock, type Regions } from "./blockTree";

/** After `id` moved: make the masthead/navbar agree with where the menu now is. */
export function settleAccountMenu(regions: Regions, id: string): Regions {
  const at = findNode(regions, id);
  if (!at || at.node.type !== "userMenu" || !at.parentId) return regions;
  const parent = findNode(regions, at.parentId)?.node;
  if (!parent) return regions;

  if (parent.type === "header") {
    const hidesButtons = (parent.props as { showButtons?: boolean }).showButtons === false;
    if (!hidesButtons && !at.node.align) return regions;
    const next = structuredClone(regions);
    const band = findNode(next, parent.id)!.node;
    const menu = findNode(next, id)!.node;
    // Absent = on: the default is never stored.
    if (hidesButtons) { band.props = { ...band.props }; delete band.props.showButtons; }
    delete menu.align;
    return next;
  }

  if (parent.type === "navbar") {
    if (at.node.align) return regions;
    const next = structuredClone(regions);
    findNode(next, id)!.node.align = "right";
    return next;
  }
  return regions;
}

/** Every node of a type, anywhere. */
function firstOfType(regions: Regions, type: string): BlockNode | undefined {
  const walk = (nodes: BlockNode[]): BlockNode | undefined => {
    for (const n of nodes) {
      if (n.type === type) return n;
      const hit = n.children && walk(n.children);
      if (hit) return hit;
    }
    return undefined;
  };
  return walk(Object.values(regions).flat());
}

/** Where the menu is DRAWN now: the masthead, the navbar, or nowhere (no menu). */
export function accountMenuPlace(regions: Regions): "masthead" | "navbar" | null {
  const menu = firstOfType(regions, "userMenu");
  if (!menu) return null;
  const at = findNode(regions, menu.id)!;
  const parent = at.parentId ? findNode(regions, at.parentId)?.node : undefined;
  if (parent?.type === "header") {
    return (parent.props as { showButtons?: boolean }).showButtons === false ? "navbar" : "masthead";
  }
  return "navbar";
}

/** Move the menu to the end of the masthead or the navbar, and settle it there. */
export function placeAccountMenu(regions: Regions, to: "masthead" | "navbar"): Regions {
  const menu = firstOfType(regions, "userMenu");
  const target = firstOfType(regions, to === "masthead" ? "header" : "navbar");
  if (!menu || !target) return regions;
  const at = findNode(regions, target.id)!;
  const moved = findNode(regions, menu.id)!.parentId === target.id
    ? regions
    : moveBlock(regions, menu.id, { region: at.region, parentId: target.id, index: target.children?.length ?? 0 });
  return settleAccountMenu(moved, menu.id);
}
