/**
 * Site-chrome blocks (ADR-0005 Amendment 1).
 *
 * The navbar and footer, element by element, so an admin can rearrange them —
 * logo position, whether search sits centre or right, whether "who's online"
 * comes before or after the group legend.
 *
 * Two rules run through all of it:
 *
 *  - **Each block owns its own visibility.** `userMenu` shows an avatar when
 *    signed in and sign-in buttons when not; `notifications` renders nothing for
 *    guests. The admin arranges WHERE a block sits, never WHETHER it appears —
 *    otherwise a header could be built that is empty for the visitors who most
 *    need it, and we would need one document per auth state.
 *  - **Markup is moved, not rewritten.** Each block renders the same JSX the
 *    hardcoded component did, so the shipped defaults are byte-identical to what
 *    the site looked like before the layout system touched it.
 */
import { Children, isValidElement, type ReactNode } from "react";
import { blockPropSchemas, blockTypesIn, HEADER_BAND_REGION, type BlockNode, type LayoutDocument } from "@xentium/contracts";
import i18n from "i18next";
import { registerBlock, type BlockProps } from "../blockRegistry";
import { individuallyPlacedSlotIds } from "../slotBlocks";
import { editingTemplate } from "../useLayout";
import { LayoutRegion, useRenderedDocument } from "../LayoutRenderer";
import { usePageBand } from "../siteFrame";
import { slotRegistry } from "../../plugins/slotRegistry";
import {
  NavLogo, NavPrimaryLinks, NavSearchBlock, NavMobileMenu,
  NavNotifications, NavModTool, NavAdminLink, NavUserMenu,
} from "../../layouts/PubNav";
import {
  FooterWhosOnline, FooterGroupLegend, FooterBoardStats, FooterBranding, FooterLinks, FooterText, FooterBar,
} from "../../layouts/SiteFooter";
import { sectionBackground } from "./coreBlocks";
import { isEditorPreview } from "../previewMode";
import { useSiteConfig } from "../../hooks/useSiteConfig";
import "./chromeBlocks.scss";
import { USER_MENU_PARTS } from "../userMenuParts";
import { MemberWidget } from "../../components/MembersOnly";

const CHROME_HEADER = ["chrome.header"];
const CHROME_FOOTER = ["chrome.footer"];

// ── Header ──────────────────────────────────────────────────────────────────

/**
 * The nav strip — a row, and a container whose children are what is in it.
 *
 * It renders the markup `PubNav` used to render inline, so the shipped default looks
 * exactly as it did when the navbar was a template with three regions. What changed
 * is WHERE the arrangement lives: a child's `align` says which end of the row it sits
 * at, replacing region membership.
 *
 * ⚠ The children are rendered by the layout renderer, not by this component — it
 * receives them already wrapped, so a child's `align` cannot be read here. The row is
 * laid out in CSS from `[data-xt-align]`, which `RenderNode` stamps on the wrapper;
 * that also keeps a plugin's block alignable without it knowing anything about us.
 */
/**
 * THE HEADER — the band, and the logo in it.
 *
 * One block rather than a `section` an admin has to assemble (full width, a height,
 * two colour stops, a `logo` dropped inside): this is the site's most recognisable
 * element and it should be one thing with four settings. `section` is still there for
 * every OTHER band; what makes this one different is that it is the header.
 *
 * ⚠ `height` is a FLOOR (`min-height`). A translated site name, a bigger font from an
 * accessibility setting or a taller logo must push the band, never be clipped by it.
 *
 * ⚠ The inner column matches `.xt-region` and `.pub-nav__inner` exactly, which is
 * what puts the masthead logo directly above the navbar's own instead of a few pixels
 * off. Those numbers live in `chromeBlocks.scss` next to the rule that uses them.
 */
/** The node a rendered child came from — `RenderNode` elements carry it as a prop. */
const childNode = (child: ReactNode): BlockNode | undefined =>
  isValidElement<{ node?: BlockNode }>(child) ? child.props.node : undefined;

/** The masthead's account buttons — what "Buttons: Log in / account menu" switches. */
const ACCOUNT_TYPES = new Set(["userMenu", "modTool", "notifications", "headerWidgets", "adminLink"]);
/**
 * What goes in the masthead's CONTENT, under the logo row: text, pictures, buttons,
 * columns, and the page's own masthead. An allowlist, so anything a stored masthead
 * already holds stays where it was (the action group).
 */
