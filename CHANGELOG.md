# Changelog

A log of every update to Kotree, from the newest to the oldest.

## [3.6.0-stable]

The update about the quieter plumbing: a reading order for the writing, replies that arrive from other sites, and a promise about uptime that anyone can check.

### Added

- Notes can now belong to a series: /notes/series lists every run in reading order, a part says where it sits in the run, and each series has a feed of its own
- Webmentions: a note collects replies from other sites, each one checked at its source before it is held for review, and an inbox in the dashboard approves or rejects it
- A media player in the Windows 95 desktop that synthesises two chiptunes in the browser, ships no audio files and stays quiet until you press play
- An SLO line on the status page and /api/slo.json: monitor coverage, the worst LCP of the week and the app error count of the day, each against a stated target and honest about what a missing heartbeat does not prove
- /api/notes.json and /api/projects.json for anyone who would rather read this site with a script
- Tag hubs now say what the tag is about instead of only repeating its name
- A seven-day range on /stats, as ordinary links, so the chart still works with JavaScript off
- Terminal shortcuts for the pages people actually open: `series`, `qr`, `health`, `slo`, `now` and `uses`

### Changed

- The dark and OLED colour schemes are gone. One light palette stays, and the old `theme` command answers with a plain explanation instead of an error
- A typo in the address bar is forgiven: the 404 page ranks exact hits first and falls back to the same subsequence matcher the command palette uses, so `projcts` finds Projects
- The page ships less JavaScript: the toaster, the five social brand icons and the three widgets that never paint on first load now cost less or wait for idle, about 40 kB less in all
- A database outage costs seconds instead of half a minute: Mongo gives up after two, retries after five, and the rate limiter falls back in process
- HTML responses carry a Server-Timing header for the proxy work, and /api/health adds database and app time, so a slow answer can be attributed without guessing
- Back links, tag chips, table-of-contents links and the poll archive summary meet the 24 px target WCAG 2.2 asks for, hidden microformat permalinks leave the tab order, and focus and fragments land below the fixed header instead of behind it
- The unglamorous half got its second turn: the Mongo facade, the admin dashboard and the API guards are now modules that each do one job, feeds and structured data share one escaping path, and the project gained CodeQL, an SBOM, a nightly cross-browser run, a preview smoke test and a link checker

### Fixed

- A copied deep link lands where it points: /changelog#3.5.0 and a project heading open at the card instead of the top of the page
- Release items in RSS and JSON Feed link to their real changelog anchor, so an item's id stops changing whenever a title is edited

## [3.5.0-stable]

The update about remembering things: where you stopped reading, where you left the windows, and what you wrote while the train was in a tunnel.

### Added

- A reading shelf at /shelf: save a note or a project, see how far through it you are, and pick up where you stopped
- Highlights you can keep on a page, each with a link that jumps straight back to the sentence
- Three reactions on every note and project, counted on the server and remembered on your device
- A week-on-week line on the stats page, and /api/stats.json for anyone who wants the numbers in a script
- The longest streak and the busiest hour of the year, drawn into the yearly recap
- The Windows 95 toy remembers where you left your windows and what colour your desktop was, and it grew a Start menu (with Display Properties, Exit and Shut Down) and a screensaver that kicks in when you leave it alone
- Uptime strips on the status page, drawn from daily heartbeats and honest about what a quiet day means: nobody checked, not that the site was down
- A privacy page at /privacy where this browser can see the messages it left on the wall and remove them — no account, no email, nothing to sign up for
- A switch in the dock for delivery notifications: if a message you wrote offline reaches the wall while the tab is closed, one notification says so, and clicking it opens the wall
- Live repository numbers on the Kotree project page, read from a cached copy so GitHub never holds the page up
- Project pages print as cleanly as notes do, and the terminal gained a `neofetch`

### Changed

- The guestbook no longer throws away a message that reads like an advert. It holds it for review, tells the author it is queued, and shows the moderator exactly why it was held — a score and its reasons, never a verdict
- Failed admin sign-ins, a run of app errors and a slow week now open the same rolling alert issue that CSP violations already did
- The guestbook can send its queued messages by hand instead of waiting for the connection to notice
- The top bar and the dock are proper landmarks now, so a screen reader can jump straight to the navigation, and the shortcuts list covers the terminal and the Windows 95 keys
- The accessibility statement names its dragging alternatives, and the Windows 95 machine was re-checked in Firefox and Safari rather than only Chrome
- Links in notes and projects are checked against a strict allowlist of schemes before anything becomes clickable
- The share image for Wrapped has the QR code painted into it rather than sitting beside it
- The unglamorous half got its turn: the database indexes are audited and a light load check runs on every push, the whole journey from home to guestbook is covered by one golden-path test, and there is now a note scaffold (`pnpm new:note`), a contributing guide and a set of ADRs for the decisions that are not obvious

