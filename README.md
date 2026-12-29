<div align="center">

<a href="https://deskmood.shez.app"><img src="docs/images/banner.png" width="100%" alt="Deskmood: one look for your whole desktop. Free and open source, for macOS, Windows and Ubuntu."></a>

<img src="docs/images/desktop-preview.png" width="100%" alt="Deskmood’s Home and Looks screens in dark and light mode against the orange Marshal wallpaper.">

<h1 align="center"><img src="apps/web/public/midnight.png" width="40" height="40" align="top" alt=""> Deskmood</h1>

**One look for your whole desktop.**

A free, open source control panel for how a computer looks and behaves, on macOS, Windows and Ubuntu.

<img alt="TypeScript 5.9" src="docs/images/badges/typescript.svg">
<img alt="Next.js 16" src="docs/images/badges/nextjs.svg">
<img alt="React 19" src="docs/images/badges/react.svg">
<img alt="Tailwind CSS 4" src="docs/images/badges/tailwindcss.svg">
<img alt="Electron 45" src="docs/images/badges/electron.svg">
<br>
<img alt="macOS 13+" src="docs/images/badges/macos.svg">
<img alt="Windows 10 and 11" src="docs/images/badges/windows.svg">
<img alt="Ubuntu latest LTS" src="docs/images/badges/ubuntu.svg">
<a href="LICENSE"><img alt="Licence MIT" src="docs/images/badges/licence.svg"></a>

