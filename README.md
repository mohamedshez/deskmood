# Deskmood

One look for your whole desktop.

Deskmood is a free, open source control panel for how a computer looks and behaves, on macOS, Windows and Ubuntu. A Deskmood is the paint scheme on a race car or a plane: one design carried across every surface. This does the same for a desktop: a matching wallpaper, a few small widgets, short sounds, and rules that switch things when you play, work or run on battery.

- Nothing changes until you ask. Every effect starts off.
- Your original wallpaper and appearance are recorded before the first change, so you can put them back.
- No account and no tracking. The app only uses the network when you press the update check.

Website: <https://deskmood.shez.app>

## Download

| Your computer | Needs | Download |
| --- | --- | --- |
| Mac with Apple silicon | macOS 13 or later | [Deskmood-mac-apple-silicon.dmg](https://github.com/mohamedshez/Deskmood/releases/latest/download/Deskmood-mac-apple-silicon.dmg) |
| Mac with Intel | macOS 13 or later | [Deskmood-mac-intel.dmg](https://github.com/mohamedshez/Deskmood/releases/latest/download/Deskmood-mac-intel.dmg) |
| Windows | Windows 10 or 11, 64-bit | [Deskmood-windows-setup.exe](https://github.com/mohamedshez/Deskmood/releases/latest/download/Deskmood-windows-setup.exe) |
| Ubuntu | Latest LTS, 64-bit | [Deskmood-ubuntu-amd64.deb](https://github.com/mohamedshez/Deskmood/releases/latest/download/Deskmood-ubuntu-amd64.deb) |

Not sure which Mac you have? Open the Apple menu and choose **About This Mac**. "Chip: Apple" means Apple silicon.

## First open

The installers are not signed with a paid developer certificate, so macOS and Windows warn you the first time. The warning means they do not know who made the app. It does not mean they found something wrong with it. If you would rather not go past it, you can [build the app yourself](#build-from-source).

**macOS.** Open the `.dmg` and drag Deskmood to Applications. The first time you open it, macOS says it could not verify the app.

1. Choose **Done**, not **Move to Bin**.
2. Open **System Settings**, then **Privacy & Security**, and scroll down to the message about Deskmood.
3. Choose **Open Anyway** and confirm.

On macOS 13 and 14 you can instead hold Control, click the app, and choose **Open**.

**Windows.** Run the installer. If you see "Windows protected your PC", choose **More info**, then **Run anyway**. It installs for your account only and needs no administrator rights. If Smart App Control is on in Windows 11, it blocks unsigned apps with no way past. Turning it off lowers the protection of the whole computer, so we do not suggest doing that for Deskmood.

**Ubuntu.** In the folder with the download, run:

```sh
sudo apt install ./Deskmood-ubuntu-amd64.deb
```

Ubuntu may say the package comes from a third party. The package adds an AppArmor profile so that the app can keep its sandbox on.

### Check your download

Each release has a file called [SHA256SUMS.txt](https://github.com/mohamedshez/Deskmood/releases/latest/download/SHA256SUMS.txt). Work out the checksum of your download and compare it with the line for that file:

```sh
shasum -a 256 Deskmood-mac-apple-silicon.dmg     # macOS
sha256sum Deskmood-ubuntu-amd64.deb              # Ubuntu
```

```powershell
Get-FileHash Deskmood-windows-setup.exe          # Windows
```

The same letters and numbers mean the file arrived unchanged.

## What works where

| | macOS | Windows | Ubuntu |
| --- | --- | --- | --- |
| Wallpaper | Every screen, on the desktop space you can see | The same picture on every screen | Every screen, on the GNOME desktop |
| Light and dark mode | Yes, after you allow it once | Yes | Yes, on the GNOME desktop |
| Putting your wallpaper back | Not if it was a moving or built-in macOS wallpaper | Not if it was a slideshow, Spotlight, or a different picture per screen | Yes |
| Widgets | Yes | Yes | Yes, through X11, so some desktops may move them |
| Processor, memory, disks, network | Yes | Yes | Yes |
| How busy the graphics are | Depends on the computer | Depends on the computer | Depends on the computer |
| Temperatures | Depends on the computer | Depends on the computer | Depends on the computer |
| Open at login | Yes | Yes | Yes |

When Deskmood cannot put a wallpaper back, it says so and you choose it again in the system settings. The app's home page lists what works on your own computer, so you do not have to guess.

## Build from source

You need [Node.js](https://nodejs.org) 24 or later.

```sh
git clone https://github.com/mohamedshez/Deskmood.git
cd Deskmood
npm ci
npm run desktop      # the app, reloading as you edit
npm run web          # the website
```

To make an installer for the computer you are on:

```sh
npm run package --workspace @Deskmood/desktop
```

It lands in `apps/desktop/release`. [CONTRIBUTING.md](CONTRIBUTING.md) lists the checks to run before you send a change.

## Where things are

| Folder | Holds |
| --- | --- |
| `packages/core` | Looks, wallpaper drawing, rules, settings, and the contract between the parts of the app |
| `apps/desktop/electron` | The part of the app that talks to the operating system |
| `apps/desktop/ui` | The windows you see |
| `apps/web` | The website |
| `tools` | Scripts for the icons, the installer tests and releases |
| `docs` | What the project is for, its status, and why things are the way they are |

## Licence

[MIT](LICENSE)
