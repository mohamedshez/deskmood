# Project

**Deskmood** is a free, open source control panel for how a computer looks and behaves. Like the paint on a race car or a plane, one design is carried across the whole desktop.

The goal is one look on all your devices: computers first, then Android phones and iPhones. Version 0.1 is for computers only. The plan for phones is in `docs/LATER.md`.

## Who it is for

People on macOS, Windows or Ubuntu who want one matching look, a few useful desktop widgets, and effects that get out of the way during games, calls or on battery. Later, the same people on their phones.

## What version 0.1 does

| Area | What it does |
| --- | --- |
| Home | Current look, live system figures, what works on this computer, pause everything |
| Looks | Eight built-in looks, an editor for your own, one click to apply |
| Wallpaper | Draws a wallpaper from the look at the screen's real size, or uses your own picture |
| Widgets | Clock, system, timer, note and a slim HUD strip that sit on the desktop and can ignore clicks |
| Sounds | Short cues made in the app for events you choose, each with its own volume |
| Monitor | Processor and graphics details with live figures, memory, disk, network and battery |
| Rules | When something is true (time, app running, battery, busy processor, away), change look, hide widgets, mute, or pause |
| Backup | Save and restore settings as a file you can read, and put the original desktop back |
| Privacy | Every kind of data each feature reads, and where it stays |
| Updates | Checks GitHub only when asked, verifies the download's checksum, never runs it for you |

## Principles

1. **Nothing changes until asked.** Every effect starts off.
2. **Everything can be undone.** The original wallpaper and appearance are recorded before the first change.
3. **Nothing leaves the computer.** No account, analytics or background network calls. The one exception is the update check, which runs only when pressed. The website, not the app, keeps two totals: presses of Download and thumbs-up.
4. **Say what does not work.** If a system does not support something, the app says so instead of failing quietly.

## Supported systems

- macOS 13 or later, Apple silicon
- Windows 10 and 11, 64-bit
- Ubuntu, latest LTS release, 64-bit (`.deb`)

## Out of scope for 0.1

RGB lighting, sign-in screen changes, cursor replacement, Discord integration, now-playing controls, frame rate counters, phone apps (planned for later), accounts, cloud sync.