const BODY_TYPES = new Set(["eyebrow", "heading", "richText", "image", "spacer", "columns", "buttons", "mastheadPage"]);
/** Carried pieces that move into the hamburger menu on narrow screens. */
const MENU_TYPES = new Set(["search", "modTool", "headerWidgets", "adminLink"]);

function SiteHeaderBlock({ props, children }: BlockProps<{
  height?: number; showLogo?: boolean; showWordmark?: boolean;
  showMasthead?: boolean; logoAlign?: "left" | "center"; showTagline?: boolean; showButtons?: boolean;
  backgroundMode?: "image" | "gradient";
  backgroundImage?: string; backgroundGradient?: string[]; backgroundAngle?: number;
}>) {
  const { data: config } = useSiteConfig();
  // Image mode draws the image over the gradient (which shows until one is chosen);
  // gradient mode draws the gradient alone. Both values are kept either way.
  const background = sectionBackground({
    ...props,
    backgroundImage: props.backgroundMode === "image" ? props.backgroundImage : "",
  });

  /*
   * Hidden masthead: nothing on the site — the navbar carries the logo and account
   * actions instead. In the editor a slim marker stays, or the block could not be
   * clicked to switch it back on.
   */
  if (props.showMasthead === false) {
    return isEditorPreview() ? <div className="xt-header xt-header--hidden">{i18n.t("common:blockRender.mastheadHidden")}</div> : null;
  }

  // The logo is the brand; everything else placed in the header is the action group.
  const all = Children.toArray(children);
  const logos = all.filter((c) => childNode(c)?.type === "logo");
  // Buttons off: the account buttons leave the masthead (the navbar draws them).
  const body = all.filter((c) => BODY_TYPES.has(childNode(c)?.type ?? ""));
  const actions = all.filter((c) => {
    const type = childNode(c)?.type;
    return type !== "logo" && !BODY_TYPES.has(type ?? "") && !(props.showButtons === false && type && ACCOUNT_TYPES.has(type));
  });
  // A header from before it was a container draws its own logo.
  const legacyLogo = logos.length === 0 && props.showLogo !== false;
  const tagline = props.showTagline ? config?.siteTagline?.trim() : "";
  const centered = props.logoAlign === "center";

  return (
    <div
      className={`xt-header${background ? " xt-header--bg" : ""}${centered ? " xt-header--center" : ""}`}
      data-bg={props.backgroundMode ?? "gradient"}
      style={{
        minHeight: `${props.height ?? 250}px`,
        ...(background ? { backgroundImage: background } : {}),
      }}
    >
      <div className="xt-header__inner">
        <div className="xt-header__brand">
          {logos}
          {legacyLogo && <NavLogo showWordmark={props.showWordmark !== false} />}
          {tagline && <p className="xt-header__tagline">{tagline}</p>}
        </div>
        {actions.length > 0 && <div className="xt-header__actions">{actions}</div>}
        {body.length > 0 && <div className="xt-header__body">{body}</div>}
      </div>
    </div>
  );
}

registerBlock({
  type:      "header",
  schema:    blockPropSchemas.header,
  container: true,
  editorMeta: { surface: true, label: "Header", category: "structure", allowedTemplates: CHROME_HEADER },
  component: SiteHeaderBlock,
});

/**
 * The page's own masthead: its `headerBand` region, drawn here inside the site's
 * masthead. A page without one draws nothing, and the masthead is the site's as
 * always. (A site header without this block gets the band under the header.)
 */
function MastheadPageBlock() {
  const band = usePageBand();
  if (!band) {
    return isEditorPreview() ? <div className="xt-header__pagehint">{i18n.t("common:blockRender.mastheadPage")}</div> : null;
  }
  return <LayoutRegion document={band.document} region={HEADER_BAND_REGION} context={band.context} />;
}

registerBlock({
  type:      "mastheadPage",
  schema:    blockPropSchemas.mastheadPage,
  editorMeta: { label: "This page's masthead", category: "structure", allowedTemplates: CHROME_HEADER, onlyInside: ["header"] },
  component: MastheadPageBlock,
});

