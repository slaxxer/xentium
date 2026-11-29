## 1.0.0-rc.5

The fifth release candidate for 1.0.0: a much faster first load, a calmer Theme Studio
that gives your page most of the screen, clearer rules for lifting bans, and members can
now see their own bans. This is the last candidate with new features:
from here to 1.0.0 we only ship fixes.

### Changed

- **Theme Studio opens full screen, and your page gets most of it.** Four stacked toolbars
  became one bar: back to Themes, the modes, the page you are editing, undo and redo,
  Publish (with a count of what goes live) and a menu for everything else, such as Site
  layout, the tour, Simple or Advanced, and the reset actions.
  - The page is drawn much larger. At 1440 pixels wide it went from about 31% to 78% of its
    real size.
  - Tools float over the page instead of taking columns. Press + to add a ready-made
    section or a block (one search covers both), or open the outline for the whole tree.
  - A block's settings only appear while it is selected, in three tabs: Content, Look and
    Visibility. Click empty space or press Esc to close them.
  - Moving, copying and removing a block are on the block itself, in a small toolbar at
    its corner.
  - Who you are viewing as, the preview width and "changes" sit in a dock at the bottom.
    Theme colours and corners now live only in Colours & type.
  - The page's areas are outlined and named on the canvas: Header, Navbar, Page and
    Footer. Click a name to select that area. While you drag, they show where a block can
    go.
- **The account menu is one block.** The moderation tool, the bell, the icons your add-ons
  put there, the admin link, search and your avatar now select, move and style as one
  piece. Its settings switch each part on or off. Headers you already arranged look the
  same as before.
- **The account menu shows where it really is.** Choose Masthead or Navbar in the Header's
  settings, or drag the menu there on the page. Before, switching the masthead's buttons
  off drew the menu in the navbar while the editor still had it in the masthead.
- **The account menu in the masthead is a quieter pill.** By default it is a dark wash
  (`rgba(0, 0, 0, 0.3)`) with white icons and no dividers between them. Change it in
  Colours & type under User menu. On phones it tightens and shows your avatar without
  your name, so every icon fits on the screen.
- **The first visit loads much faster.** Xentium now compresses what it sends, so sites
  behind a default nginx setup no longer send JavaScript and CSS at full size. Plugin
  bundles download together instead of one after another.
  - In our test (simulated slow 4G, guest home page, 10 add-ons), first content went from
    25.6 s to 6.9 s, first paint from 10.0 s to 2.3 s, and the download from 6.2 MB to
    2.7 MB. A reload went from 2.5 s to 1.2 s. Your numbers depend on your site and setup.
- **Pages ask your server for much less.** A page now brings its startup data with it
  instead of fetching each piece separately. In our test (10 add-ons) the calls behind a
  home page went from 35 to 20 for guests and from 41 to 28 for members.
- **An open tab is quieter.** It went from about seven background requests a minute to
  about three. Maintenance mode now reaches open pages the moment you switch it.
- **The editor loads when it is needed.** Visitors on pages with no article text or editor
  no longer download it, including on add-on pages, with no update to the add-on.
- **A plain page outline shows while the app loads**, in your site's colours, instead of a
  blank page.
- **Lifting someone else's ban takes its own permission,** `moderation.ban.lift.others`.
  Anyone who may ban can still lift their own bans. A ban from another moderator or from
  the system needs the new permission, wherever it is lifted. Administrators and
  Supermoderators have it by default.
- **Members can see their own bans** on their profile's Warnings tab: who issued each one,
  or that it was automatic, and how it ended. IP addresses stay with staff. Ban
  notifications link to that entry.
- **A ban can be lifted from its Moderation Log entry.** Bans still in force are marked
  "Still active".

- **A new maintenance page.** A status sheet now rests over the outline of your site, so
  visitors can see it is only paused. It has everything the old one had: countdown, steps or
  progress bar, affected services, your links and staff sign-in.
- **Maintenance links show their names**, and you can now name them in the settings and
  link to an email address (`mailto:`).

### Fixed

- Theme Studio now publishes layouts, styles, and history together. A failed publish keeps the previous revision live, and edits saved during publication are included or stay in drafts.

- **Automatic bans from the warning ladder count as system bans.** The moderator whose
  warning tripped the ladder could lift the ban without holding the permission above.
- **An expired sign-in no longer locks admins out during maintenance.** The ACP stopped
  working 15 minutes after the last token renewal, until you reloaded the page.
- **Staff can sign in from the maintenance page with a username.** Its form only took an email
  address, even on sites set to sign in by username. It now follows ACP → Settings → Login.
- **The account page follows your content width.** It kept a fixed width when you changed
  Content width in Theme Studio.
- **Article text no longer risks blanking the page.** A timing fault in how it is drawn
  could take the whole page down for a signed-in reader.
- **"Check now" on the Updates page also checks for a new Xentium,** not only for add-ons.
- **A licence with no update end date reads "Lifetime"** in ACP → License, instead of a dash.

### Security

- Updated dependencies with known vulnerabilities, including `body-parser`, `qs` and
  `undici`. We found no way to exploit them on a Xentium site: compressed request bodies
  were already refused, and `undici` is only used by test and docs tooling.

## Upgrading

- Update from the ACP or run `npx xentium update 1.0.0-rc.5` in your site's folder.
  No database changes.
- **If you have moderators who lift other moderators' bans,** give their group
  `moderation.ban.lift.others` in ACP → Permissions. Without it they can only lift bans
  they issued themselves.
- Automatic bans issued before this version keep the moderator recorded on them, so that
  moderator can still lift them.
- **If you placed an add-on's header icon on its own** in Theme Studio, it stays where you
  put it. New add-on icons appear in the account menu instead, under "Add-on icons".
