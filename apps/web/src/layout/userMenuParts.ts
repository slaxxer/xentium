/**
 * The account menu's PARTS, in the order they are drawn (the avatar comes last, drawn
 * by the menu itself). The menu is a sealed block: these are its children in the
 * document, switched on and off from its settings rather than placed one by one.
 */
export const USER_MENU_PARTS = ["modTool", "notifications", "headerWidgets", "adminLink", "search"] as const;
export type UserMenuPart = (typeof USER_MENU_PARTS)[number];