/** The chrome's `header` block, wherever it sits. */
function findHeader(doc: LayoutDocument | null | undefined): BlockNode | undefined {
  const walk = (nodes: BlockNode[]): BlockNode | undefined => {
    for (const n of nodes) {
      if (n.type === "header") return n;
      const hit = n.children && walk(n.children);
      if (hit) return hit;
    }
    return undefined;
  };
  return doc ? walk(Object.values(doc.regions).flat()) : undefined;
}

/**
 * What the navbar draws on the masthead's behalf while it is hidden. Plain components,
 * not blocks: these are stand-ins for blocks that live in the header, and they go
 * away the moment the masthead is back.
 */
const CARRIED: Record<string, () => ReactNode> = {
  search:        () => <NavSearchBlock expanded={false} />,
  headerWidgets: () => <MemberWidget>{slotRegistry.getHeaderWidgets().map((w) => <w.component key={w.id} />)}</MemberWidget>,
  modTool:       () => <NavModTool />,
  notifications: () => <BellBlock />,
  adminLink:     () => <NavAdminLink />,
  userMenu:      () => <NavUserMenu />,
};

function NavbarBlock({ props, children }: BlockProps<{
  sticky?: boolean; height?: number; tone?: "theme" | "dark" | "brand" | "light"; accountAlign?: "right" | "left";
}>) {
  // The document from context, like `headerWidgets`: in the editor the unsaved one is
  // on screen, and this has to agree with it.
  const doc = useRenderedDocument();
  const header = findHeader(doc);
  const hp = (header?.props ?? {}) as { showMasthead?: boolean; showButtons?: boolean };
  const mastheadShown = !!header && hp.showMasthead !== false;
  const buttonsShown = mastheadShown && hp.showButtons !== false;

  const own = new Set(Children.toArray(children).map((c) => childNode(c)?.type).filter(Boolean));
  // Masthead hidden (or deleted): the small logo is forced on…
  const needLogo = !mastheadShown && !own.has("logo");
  // …and whatever the masthead held comes down into the strip: everything when it is
  // hidden, the account buttons when only they are switched off.
  //
  // The account menu comes down WITH the icons it holds, in its order, avatar last:
  // each piece is listed with the masthead child it belongs to (`of`), which is what
  // the buttons switch and the navbar's own copy are checked against.
  const pieces = (header?.children ?? []).flatMap((n) => n.type === "userMenu"
    ? [...(n.children ?? []).map((c) => ({ t: c.type, of: n.type })), { t: n.type, of: n.type }]
    : [{ t: n.type, of: n.type }]);
  const carriedPieces = pieces
    .filter(({ t, of }) => CARRIED[t] && !own.has(t) && !own.has(of)
      && (!mastheadShown || (!buttonsShown && ACCOUNT_TYPES.has(of))));
  const carried = [...new Set(carriedPieces.map(({ t }) => t))];
  /*
   * The account menu, when it is what came down. In the editor preview its pieces are
   * wrapped in a stand-in carrying the MENU's identity: the menu is one sealed block,
   * and with the masthead's buttons off this copy is the only place it is on screen —
   * clicking the bell here has to select the menu, not the navbar it happens to sit in.
   */
  const menuNode = header?.children?.find((n) => n.type === "userMenu");
  /*
   * SMALL SCREENS (≤860px, where the hamburger shows): a menu that lives in the masthead
   * comes down into this row anyway, at its right end beside search, and the masthead's
   * pill is hidden (CSS). One row reads better on a phone than a pill floating over the
   * band. Rendered always and shown by CSS, so no width is read in script.
   */
  const narrowCopy = buttonsShown && !!menuNode && !own.has("userMenu") && !carried.includes("userMenu")
    ? [...(menuNode.children ?? []).map((c) => c.type), "userMenu"].filter((t) => CARRIED[t])
    : [];
  const fromMenu = new Set(carriedPieces.filter(({ of }) => of === "userMenu").map(({ t }) => t));
  const standIn = isEditorPreview() && !!menuNode && fromMenu.size > 0 && !!header && !!doc;

  const accountLeft = props.accountAlign === "left";
  const classes = [
    "pub-nav",
    accountLeft && "pub-nav--account-left",
    props.sticky === false && "pub-nav--static",
    props.tone && props.tone !== "theme" && `pub-nav--tone-${props.tone}`,
  ].filter(Boolean).join(" ");

  // On narrow screens these leave the bar for the hamburger menu (CSS hides them
  // here by `data-xt-carried`; the menu draws its own copies). The bell and the
  // account menu stay in the bar: they are what a member checks most.
  const inMenu = [...new Set([...carried, ...narrowCopy])].filter((t) => MENU_TYPES.has(t));
  const item = (t: string) => <span key={t} className="pub-nav__carried-item" data-xt-carried={t}>{CARRIED[t]!()}</span>;
  const carriedGroup = carried.length > 0 && (
    <div className="pub-nav__carried">
      {standIn ? (
        <>
          {carried.filter((t) => !fromMenu.has(t)).map(item)}
          {/* Shaped like a renderer wrapper (contents + one real box), which is what
              the bridge measures a block by. */}
          <div style={{ display: "contents" }}
            data-xt-block={menuNode!.id} data-xt-type="userMenu" data-xt-parent={header!.id}
            data-xt-region="header" data-xt-template={doc!.templateKey}
            // Draggable like the menu itself while the header is the open document:
            // dropping it in the masthead or the navbar moves it there for real.
            {...((editingTemplate() ?? doc!.templateKey) === doc!.templateKey ? { "data-xt-drag": "1" } : {})}>
            <div className="pub-nav__carried pub-nav__carried--menu">
              {carried.filter((t) => fromMenu.has(t)).map(item)}
            </div>
          </div>
        </>
      ) : carried.map(item)}
    </div>
  );
  const menu = (
    <NavMobileMenu tools={inMenu.filter((t) => t !== "search").length > 0
      ? inMenu.filter((t) => t !== "search").map((t) => <span key={t} className="pub-nav__sheet-tool">{CARRIED[t]!()}</span>)
      : undefined} />
  );
  const narrowGroup = narrowCopy.length > 0 && (
    <div className="pub-nav__carried pub-nav__carried--narrow">
      {isEditorPreview() && menuNode && header && doc ? (
        // The same stand-in as above: in the editor this copy IS the menu.
        <div style={{ display: "contents" }}
          data-xt-block={menuNode.id} data-xt-type="userMenu" data-xt-parent={header.id}
          data-xt-region="header" data-xt-template={doc.templateKey}>
          <div className="pub-nav__carried pub-nav__carried--menu">{narrowCopy.map(item)}</div>
        </div>
      ) : narrowCopy.map(item)}
    </div>
  );
  const kids = Children.toArray(children);
  const logoKids = kids.filter((c) => childNode(c)?.type === "logo");
  const otherKids = kids.filter((c) => childNode(c)?.type !== "logo");

  return (
    <nav className={classes} style={props.height ? { ["--nav-height" as string]: `${props.height}px` } : undefined}>
      <div className="pub-nav__inner">
        {needLogo && <NavLogo showWordmark />}
        {/* Account menu on the left: straight after the logo, before the links. */}
        {accountLeft ? <>{logoKids}{carriedGroup}{otherKids}</> : <>{children}{carriedGroup}</>}
        {narrowGroup}
        {menu}
      </div>
    </nav>
  );
}

