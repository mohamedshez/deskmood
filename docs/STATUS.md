# Status

_Last updated 2026-12-27._

## Works

Checked on an Apple silicon Mac:

- Both builds, type check, lint, 245 unit tests and 8 end-to-end tests pass.
- The Mac (Apple silicon) installer builds. The packaged app passes its own 15 checks without changing the desktop.
- Website: home and download pages load without errors, in light and dark and at 375 px.

## Blocked on the owner

- **The name.** "Livery" is only a working name and the owner has rejected it. Nothing is released or deployed until a new one is chosen and applied everywhere: repository, subdomain, app id, data folder, `app://` address, `LIVERY_*` variables, installer names, icons and pictures.
- **The website project.** The hosting account refuses to create projects through its connector (403), so the owner has to create it. `site.yml` also needs the `VERCEL_TOKEN` secret and the `VERCEL_ORG_ID` variable.

## Not tested

- Installers on Windows, Ubuntu and Intel Macs. The release workflow tests them with publishing off.
- Really changing and restoring a wallpaper or light and dark mode on a person's computer, and the macOS prompt to control System Events.
- Starting at login, plugging screens in and out, sleep and wake, display scaling, audible sound, file dialogs, tray, dragging widgets.
- Screen readers, Safari, Firefox and phones.
- The Gatekeeper and SmartScreen steps in the README, and a real update download.

## Known problems

- After the old desktop is put back while a rule is active, restarting applies the rule's look again.
- A warning about damaged settings stays until the app restarts.
- The website allows inline scripts, because a static Next.js export needs them.

## Next

1. Apply the chosen name.
2. Fix whatever the installer runs and the review find.
3. Release 0.1.0 and put the website live.

Ideas and open risks are in `docs/LATER.md`.