[Website](https://deskmood.shez.app) · [Download](#download) · [Features](#features) · [Architecture](#architecture) · [Build from source](#build-from-source) · [Roadmap](#roadmap)

</div>

---

Pick a look and the whole desktop follows it: a matching wallpaper, a few small widgets, short sounds, and rules that switch things when you play, work or run on battery.

- **Nothing changes until you ask.** Every effect starts off.
- **Your wallpaper choice takes priority in the upcoming 0.1.1 release.** If you change the picture in system settings, rules, screen changes and Restore leave it alone. To resume, apply a wallpaper or look in Deskmood with wallpaper changes enabled. Restore will then bring back the picture you chose.
- **You can go back.** Your original wallpaper and appearance are recorded before the first change, so you can put them back.
- **It stays on your computer.** No account and no tracking. The app only uses the network when you press the update check.

## Screenshots

The pictures follow the light or dark mode you use on GitHub, as the app follows your system. They show example data.

<table>
<tr>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.webp">
<img src="docs/images/home-light.webp" alt="The Home page of Deskmood">
</picture>
<br><b>Home</b><br>The look you use, live figures, and what works on this computer.
</td>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/looks-dark.webp">
<img src="docs/images/looks-light.webp" alt="The Looks page with the built-in looks">
</picture>
<br><b>Looks</b><br>Eight built-in looks, and any you make yourself.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/editor-dark.webp">
<img src="docs/images/editor-light.webp" alt="The look editor with a live preview">
</picture>
<br><b>Look editor</b><br>Choose colours and a pattern, and see the result as you go.
</td>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/widgets-dark.webp">
<img src="docs/images/widgets-light.webp" alt="The Widgets page">
</picture>
<br><b>Widgets</b><br>Clock, system, timer, note and a slim strip.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/monitor-dark.webp">
<img src="docs/images/monitor-light.webp" alt="The Monitor page with processor details and a load chart">
</picture>
<br><b>Monitor</b><br>Processor and graphics details with the last two minutes.
</td>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/rules-dark.webp">
<img src="docs/images/rules-light.webp" alt="The Rules page with two rules">
</picture>
<br><b>Rules</b><br>Change things while something is true, and put them back afterwards.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/sounds-dark.webp">
<img src="docs/images/sounds-light.webp" alt="The Sounds page">
</picture>
<br><b>Sounds</b><br>Short cues for the moments you choose.
</td>
<td width="50%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/settings-dark.webp">
<img src="docs/images/settings-light.webp" alt="The Settings page">
</picture>
<br><b>Settings</b><br>Backup, a report for asking for help, and what each feature reads.
</td>
</tr>
</table>

## Features

| Area | What it does |
| --- | --- |
| **Looks** | Eight built-in looks, and an editor for your own with six patterns: sash, hoops, chevron, pinstripe, split and roundel |
| **Wallpaper** | Drawn from the look on your computer, or your own picture |
| **Widgets** | Clock, system figures, timer, note and a slim strip. Set the size and opacity, keep them above other windows, or let clicks pass through |
| **Monitor** | Names and details of the processor and graphics, with load, memory, disk, network and battery. A figure the computer does not report is shown as not reported |
| **Rules** | When it is a certain time, an app is running, the computer is on battery, the processor is busy or you are away: change the look, hide widgets, mute sounds or pause effects |
| **Sounds** | Six voices for six events, each with its own volume. The app makes the sounds itself, so there are no recordings |
| **Backup** | Save your settings to a file you can read, and restore them later |
| **Updates** | Checks GitHub only when you ask, compares the checksum of the download, and never runs it for you |

## Download

| Your computer | Needs | Download |
| --- | --- | --- |
| Mac with Apple silicon | macOS 13 or later | [Deskmood-mac-apple-silicon.dmg](https://github.com/mohamedshez/deskmood/releases/latest/download/Deskmood-mac-apple-silicon.dmg) |
| Windows | Windows 10 or 11, 64-bit | [Deskmood-windows-setup.exe](https://github.com/mohamedshez/deskmood/releases/latest/download/Deskmood-windows-setup.exe) |
| Ubuntu | Latest LTS, 64-bit | [Deskmood-ubuntu-amd64.deb](https://github.com/mohamedshez/deskmood/releases/latest/download/Deskmood-ubuntu-amd64.deb) |

Not sure which Mac you have? Open the Apple menu and choose **About This Mac**. "Chip: Apple" means Apple silicon. There is no version for Macs with Intel yet.

## First open

**macOS.** Open the `.dmg`, drag Deskmood to Applications and open it there. If macOS cannot verify the app, stop and check for a newer download. Version 0.1.0 lacks Developer ID signing. See [Apple’s guidance](https://support.apple.com/en-us/102445).

**Windows.** Run the installer. If you see "Windows protected your PC", choose **More info**, then **Run anyway**. It installs for your account only and needs no administrator rights. If Smart App Control is on in Windows 11, it blocks unsigned apps with no way past. Turning it off lowers the protection of the whole computer, so we do not suggest doing that for Deskmood.

**Ubuntu.** In the folder with the download, run:

```sh
sudo apt install ./Deskmood-ubuntu-amd64.deb
```

Ubuntu may say the package comes from a third party. The package adds an AppArmor profile so that the app can keep its sandbox on.

### Check your download

Each release has a file called [SHA256SUMS.txt](https://github.com/mohamedshez/deskmood/releases/latest/download/SHA256SUMS.txt). Work out the checksum of your download and compare it with the line for that file:

```sh
shasum -a 256 Deskmood-mac-apple-silicon.dmg     # macOS
sha256sum Deskmood-ubuntu-amd64.deb              # Ubuntu
```

```powershell
Get-FileHash Deskmood-windows-setup.exe          # Windows
```

The same letters and numbers mean the file arrived unchanged.

**Which version is live?** Check the website footer or [version.json](https://deskmood.shez.app/version.json). The app sidebar shows the installed version. A [tag](https://github.com/mohamedshez/deskmood/tags) reserves a version before publication.

## What works where

| | macOS | Windows | Ubuntu |
| --- | --- | --- | --- |
| Wallpaper | Every screen, on the desktop space you can see | The same picture on every screen | Every screen, on the GNOME desktop |
| Light and dark mode | Yes, after you allow it once | Yes | Yes, on the GNOME desktop |
| Putting your wallpaper back | Not if it was a moving or built-in macOS wallpaper | Each monitor’s still picture in 0.1.1. Choose slideshows and Spotlight again in Windows | Yes |
| Widgets | Yes | Yes | Yes, through X11, so some desktops may move them |
| Processor, memory, disks, network | Yes | Yes | Yes |
| Processor and graphics names and details | Yes | Yes, for Intel, AMD and others | Yes |
| How busy the graphics are | Depends on the computer | Depends on the graphics driver | Depends on the graphics driver |
| Temperatures | Depends on the computer | Graphics only, when the driver reports it | Depends on the computer |
| Open at login | Yes | Yes | Yes |

In the upcoming 0.1.1 release, Deskmood remembers each Windows monitor by its device path. You can rearrange displays or unplug one before restoring. Deskmood restores its picture when it reconnects and leaves newer manual choices alone. An older installation can only restore the shared picture it originally saved.

When Deskmood cannot put a wallpaper back, it says so and you choose it again in the system settings. The app's home page lists what works on your own computer, so you do not have to guess.

## Languages and technology

| Language | Where it is used |
| --- | --- |
| TypeScript | The app, its windows, the website and the shared code |
| CSS | Tailwind CSS, with one set of colours for light and one for dark |
| JavaScript | Build and release scripts, and the short macOS scripts that set the wallpaper and appearance |
| PowerShell and C# | Short pieces inside the app that read hardware and set the wallpaper on Windows |
| NSIS | One small addition to the Windows installer |

| Part | Built with |
| --- | --- |
| App window and website | [Next.js 16](https://nextjs.org) and [React 19](https://react.dev), with [Tailwind CSS 4](https://tailwindcss.com). The app window is exported as static files and uses [Lucide](https://lucide.dev) icons |
| Desktop app | [Electron 45](https://www.electronjs.org), bundled with [esbuild](https://esbuild.github.io) |
| Checking data | [Zod 4](https://zod.dev) |
| Hardware figures | [systeminformation](https://systeminformation.io), and Deskmood's own reader on Windows |
| Tests | [Vitest](https://vitest.dev) for units, [Playwright](https://playwright.dev) for the real app |
| Installers | [electron-builder](https://www.electron.build): `.dmg`, `.exe` and `.deb` |
| Delivery | GitHub Actions, GitHub Releases, and [Vercel](https://vercel.com) for the website |

The app has no server and no database, and works without the website. The website is made of finished pages and one small function that keeps two totals: presses of Download and thumbs-up.

## Architecture

```mermaid
flowchart TB
  subgraph pages["Windows you see: Next.js and React"]
    control["Control window<br/>pages, editor, wallpaper drawing"]
    widgets["Widget windows"]
  end

  bridge["Bridge<br/>checks who asks and what they send"]

  subgraph main["Electron main process"]
    controller["Controller<br/>looks, rules, pause"]
    monitor["Monitor<br/>processor, graphics, memory, disks"]
    settings["Settings and backup"]
    updates["Update check<br/>only when pressed"]
    system["System adapter"]
  end

  core["packages/core<br/>looks, rules, data shapes"]
  os["Your system<br/>macOS: osascript<br/>Windows: PowerShell<br/>Ubuntu: gsettings"]
  disk[("Files on this computer")]
  releases["GitHub Releases"]

  control <--> bridge
  widgets <--> bridge
  bridge <--> controller
  bridge <--> updates
  monitor --> controller
  controller <--> settings
  controller --> system
  settings <--> disk
  system --> os
  updates --> releases
  core -.-> pages
  core -.-> main
```

- **The pages cannot touch the computer.** They run in Electron's sandbox, without Node.js, and can only make the calls that the bridge offers.
- **The bridge checks every call.** It accepts calls only from windows the app opened itself, and Zod checks each value before it is used.
- **One adapter for each system.** Everything specific to macOS, Windows or Ubuntu sits behind the same small interface, so the rest of the app does not need to know which one it is on.
- **One drawing for everything.** The same code draws the previews, the wallpaper and the pictures on the website, so they match.
- **Settings are a file you can read.** They are checked when they load. A damaged file is kept aside rather than overwritten.

### From a change to a download

```mermaid
flowchart TB
  pr["Pull request"] --> checks["Checks<br/>build, types, lint, tests"]
  checks --> main["main"]
  main --> test["Release run<br/>build, install, open and remove<br/>on macOS, Windows and Ubuntu"]
  test --> release["GitHub Releases<br/>installers and checksums"]
  main --> site["Website run<br/>build and upload"]
  site --> vercel["deskmood.shez.app<br/>on Vercel"]
```

The owner starts and approves app releases and website deployments separately. A release is published only if every installer passes on its own system.

<details>
<summary><b>Where things are</b></summary>

| Folder | Holds |
| --- | --- |
| `packages/core` | Looks, wallpaper drawing, rules, settings, and the contract between the parts of the app |
| `apps/desktop/electron` | The part of the app that talks to the operating system |
| `apps/desktop/ui` | The windows you see |
| `apps/web` | The website |
| `tools` | Scripts for the icons, the installer tests and releases |
| `docs` | What the project is for, its status, and why things are the way they are |

</details>

## Build from source

You need [Node.js](https://nodejs.org) 24 or later.

```sh
git clone https://github.com/mohamedshez/deskmood.git
cd deskmood
npm ci
npm run desktop      # the app, reloading as you edit
npm run web          # the website
```

To make an installer for the computer you are on:

```sh
npm run package --workspace @deskmood/desktop
```

It lands in `apps/desktop/release`. [CONTRIBUTING.md](CONTRIBUTING.md) lists the checks to run before you send a change.

## Checks

```sh
npm run build:web
npm run build:desktop
npm run typecheck
npm run lint
npm test
npm run e2e --workspace @deskmood/desktop
```

The end-to-end tests open the real app but never change your desktop. For the same protection while you work on it, start the app with `DESKMOOD_DRY_RUN=1`.

## Known limits

- Windows may warn about the unsigned installer. See [First open](#first-open).
- On Windows, the processor temperature is not available.
- The hardware reader has been tested on virtual machines, not yet on a wide range of real Intel, AMD and NVIDIA computers.

[docs/STATUS.md](docs/STATUS.md) has the full list of what works, what has not been tested and the known problems.

## Roadmap

- A version for Macs with Intel.
- Show or hide all widgets from the tray.
- Save and open a single look as a file.
- A rule for full-screen apps.
- Phones: Android first, then iPhone. Work on this has not started, and a phone version will do less, because phones let apps change less.

These are plans, not promises. [docs/LATER.md](docs/LATER.md) has the details.

## Contributing

Bug reports and ideas are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). For a security problem, follow [SECURITY.md](SECURITY.md) instead.

## Licence

[MIT](LICENSE)