registerBlock({
  type:      "navbar",
  schema:    blockPropSchemas.navbar,
  container: true,
  editorMeta: { surface: true, label: "Navbar", category: "structure", allowedTemplates: CHROME_HEADER },
  component: NavbarBlock,
});

registerBlock({
  type:   "logo",
  schema: blockPropSchemas.logo,
  editorMeta: { label: "Logo", category: "structure", allowedTemplates: CHROME_HEADER },
  component: ({ props }: BlockProps<{ showWordmark: boolean }>) =>
    <NavLogo showWordmark={props.showWordmark} />,
});

registerBlock({
  type:   "navLinks",
  schema: blockPropSchemas.navLinks,
  editorMeta: { label: "Navigation links", category: "content", allowedTemplates: CHROME_HEADER },
  component: () => <NavPrimaryLinks />,
});

registerBlock({
  type:   "search",
  schema: blockPropSchemas.search,
  editorMeta: { label: "Search", category: "content", allowedTemplates: CHROME_HEADER },
  component: ({ props }: BlockProps<{ expanded: boolean }>) => <NavSearchBlock expanded={props.expanded} />,
});

/**
 * The bell — and, for a header that does not place a `modTool` block, the moderation
 * shield beside it.
 *
 * The shield used to be part of this block. Saved headers and the layouts themes ship
 * were written then, so a document that has no `modTool` of its own keeps getting the
 * shield here; once one is placed, this is the bell alone. Same rule as `headerWidgets`
 * and the plugin icons placed on their own: never both, never neither.
 */
