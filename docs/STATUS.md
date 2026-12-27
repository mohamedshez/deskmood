# Status

_Last updated 2026-12-27._

## Works

Checked on an Apple silicon Mac:

- Both builds, type check, lint, 498 unit tests and 10 end-to-end tests pass.
- The Mac (Apple silicon) installer builds. The packaged app passes its own 15 checks without changing the desktop.
- The Windows, Ubuntu and Apple silicon installers of commit ff983ff were installed, opened and removed on GitHub's machines. The hardware details and the card design came later: the Windows and Ubuntu installers with them (commit d6db07b) passed the same test, and the release run repeats it on every system before it publishes.
- Every page of the card design was looked at in light and dark, at 1120 and 480 px, with sample data. Tab reaches every control with a visible outline.
- Website: live at https://deskmood.shez.app. Every page answers there; how it looks was checked on a local copy, in light and dark and at 375 px.
- README: pictures in light and dark (`docs/images`), made from the app's windows with example data. Take them again when a page changes visibly.

## Not tested

- Processor and graphics details on people's own Windows and Ubuntu computers with Intel, AMD or NVIDIA hardware. GitHub's machines are virtual and have no real graphics card.
- Clicking the Close button of a tall window on a Mac after the top bar grew. The cause is fixed in the styles, but only the style was checked.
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

1. Release 0.1.0 (`release.yml`) from `main`. The website's download links work once it is out.
2. Try the app on real Windows computers with Intel and AMD hardware.

Ideas and open risks are in `docs/LATER.md`.
