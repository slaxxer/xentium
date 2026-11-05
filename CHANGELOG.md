## 1.0.0-rc.5

The fifth release candidate for 1.0.0: a much faster first load, clearer rules for lifting
bans, and members can now see their own bans. This is the last candidate with new features:
from here to 1.0.0 we only ship fixes.

### Changed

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
