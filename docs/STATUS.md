# Status

_Last updated 2026-12-27._

## Works

Checked on an Apple silicon Mac:

- Both builds, type check, lint, 340 unit tests and 10 end-to-end tests pass.
- The Mac (Apple silicon) installer builds. The packaged app passes its own 15 checks without changing the desktop.
- The Windows, Ubuntu and Apple silicon installers of commit 02b4bb5 were installed, opened and removed on GitHub's machines. Later changes still have to go through that.
- Website: home and download pages load without errors, in light and dark and at 375 px.

## Blocked on the owner

- **The name.** "Livery" is only a working name and the owner has rejected it. Nothing is released or deployed until a new one is chosen and applied everywhere: repository, subdomain, app id, data folder, `app://` address, `LIVERY_*` variables, installer names, icons and pictures.
- **The website project.** The hosting account refuses to create projects through its connector (403), so the owner has to create it. `site.yml` also needs the `VERCEL_TOKEN` secret and the `VERCEL_ORG_ID` variable.

## Not tested

- The Intel Mac installer. In its first run one end-to-end test waited 10 seconds for a look to be applied, and no installer was built. The test now waits longer and prints how long it took.
- A real Wayland session on Ubuntu, and the newer PowerShell and login code on a person's Windows computer.
- Really changing and restoring a wallpaper or light and dark mode on a person's computer, and the macOS prompt to control System Events.
- Starting at login, plugging screens in and out, sleep and wake, display scaling, audible sound, file dialogs, tray, dragging widgets.
- Screen readers, Safari, Firefox and phones.
- The Gatekeeper and SmartScreen steps in the README, and a real update download.

## Known problems

- After the old desktop is put back while a rule is active, restarting applies the rule's look again.
- A warning about damaged settings stays until the app restarts.
- Undoing the deletion of the look in use does not apply it again.
- A terminal start on Ubuntu keeps a second, idle process, because the app starts itself again on X11.
- A download fails, with a message, when the Downloads folder is on a drive that cannot mark files as coming from the internet.
- The website allows inline scripts, because a static Next.js export needs them.

## Next

1. Apply the chosen name.
2. Fix whatever the installer runs find.
3. Release 0.1.0 and put the website live.

Ideas and open risks are in `docs/LATER.md`.
