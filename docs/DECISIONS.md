# Decisions

Newest last. Add an entry when someone could reasonably ask "why like this?".

## 1. Electron with a Next.js interface (2026-12-27)

The interface is a Next.js static export shown by Electron, so the app and website share React, TypeScript, Tailwind and the wallpaper code. Tauri would make smaller downloads, but it renders with a different browser engine on each system and adds Rust. Revisit if download size becomes a complaint.

## 2. No backend (2026-12-27)

Settings are one local file. The website is static. GitHub Releases hosts the installers and answers the update check. There is nothing to run, pay for or leak.

## 3. Installers are not code-signed yet (2026-12-27)

Signing needs a paid Apple Developer account and a Windows certificate. Until then macOS and Windows warn on first open. The website and README say so and give the steps, and each release includes SHA-256 checksums.

## 4. The wallpaper is drawn by the control window (2026-12-27)

`packages/core` draws on a standard canvas, so the website preview and the real wallpaper come from the same code. The main process asks the control window for a PNG, including when a rule changes the look. The window is therefore hidden, not destroyed, when closed.

## 5. Ubuntu runs through XWayland (2026-12-27)

Wayland does not let an app place its own windows or keep them on top, which widgets need. The menu and login entries start the app with `--ozone-platform=x11`, because Chromium picks the display system before our code runs. Any other start restarts the app once with that switch.

## 6. Builds run on GitHub, not on Vercel (2026-12-27)

`vercel.json` turns off automatic Git deployments. A release is a deliberate action, and pushes do not spend build minutes.

## 7. Widgets wait for the first rule check (2026-12-27)

At start-up, widgets are not opened until the rules have been checked once. Otherwise a widget that a rule hides would flash on screen first.

## 8. The app is only published after it was installed and opened (2026-12-27)

The release workflow installs, opens and removes each installer on its own kind of machine. If one fails, nothing is published.

## 9. The name is Deskmood (2026-12-27)

The owner chose it. It is used for the repository, the subdomain, the app id, the data folder and the installers. An earlier working name was never released.

## 10. Interface tests and installer tests use separate machines (2026-12-27)

The end-to-end tests can leave a machine in a state that changes what the installer test sees. Each kind of test gets a fresh machine, and a release needs both to pass.

## 11. No version for Macs with Intel in 0.1.0 (2026-12-27)

The owner left it out. On GitHub's Intel Macs the installer test could not pass: macOS stopped reporting and changing the wallpaper for every program, plain system scripts included, and why is not proven. The website and README say there is no Intel version yet.

## 12. Windows hardware is read through one hidden PowerShell process (2026-12-27)

Processor and graphics names, and live figures, come from Windows itself, so any Intel or AMD model works without a list of models to keep up to date. The process runs only while someone is looking at the figures. It asks for no serial numbers. Processor temperature on Windows needs a driver with full access to the computer, so the app says it is not available instead of installing one.

## 13. The app looks like a studio, with cards (2026-12-27)

The owner asked for the feel of an appearance studio: grouped sidebar, search, a large live preview and rounded cards. It replaces the earlier rule of square corners and no cards. The colours, stripes and type stay our own, and every screen has to work in light and in dark.

## 14. The app and the website have separate version numbers (2026-12-27)

They change at different times, so one number would say something untrue about one of them.

- **App:** `version` in `apps/desktop/package.json`, repeated in the root `package.json`. Published as the GitHub release and tag `v0.1.1`.
- **Website:** `version` in `apps/web/package.json`. Marked with the tag `web-v0.2.0`, never with a GitHub release, because the app's update check and its links use the latest release.
- `package-lock.json` repeats both, and a test compares them.

The Website workflow reads the newest published app release and stops if an installer is missing from it, so the site never offers a file that is not there. Run it again after every app release. It also stops when the website's version already belongs to another commit. So if `main` has any new commit since the last website run, first raise `version` in `apps/web/package.json` and in the lock file. After an app release that is always so: raise both versions in the same commit. The owner now reserves the version before deployment (item 20).