function BellBlock({ icon }: { icon?: string } = {}) {
  // The document from context: in the editor the unsaved one is on screen.
  const doc = useRenderedDocument();
  const placesModTool = !!doc && blockTypesIn(doc).has("modTool");
  return <NavNotifications withModTool={!placesModTool} icon={icon} />;
}

registerBlock({
  type:   "modTool",
  schema: blockPropSchemas.modTool,
  // A PART of the account menu (switched in its settings), not placed on its own any
  // more; still renders wherever a stored header has one.
  editorMeta: { label: "Moderation tool", category: "content", allowedTemplates: CHROME_HEADER, retired: true },
  component: ({ props }: BlockProps<{ icon?: string }>) => <NavModTool icon={props.icon} />,
});

registerBlock({
  type:   "notifications",
  schema: blockPropSchemas.notifications,
  editorMeta: { label: "Notification bell", category: "content", allowedTemplates: CHROME_HEADER, retired: true },
  component: ({ props }: BlockProps<{ icon?: string }>) => <BellBlock icon={props.icon} />,
});

registerBlock({
  type:   "adminLink",
  schema: blockPropSchemas.adminLink,
  editorMeta: { label: "Admin panel link", category: "content", allowedTemplates: CHROME_HEADER, retired: true },
  component: () => <NavAdminLink />,
});

registerBlock({
  type:   "headerWidgets",
  schema: blockPropSchemas.headerWidgets,
  editorMeta: { label: "Plugin icons", category: "plugin", allowedTemplates: CHROME_HEADER, retired: true },
  // Compatibility path: renders every `registerHeaderWidget` in one place, so
  // plugins that already inject a navbar item (messaging's inbox bell) keep
  // working untouched.
  //
  // Each widget ALSO exists as its own block now (`layout/slotBlocks.tsx`), which is
  // how an admin positions one independently. Rendering it in both places would show
  // it twice, so this cluster skips whatever the document already places on its own —
  // making the two mechanisms alternatives rather than a duplication hazard.
  component: () => {
    // The document from context, not a fresh lookup by key: in the editor's preview
    // the unsaved document is what is on screen, and a lookup would consult the saved
    // one and disagree with what the admin is looking at.
    const doc = useRenderedDocument();
    const placed = individuallyPlacedSlotIds(doc ? blockTypesIn(doc) : [], "headerWidget");
    return (
      <MemberWidget>
        {slotRegistry.getHeaderWidgets()
          .filter((w) => !placed.has(w.id))
          .map((w) => <w.component key={w.id} />)}
      </MemberWidget>
    );
  },
});

/**
 * The account menu — and the member's icons, which are ITS children: the moderation
 * tool, the bell, plugin icons, the admin link, search. They are drawn in one row
 * with the avatar last, so the menu is one block to place, not six siblings that
 * happened to share the masthead's pill. A guest sees whatever of them is for guests
 * (search), then Log in.
 *
 * SEALED (user decision 2026-11-07): the editor treats the whole cluster as ONE block.
 * Clicking the bell or a plugin's icon selects the menu; its settings switch the
 * parts on and off (`USER_MENU_PARTS`). Stored as children all the same, so every saved
 * header and theme package renders unchanged.
 */
registerBlock({
  type:      "userMenu",
  schema:    blockPropSchemas.userMenu,
  container: true,
  sealed:    true,
  childTypes: [...USER_MENU_PARTS],
  editorMeta: { label: "Account menu", category: "content", allowedTemplates: CHROME_HEADER },
  component: ({ children }) => (
    <div className="xt-account">
      {children}
      <NavUserMenu />
    </div>
  ),
});

// ── Footer ──────────────────────────────────────────────────────────────────