### Fixed

- Two chips in the admin dashboard were unreadable in dark mode, sitting as dark text on a dark card

## [3.4.0-stable]

A big, quiet release: more to find, more to play with, and a lot of work you will only notice when something stops being annoying.

### Added

- Three more apps in the Windows 95 desktop — Notepad (its draft survives a reload), Calculator and a real Paint with PNG export
- A metro-style map on /explore showing every secret and which ones you have found
- Shareable badges: a small SVG image for any stat, ready for a README
- Streaks and achievements, with your progress exportable and importable as one file
- A five-question quiz about the site, with a best score worth beating
- QR codes for any page in three contrast-safe styles, downloadable as SVG or PNG
- Three new secrets — fourteen in total — plus seasonal touches for Valentine's, April Fools' and Halloween, switchable off
- Volume control and separate switches for tap sounds and alerts; haptics follow the same rules
- Six iOS launch images, so the app opens without a white flash on an iPhone
- Swipe down to close any dialog, and a year carousel inside Wrapped
- Gentle page transitions where the browser supports them, and none where it should not
- An OLED theme — true black, for the dark that wants to be darker — with every pair of colours still checked to stay readable
- A free accent colour picker that verifies contrast before it applies anything
- A print button on notes, so a note turns into a clean PDF
- Real-user timings on /status — the 75th percentile for LCP, INP, CLS, FCP and TTFB, sent anonymously by visitors' own browsers and labelled with the page they came from
- A thin progress line across the top of a note showing how much of it is left, drawn by the browser from your own scrolling, with no JavaScript involved
- A search page at /search that works with JavaScript switched off — every note and project, with results you can link to
- A badge builder on the stats page: pick a badge, copy the URL or the Markdown for your README
- Save the Wrapped recap as a 1080 × 1620 PNG, drawn in whichever accent colour you have chosen
- Windows in the Windows 95 desktop snap flush when you drop them near the screen edge or beside another window

### Changed

- The guestbook explains itself honestly when JavaScript is off, and moderation can preview a decrypted message in full formatting and hide messages in bulk
- Admin sign-in now needs a second factor (a code from your authenticator app, with recovery codes), sessions are listed and can be revoked, and every action lands in an audit log you can filter and export
- The offline promise is stronger: the shell opens with the network down, and queued messages are clearly marked
- Empty states across the site now use one honest style instead of stock imagery
- Reduced motion is respected everywhere — dialogs, page fades, transitions and carousels
- The icon set got a proper audit: maskable safe areas verified, and a favicon that finally exists
- The AI terminal wears the same window as the rest of the site now — a real title bar with a close button, full-width prompt bar — instead of a pretend operating-system frame
- The guestbook scrolls forever instead of hiding secrets behind a "load more" button, and the message list is tall enough to read more than two at a time
- On tablet-sized screens the links now sit two to a row with the guestbook beside them, instead of one stretched link per row
- Long paragraphs no longer leave one lonely word on the last line, and headlines space their words out evenly

### Fixed

- A missing favicon file the browser had been asking for (and not getting) since the last redesign
- The URL bar colour on phones now stays correct whatever the theme, accent or browser does with duplicate hints
- The guestbook message cleaner tidied text in the wrong order, so some joined characters never composed; the order is now right
- Page transitions no longer start while a page is still loading — that could crash the tab outright on some browsers (it did in ours); they now run only once the page has settled
- Buttons in the top dock and the share and QR control no longer spill past their border when hovered or active
- The Web3 and Geo-Quest cards carry the same border and shadow as every other card, and the guestbook message box finally sits at the bottom of its card
- The left column no longer leaves a bare patch on wide screens — the theme cards stretch to meet the column beside them
- The little "note" or "project" label in the search palette was nearly invisible on the highlighted row, and the copy buttons had the same problem under the cursor

## [3.3.0-stable]

The biggest update yet in polish rather than pixels: new places to look, a search that actually searches, and a pile of invisible work that keeps the whole thing standing.

### Added