## 15. The website is calm and shows one thing at a time (2026-12-27)

The owner asked for a design inspired by Apple's product pages: little text, a lot of space and a large viewer for trying the looks. It replaces the page that took on the colours of the chosen look. Only the approach is borrowed; pictures, words, typeface and icons are ours. The details are in `docs/BRAND.md`.

## 16. The website is no longer a static export (2026-12-27)

The owner wanted to see how often Deskmood is downloaded, and a thumbs-up button. Both need a number that every visitor shares, so the site now has one small function, `/api/tally`. All pages are still made ahead of time. The site is still built on GitHub and uploaded finished, so Vercel spends no build minutes. This changes the website part of item 2. The app still has no backend.

## 17. Only totals are kept, in a private Vercel Blob (2026-12-27)

One small file holds the number of presses of the Download button for each system, and the number of thumbs-up. It holds no addresses, names, times or cookies. Vercel already hosts the site, so this adds no new company and no database to look after. The number counts presses on our website, not finished downloads, and the wording has to say so. A download never waits for the count. There is no thumbs-down, because the owner wants only positive feedback.

## 18. Phone apps are a goal (2026-12-27)

The owner wants Deskmood on Android and iPhone after computers. Nothing is built yet, and version 0.1 stays for computers only. What phones allow, and the plan, are in `docs/LATER.md`.

## 19. The owner tags and approves app releases (2026-12-28)

Only the owner can create tags. After the installers pass, the owner tags the tested commit and approves the GitHub environment `app-release`. That environment permits only the main branch and lists only the owner as reviewer. The owner can approve their own run. Administrator bypass is disabled. Only the final job has write access. It checks the reviewed files, tag and main commit before publishing. No stored personal token or exception for the Actions bot is needed.

## 20. The owner approves website updates separately (2026-12-28)

The Website workflow has read-only repository access. The owner creates the website tag on the checked commit and approves the main-only `website-production` environment. Only the owner can review, including their own run, and administrator bypass is disabled. The deployment credential belongs in that environment. Automatic Git deployments stay disabled. Check `/version.json` to see what is live.

## 21. Public Mac installers must pass Gatekeeper (2026-12-28)

The owner wants normal first launch without overriding Gatekeeper. For a public build the Mac job signs with Developer ID and hardened runtime, notarizes the app and disk image, staples the tickets and checks both with Gatekeeper. Test the installed copy too. Only the main-only mac-signing environment can supply credentials for this workflow. The separate app-release approval remains mandatory. A tag must never be created for an ad hoc build.

## 22. One Mac release before enrollment (2026-12-30)

The owner requested a Mac build while Apple enrollment is pending. Only version 0.1.2 can use the separate Mac workflow. It accepts a successful owner-run trial of the same main commit, including both interface tests and all three installers. The owner reviews the checksum, tags the commit and approves app-release. The workflow publishes just the tested disk image and its checksum. It cannot access signing secrets. Developer ID signing and notarization remain required by the normal release workflow.

The download page and release notes warn that macOS may block this ad hoc build. Keep the GitHub Latest badge on the last complete release for older updaters. The website verifies both platform releases before deployment.

## 23. First launch without a paid signing subscription (2026-12-30)

Keep Developer ID signing, notarization and the protected publishing workflow available for later. Continue Mac development with ad hoc builds. For the existing unnotarized download, the website can compare a disk image locally with GitHub’s SHA-256 digest. The user decides whether to proceed in macOS. Leave Gatekeeper and quarantine intact. A match establishes only that the file is identical to the release asset.

The free SignPath Foundation application is awaiting review. If accepted, require manual owner approval and verify the Windows installer and app signatures. Otherwise retain the unsigned Windows warning. Do not enrol in paid signing services.

For standalone Ubuntu downloads, plan a detached OpenPGP signature for the .deb and publish the owner-controlled verification key fingerprint independently. Keep the private key out of the repository. If an APT repository is introduced later, sign its release metadata too.
