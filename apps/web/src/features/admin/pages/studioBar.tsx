/**
 * Theme Studio's one top bar, and the places in it a mode may fill.
 *
 * The Studio owns the bar — back, theme name, modes, Publish, the "⋯" menu — but some
 * of what sits in it belongs to the open mode: the Layout editor's document picker,
 * its undo/redo and save state, and its draft actions in the menu. Those are rendered
 * by the editor (it holds the state they act on) and PORTALED into the slots named
 * here, so there is one bar and no second toolbar under it.
 *
 * A slot is `null` until the Studio has mounted it; the menu slot exists only while
 * the menu is open.
 */
import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface StudioBarSlots {
  /** Centre of the bar: the document picker. */
  center: HTMLElement | null;
  /** Right of centre, before Publish: undo/redo and the save state. */
  tools: HTMLElement | null;
  /** Inside the open "⋯" menu, above the Studio's own Reset theme. */
  menu: HTMLElement | null;
  closeMenu: () => void;
}

export const StudioBarContext = createContext<StudioBarSlots | null>(null);

export function useStudioBar(): StudioBarSlots | null {
  return useContext(StudioBarContext);
}

/** Renders `children` into one of the Studio bar's slots, or nothing outside the Studio. */
export function StudioBarPortal({ slot, children }: {
  slot: "center" | "tools" | "menu";
  children: ReactNode;
}) {
  const el = useStudioBar()?.[slot] ?? null;
  return el ? createPortal(children, el) : null;
}
