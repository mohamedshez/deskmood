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
