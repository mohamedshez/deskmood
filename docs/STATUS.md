# Status

_Last updated 2026-12-30._

## Downloads

Website 0.2.3 offered Mac 0.1.2 and Windows and Ubuntu 0.1.1 separately. Website 0.2.4 now offers the complete 0.1.2 release marked Latest on GitHub. All three installers come from [the same trial](https://github.com/mohamedshez/deskmood/actions/runs/52733565589) at 07de346. The Mac build has an ad hoc signature and no Apple notarization. macOS may block it.

## Mac download help

Awaiting review. The browser checks the selected disk image locally against the release digest supplied at build time. An absent digest leaves the manual instructions available. Both builds, type checks, lint, audits and 703 tests passed. A headless browser accepted the published 0.1.2 image and rejected an altered file at narrow and desktop widths without uploading either. Actual Gatekeeper prompts still need a clean Mac test before deployment.

## Per-monitor drawing on main

Unreleased. macOS and Windows report pixel sizes alongside display IDs. Matching resolutions share one drawing. GNOME uses a clipped span across the virtual desktop and falls back to one image for mirrored or oversized layouts. Photos are left alone. Local builds, type checks, lint, both audits, layouts and 699 tests passed. Browser checks rendered seven sizes and compared both tiles against standalone images for eight looks. Physical multi-monitor application remains untested.

## Works

- Unreleased Mac builds save scaling, clipping and calibrated fill colour with each display’s original still image. Restore keeps these settings across restarts, backup copies and returning displays. Older records without settings retain the fill-screen fallback. Both builds, type checks, lint, 686 tests, both audits and light and dark layout checks passed locally. A read-only AppKit check built restore settings for two displays. Actual changes on a physical Mac remain untested. To verify, use the same picture with different fits and colours on two screens, apply a look, restart and restore with one screen disconnected. Reconnect and compare both displays.

- App 0.1.1 uses Windows monitor device paths to restore each connected monitor’s original still image. Disconnected monitors wait for reconnection. Windows shares the fit setting, so partial changes leave it alone. Both builds, type checking, lint, 678 tests, both audits and headless layout checks passed locally. Ten new tests use simulated Windows responses. On physical hardware, set two different images, apply a look, disconnect one screen, restore, reconnect and check both images. Repeat after changing one image manually. Slideshows and Spotlight still require manual selection.

- App 0.1.1 keeps a newer system wallpaper through automatic rules, display changes, restarts and Restore. Applying a wallpaper explicitly resumes control and records the newer restore point. Both builds, type checking, lint, 668 tests, both audits and the Hive website checks passed. The 12 new tests use simulated desktops. Test on real systems by changing the picture in system settings, triggering a rule, reconnecting a monitor and restoring. Then apply a look explicitly and check that Restore returns to the manual picture.

- If Downloads cannot store the internet security mark, the updater offers another folder. It checks the copy again and requires the mark before saving. Both builds, type checking, lint, 656 tests and both audits passed. Checked keyboard use at 480 and 1120 px in both themes with simulated updates. The picker still needs a real drive that lacks the mark.
- Website 0.2.1 went live with app 0.1.0 at commit 532662b. The live pages, Midnight favicon, download links and installer checksums were verified.

- The website keeps the Midnight logo in the header and shows release numbers only in the footer. Both builds, type checking, lint and 650 tests passed. Headless Chrome checked the Hive site at 320–1100 pixels in light and dark modes with keyboard focus. A production build matched all four published 0.1.0 asset URLs.

- The development dependency audit dropped from eight findings to zero after updating the packaging tools’ copies of minimatch, semver and tar. Keep the overrides until Electron Builder and node-gyp accept patched versions directly. A clean Node 24 install, both audits, both builds, type checking, lint, 647 tests, archive and file matching checks and the Hive website checks passed locally. Verify all three installers on GitHub before merging.

- Deskmood keeps a custom wallpaper and the active rule available for retry when the system refuses a restore. An explicit return to the painted look works with automatic wallpaper changes off. Unreadable PNG and JPEG files are rejected before applying. Both builds, type checking, lint and 647 tests passed, including five new controller cases using an in-memory desktop. Headless website checks covered the gallery, custom images and all 12 export sizes. A real user desktop still needs an apply and restore check.

- Website 0.2.1 uses the latest published installers, currently app 0.1.0. The Midnight logo and footer changes ship independently of desktop signing.

- Undo now dismisses only the deletion it completed. The second Undo button disappeared on main and in one of five repeat runs when the first wallpaper application finished late. The regression test exercises two deletions with the same message. Both builds, type checking, lint, 638 unit tests, 10 Electron tests and 16 packaged Mac checks passed. The previously failing test also passed ten consecutive runs.

- Only mohamedshez can approve the main-only website-production environment. The website workflow requires an owner tag and checks the approved versions before upload. The environment credential still needs setting up and the old repository secret needs retiring. See docs/HANDOVER.md. Both builds, type checking, lint, 637 unit tests and 10 dry-run Electron tests passed. Workflow lint and simulated GitHub checks passed. No live deployment was attempted.

- The app-release environment allows only main and names mohamedshez as its sole reviewer. The owner creates the tag and approves publication. See docs/HANDOVER.md. Both builds, lint, type checking, 629 unit tests including 12 release workflow checks and 10 dry-run Electron tests passed. Tag checks and publishing used a simulated GitHub CLI. A real release and website deployment remain pending separate approval.

Checked on an Apple silicon Mac:

- The Midnight ribbon icon now appears in the desktop app, native icon sets, website, repository banner and screenshots. Both builds, type checking, lint and 650 tests passed. The packaged Mac icon and sidebar artwork matched their source files. Checked the exported pages in light and dark with sample data, plus the Hive website at 320 to 1440 px. Physical launcher appearance on Windows and Ubuntu still needs a visual check.

- The handover baseline passed both builds, type checking, lint, 552 unit tests and 10 end-to-end tests.
- The previous public versions were app 0.1.0 and website 0.2.0. Check GitHub Releases and /version.json for current public versions. Each has its own version (item 14 in `docs/DECISIONS.md`).
- A saved copy of damaged settings can be acknowledged with Dismiss. Save failures stay visible. Both builds, type checking, lint, 553 unit tests and 10 dry-run end-to-end tests passed. Checked with Enter in light and dark at 1120 and 480 px. Screen readers remain untested.
- The Mac (Apple silicon) installer builds. The packaged app passes its own 15 checks without changing the desktop.
- Terminal launches replace the launcher on runtimes with execve. A process ID test passed on macOS, along with both builds, type checking, lint, 553 unit tests and 10 dry-run end-to-end tests. GitHub run 52286261475 found exactly one X11 process after a packaged Ubuntu terminal launch. The installer check still expected the old idle parent. It now requires exactly one X11 process for both entry points. Both builds, lint, type checking, 639 unit tests and 10 dry-run Electron tests passed. A real Ubuntu desktop still needs checking.
- The Windows, Ubuntu and Apple silicon installers of commit ff983ff were installed, opened and removed on GitHub's machines. The hardware details and the card design came later: the Windows and Ubuntu installers with them (commit d6db07b) passed the same test, and the release run repeats it on every system before it publishes.
- Restoring the original survives restart until the rule stops choosing that look. All checks passed with a simulated desktop, including 553 unit tests and 10 end-to-end tests. Real wallpaper restoration remains untested.
- Every page of the card design was looked at in light and dark, at 1120 and 480 px, with sample data. Tab reaches every control with a visible outline.
- Undo reapplies a deleted active look unless a newer choice takes priority. Both builds, type checking, lint, 552 unit tests and 10 dry-run end-to-end tests passed. Real desktop changes still need testing.
- Website 0.2.0 was verified at https://deskmood.shez.app, published by the Website workflow from commit bb84c9b, which it tagged `web-v0.2.0`. `/version.json` shows both versions and the commit. All pages were loaded there in Chrome, in light and dark, at 390 and 1440 px: no errors and nothing scrolls sideways.
- All 60 wallpapers meet 3840 × 2160 or larger. Both surfaces saved all 12 PNG sizes in Chrome and Electron checks with simulated dialogs. Both builds, type checking, lint, 620 unit tests and 10 dry-run Electron tests passed on the gallery branch. See docs/PHOTOS.md for sources and framing. Windows and Ubuntu packages still need checking.
- Custom pictures stay local. The web Studio previews and saves screen-sized PNGs. Electron warns before using a poor fit. Both builds, type checking, lint, 554 unit and 10 dry-run end-to-end tests passed. Checked Chrome at 390 and 1440 px, Electron at 480 and 1120 px with simulated dialogs. Native dialogs and real wallpaper changes remain untested.
- Website 0.2.0 has a calm design with one large drawing of the desktop, a studio to try looks, patterns, widgets and rules, a count of Download presses, and a thumbs-up button. Looked at in Chrome on a local copy, in light and dark, at 390 and 1440 px. Links into the folded sections scroll to them, by mouse and keyboard. Looks can be pressed 200 ms apart while the stage repaints. Nothing scrolls sideways at 320 px.
- The count works on the live site with the real Vercel Blob store. One Download press and one thumbs-up, both tests, were stored and stayed after a reload, so the totals started at 1 and 1. The site keeps the totals for up to a minute, so a new press can take a minute or two to show for other people.
- Text links underline on hover and retain keyboard focus rings. Chrome and Electron checks passed in both themes and at narrow widths. Both builds, type checking, lint, 552 unit tests and 10 dry-run end-to-end tests passed. Real phones remain untested.
- README: pictures in light and dark (`docs/images`), made from the app's windows with example data. Take them again when a page changes visibly.

## Not tested

- Processor and graphics details on people's own Windows and Ubuntu computers with Intel, AMD or NVIDIA hardware. GitHub's machines are virtual and have no real graphics card.
- Clicking the Close button of a tall window on a Mac after the top bar grew. The cause is fixed in the styles, but only the style was checked.
- A real Wayland session on Ubuntu, and the newer PowerShell and login code on a person's Windows computer.
- Really changing and restoring a wallpaper or light and dark mode on a person's computer, and the macOS prompt to control System Events.
- Starting at login, plugging screens in and out, sleep and wake, display scaling, audible sound, file dialogs, tray, dragging widgets.
- Many people pressing Download at the same moment on the live site.
- Screen readers, Safari, Firefox, real phones, and the website with Windows' high contrast colours.
- The Gatekeeper and SmartScreen steps in the README, and a real update download.

## App reports from the handover

These four reports were open on 27 December. See Works above for the fixes included in this checkout. Real hardware checks are still pending.

- After the old desktop is put back while a rule is active, restarting applies the rule's look again.
- A warning about damaged settings stays until the app restarts.
- Undoing the deletion of the look in use does not apply it again.
- A terminal start on Ubuntu keeps a second, idle process, because the app starts itself again on X11.

## Known problems

- Run 52288595398 passed the three installer jobs and both interface jobs after retrying a Mac runner capacity failure. The installer hashes matched, but the DMG was unsigned. Nothing was published. Public Mac builds now require Developer ID signing, notarization and Gatekeeper checks. The protected mac-signing environment has no credentials yet. Local verification covered both builds, type checking, lint, 642 unit tests, 10 dry-run Electron tests, the download page in light and dark, a missing certificate and simulated signing failures. A real notarized install is still unverified.

- The website allows inline scripts, because pages made ahead of time carry scripts that Next.js writes into them.
- Anyone can send presses to `/api/tally` with a script. A rate limit in Vercel's firewall would slow that down. It is a setting in the owner's account and is not set by these files.
- In a wide window under 640 px, such as a phone on its side, the studio's drawing scrolls away with the page. There is no room for it beside the options.

## Next

1. Check the updater on a drive that cannot store download security information. Track Apple enrollment for the next signed Mac release.
2. Ask the owner about a rate limit for `/api/tally` in Vercel's firewall.
3. Try the app on real Windows computers with Intel and AMD hardware.

`docs/HANDOVER.md` puts all open work in order and explains how to publish. The owner wants iPhone and Android versions later. The plan and the other ideas and open risks are in `docs/LATER.md`.