- A Stats page — total clicks, the last thirty days, secrets found and the most-loved guestbook messages
- Kotree Wrapped — the year on this site, wrapped up in one animated page
- Minesweeper, sitting quietly in the Windows 95 desktop (the desktop itself stays classic, on purpose)
- Tags on notes and projects, with tag pages, related reading, a table of contents, reading time and previous/next links
- Search that looks inside notes and projects, and can flip the theme, sound or accent without leaving the keyboard
- New terminal commands — `stats`, `wrapped`, `theme dark`, `open <slug>` — with tab completion and history from the arrow keys
- A "What's new" nudge that appears once after an update and links straight to the changelog
- Sound: small, quiet confirmations for reactions, copies and permalinks (still mutable, still polite)
- A draft of your guestbook message is kept while you type, so a stray refresh cannot eat it
- Two new secrets to find — the list on /secrets has the hints
- An offline page that shows what is saved and reloads itself when the connection returns
- A privacy page — short, honest, and linked in the footer

### Changed

- The browser bar now follows the theme and accent you picked
- Long pages fade in gently as you scroll — unless you prefer less motion
- Everything reflows properly down to a 320-pixel screen, and the text scales with the window
- High-contrast mode, screen readers and keyboards get the same page as everyone else, through a fresh accessibility pass on every page
- The admin area keeps a log of what was done, can resolve visitor-reported errors, and shows page views per page
- Messages queued offline now tell the app icon when they are still waiting
- Share a link to Kotree from an Android phone and it arrives as a guestbook draft
- The whole site is tested on Safari, Firefox, two phone sizes and two versions of Node before it ships, and the deploy checks itself afterwards

### Fixed

- Focus now returns to the button that opened the terminal when the dialog closes
- Guestbook timestamps and reaction labels meet the contrast bar everywhere, including high-contrast mode
- The install banner no longer covers the header buttons on small phones
- Messages can no longer bring invisible characters along for the ride
- The site no longer asks browsers for anything it cannot honour on plain-HTTP setups

## [3.2.0-stable]

A quieter update with a big footprint: new pages, a smarter admin area, and proper manners when the connection drops.

### Added

- Projects and Notes — proper pages for the things I build and the things I think about, with their own share images
- About and Now — the story behind Kotree and a snapshot of what I am working on right now
- A full Guestbook page showing every secret ever left, with permalinks and reactions
- Secrets — a page listing every easter egg you have found on this device, hints included
- A friendlier offline mode — pages you have visited still open, and anything you tap or write while offline sends itself later, even if you close the tab
- Share cards for every page, so links look good wherever they are posted
- A print-friendly changelog — clean ink-on-paper version, no browser clutter
- Admin additions: a daily clicks chart, search in the moderation list, CSV and JSON export, one-click backup, and a small panel of errors reported by visitors
- A smarter 404 page — search everything on the site, or let chance pick a link for you
- One click per person per link per day, so the numbers mean real visitors

### Changed

- Admin sign-in no longer keeps your password in the page; it is swapped for a secure session that expires by itself
- The footer now links to every corner of the site
- Heavy extras — the 3D scenes, the terminal, QR codes — only load when they are actually used, so the page starts faster
- Visitors who prefer less motion, dark colours or slow connections get a lighter, calmer experience
- Rate-limited actions now tell you how long to wait

### Fixed

- Dark mode contrast and keyboard focus issues, checked from phones to very wide screens
- Assorted layout rough edges on large displays

## [3.1.0-stable]

A bold new look and a pile of small fixes.

### Added

- A colorful redesign — cream paper, ink borders, hard shadows, and a rainbow of link cards
- New fonts, a refreshed logo, and matching browser and app icons
- Keyboard shortcut help — press `?` to see them all
- A "Load more" button in Secret Confessions, so older messages are one click away

### Changed

- The page is no longer permanently dark — it is light, colorful, and much easier to read
- The terminal matches the new look; the Windows 95 desktop stays classic, on purpose
- Text that was hard to read is fixed — nothing blends into the background anymore
- The boss fight now gives you a moment before it starts firing back
- Page changes fade in smoothly
- The image shown when you share the page got a fresh coat of paint

### Removed

- The old frosted-glass and glow effects

## [3.0.0-stable]

The biggest update yet: new interactive features, a faster and safer page, and better accessibility.

### Added