/**
 * THE FOOTER — the band, and everything in it.
 *
 * A CONTAINER, unlike the header's band: the masthead sits above the navbar and is a
 * block of its own, while the footer's band IS what holds its pieces. Painting them
 * onto it means they are its children, not its siblings.
 *
 * ⚠ The class is `.xt-foot` and must stay `.xt-foot` — it is `SCOPE_SELECTOR.footer`,
 * so the Style Editor's entire Footer section is emitted under it. The background
 * here is drawn OVER `--footer-bg` (which that panel sets) rather than instead of it:
 * a footer with no gradient of its own keeps whatever the Style Editor gave it, so
 * adopting this block changes nothing about how an existing site looks.
 */
function SiteFooterBlock({ props, children }: BlockProps<{
  minHeight?: number; showTopBorder?: boolean;
  backgroundImage?: string; backgroundGradient?: string[]; backgroundAngle?: number;
}> ) {
  const background = sectionBackground(props);
  const classes = [
    "xt-foot",
    background ? "xt-foot--bg" : "",
    props.showTopBorder === false ? "xt-foot--noline" : "",
  ].filter(Boolean).join(" ");
  return (
    <div
      className={classes}
      style={{
        ...(props.minHeight ? { minHeight: `${props.minHeight}px` } : {}),
        ...(background ? { backgroundImage: background } : {}),
      }}
    >
      {/* ⚠ The band is FULL WIDTH and the column is inside it — the same shape as
          `.xt-header` / `.xt-header__inner`. The band has to reach the edges of the
          window for a background to mean anything, and its contents have to line up
          with the page above it; one element cannot do both. */}
      <div className="xt-foot__inner">{children}</div>
    </div>
  );
}

registerBlock({
  type:      "footer",
  schema:    blockPropSchemas.footer,
  container: true,
  editorMeta: { surface: true, label: "Footer", category: "structure", allowedTemplates: CHROME_FOOTER },
  component: SiteFooterBlock,
});

registerBlock({
  type:   "whosOnline",
  schema: blockPropSchemas.whosOnline,
  editorMeta: { label: "Who's online", category: "data", allowedTemplates: CHROME_FOOTER },
  component: ({ props }: BlockProps<{ maxNames: number }>) => <FooterWhosOnline maxNames={props.maxNames} />,
});

registerBlock({
  type:   "groupLegend",
  schema: blockPropSchemas.groupLegend,
  editorMeta: { label: "Group legend", category: "data", allowedTemplates: CHROME_FOOTER },
  component: () => <FooterGroupLegend />,
});

registerBlock({
  type:   "boardStats",
  schema: blockPropSchemas.boardStats,
  editorMeta: { label: "Board stats", category: "data", allowedTemplates: CHROME_FOOTER },
  component: () => <FooterBoardStats />,
});

registerBlock({
  type:   "footerBar",
  schema: blockPropSchemas.footerBar,
  editorMeta: { label: "Footer bar", category: "content", allowedTemplates: CHROME_FOOTER },
  component: ({ props }: BlockProps<{ showUptime: boolean; showThemeChooser: boolean }>) =>
    <FooterBar showUptime={props.showUptime} showThemeChooser={props.showThemeChooser} />,
});

// Superseded by `footerBar`: still render where stored, no longer offered.
registerBlock({
  type:   "footerLinks",
  schema: blockPropSchemas.footerLinks,
  editorMeta: { label: "Footer links", category: "content", allowedTemplates: CHROME_FOOTER, retired: true },
  component: ({ props }: BlockProps<{ showThemeChooser: boolean }>) =>
    <FooterLinks showThemeChooser={props.showThemeChooser} />,
});

registerBlock({
  type:   "footerText",
  schema: blockPropSchemas.footerText,
  editorMeta: { label: "Footer text", category: "content", allowedTemplates: CHROME_FOOTER, retired: true },
  component: ({ props }: BlockProps<{ showUptime: boolean }>) => <FooterText showUptime={props.showUptime} />,
});

registerBlock({
  type:   "branding",
  schema: blockPropSchemas.branding,
  // Superseded by `footerLinks` + `footerText`.
  editorMeta: { label: "Copyright & uptime", category: "content", allowedTemplates: CHROME_FOOTER, retired: true },
  component: ({ props }: BlockProps<{ showUptime: boolean; showThemeChooser: boolean }>) => (
    <FooterBranding showUptime={props.showUptime} showThemeChooser={props.showThemeChooser} />
  ),
});
