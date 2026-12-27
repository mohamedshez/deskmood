# Later

Ideas from studying similar projects, most useful first. No code, artwork or wording was taken from them.

1. Leave the wallpaper alone if the person has chosen a newer one since.
2. Remember a different original picture for each screen on Windows.
3. Restore the macOS fit option and fill colour, not only the picture.
4. Draw the wallpaper at each screen's own size.
5. Show or hide all widgets from the tray.
6. "Put it back and quit", and the same offer when uninstalling.
7. Save and open a single look as a file.
8. A rule for full-screen apps.

## Planned: a version for Macs with Intel

The owner wants this later; 0.1.0 leaves it out (`docs/DECISIONS.md`, item 11). Keep the branch `probe-intel` on GitHub until then: it holds the test that showed the problem.

1. Find out whether macOS on a real Intel Mac also stops reporting a changed wallpaper, or only GitHub's machines do.
2. Put back the installer, the download link and the installer test. The commit "Leave Macs with Intel out of the first version" shows every place.

## Risks to check

- A screen or rule change may repaint over a newer wallpaper.
- macOS Spaces, and tidying drawings that are still in use.
- Uninstalling may leave a login entry, or a wallpaper that points into the data folder.
- Widget positions on Ubuntu, and after display scaling changes.
- Memory use and the size of the drawings folder over several days.

## Decided against

Settings pages inside Windows Settings, changing other programs' windows, replacing the dock or taskbar, free-form CSS themes, and trial countdowns.