- AI terminal — chat with a clone of Deo right on the page (press the green button or type `help`)
- Voice commands — say a link name to open it; falls back to typing if your microphone is blocked
- Secret Confessions — leave an encrypted message in the guestbook
- Crypto tip jar — connect a wallet and send a tip
- Geo quest — verify your location to unlock a hidden reward
- Hidden easter eggs: a retro Windows 95 desktop, DOOM, a boss fight, an infinite mirror, and more
- Search button in the top bar (Ctrl+K on desktop) — now reachable on phones too
- RSS feed so you can follow updates in your reader
- Automated regression tests that run on every change, keeping the page stable
- Offline support — the page keeps working and your clicks sync when you're back online
- Add-to-home-screen prompt for phones and computers
- Toast notifications and subtle sound and haptic feedback on buttons
- Fresh 404 and error pages

### Changed

- Much faster first visit: about 3.3 seconds before, under 1 second now
- Heavy extras (games, wallet, QR code) now load only when you actually use them
- The page is permanently dark — light mode is gone
- Softer frosted-glass cards with gentler corners everywhere
- Tools moved to the top bar for easier access
- Click counts and stats update instantly after you click a link
- QR code now opens in a neat popup instead of flipping the card
- Smaller stylesheet — a few unused effects were removed

### Removed

- Light mode
- The 3D tilt effect on cards
- Several heavy background effects

### Fixed

- The page no longer breaks after updates (CSS sometimes failed to load before)
- Some cards lost their glassy depth — now they all match
- Guestbook entries that looked saved but never were — including when the server rejects them
- Guestbook no longer stores visitor IP addresses
- RSS dates now show when each version actually came out (they all said "today" before)
- Install instructions on iPhone show as a toast instead of a browser pop-up
- The project license (MIT) is back — it was accidentally dropped during a past cleanup
- The boss fight game no longer traps you — press Escape or hit the exit button
- Search can be closed on phones with an X button (phone keyboards have no Escape key)
- The search button no longer appears on the changelog page

### Accessibility

- Closing a window returns focus where it belongs; Tab stays inside popups
- Every button is big enough to tap comfortably
- Screen readers get proper labels and live terminal output
- Animations respect the system "reduce motion" setting

### Security

- Guestbook and click counter hardened against fake requests and floods
- The AI chat has its own tighter limit (10 a minute), a global budget, and a daily spend cap, so floods can't drain the AI quota
- The AI chat blocks harmful content and has an emergency kill switch
- The AI chat is also guarded at the CDN edge, so floods are stopped before they reach the server
- The AI chat recognizes and refuses prompt-injection attempts
- Rate limits can no longer be bypassed with spoofed IPs
- Stricter security headers on every page
- Links opened from games and easter eggs are fully sandboxed
- All dependencies audited — no known vulnerabilities

## [2.0.0-stable]

A big refresh. The whole page now matches the kochan.dev brand.

### Added

- Installable as an app on your phone or computer
- New icon for the browser tab and home screen
- Better protection for the click counter
- Stronger browser security headers
- More useful info for search engines and social media previews
- Ability to verify the site with Google and Bing

### Changed

- New colors inspired by kochan.dev (previously a rainbow gradient)
- New font
- Cleaner background: a solid color with a subtle grid
- Social media buttons restyled to look cleaner
- Loading screen now matches the rest of the page
- Error and 404 pages now match the main page too
- Fewer background effects, making the page lighter and faster

### Removed

- Star and meteor animations
- Several unused background patterns
- Old decorative shapes behind the cards
- Unused starter files

### Security

- The click counter now blocks fake requests from other websites and floods

## [1.0.2-stable]

Small polish release.

### Changed

- Slightly softer blur effect
- Updated dependencies

## [1.0.1-stable]

The release that made Kotree feel complete.

### Added

- Loading screen
- Personal motto
- Click counter that tracks how often each link is clicked
- Custom 404 and error pages
- Search engine setup
- Icons

### Changed

- Updated dependencies
- Improved the overall look of the page
- Reworked the social media buttons and links
- Updated the app icon colors

### Removed

- Blurred backgrounds
- An unused module

## [1.0.0-stable]

The first Kotree: a simple page, the jump to the latest React, and the maintenance pass that followed.

### Added

- Footer with copyright and links
- Social media buttons
- Profile avatar from GitHub
- Animations
- Project documentation and license
- Styling with Tailwind CSS
- Development setup with Docker and Netlify deployment
- New social media links

### Changed

- Button design
- Footer year updates automatically
- Upgraded to the latest version of React
- Cleaned up the project
- Updated project settings

### Removed

- An unused animation library

### Fixed

- Broken LinkedIn link
- Various small issues
