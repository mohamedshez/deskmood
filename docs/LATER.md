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

## Planned: phones

The owner wants Deskmood on iPhone and Android too, and in the end on every kind of device. Nothing has been built yet. The facts below were read in Apple's and Google's documentation on 27 December 2026; check them again before starting.

### What a phone allows

| | Android | iPhone |
| --- | --- | --- |
| Set the wallpaper | Yes, home and lock screen separately | No. Apple offers apps no way to do it. The app can save the picture to Photos, and the person sets it in Settings |
| Put the old wallpaper back | No. Reading it needs access to all files, which we should not ask for. The app can only go back to the phone's default | Not needed, because the app never changes it |
| Home-screen widgets | Yes, but regular updates come at most every 30 minutes | Yes, but the system decides when they update, about 40 to 70 times a day |
| Light and dark | The app can follow the phone, not switch it | The same |
| Battery level | Yes | Yes |
| How busy the processor is | No. Only for apps that manage the whole phone | Not offered. An app can read the number of cores and whether the phone is running hot |
| A different app icon | Yes, from icons built into the app | Yes, from icons built into the app |

The Shortcuts app on iPhone has its own "Set Wallpaper Photo" action, so a person could build a shortcut that uses our picture. People reported it failing now and then on iOS 18. Try it on a real iPhone before promising anything.

### How to build it: Capacitor

Capacitor puts a web interface inside a real phone app, with small native parts where they are needed.

- **Capacitor (chosen).** Keeps `packages/core`, the React code and the canvas drawing, so a look is the same picture everywhere. The interface is already exported as static files, which is what Capacitor loads. Wallpaper and widgets still need a little Kotlin and Swift.
- **React Native with Expo.** Could keep `packages/core`, but every screen and the drawing would be written again.
- **Fully native.** The best fit for each phone, but two more apps to write and keep in step.

The phone app gets its own folder, `apps/mobile`, with its own small screens. The computer app's pages are made for a wide window and should not be squeezed in.

### First phone version

- The eight looks, and the editor for your own.
- A wallpaper drawn at the phone's screen size. Android: set it on the home screen, the lock screen or both. iPhone: save it to Photos, with short steps for setting it.
- Two home-screen widgets in the look's colours: clock and note.
- The app follows light and dark mode.
- Looks can be opened from, and saved to, a Deskmood backup file.
- The same promises: no account, no tracking, nothing changes until asked.

Left out, and why:

| Left out | Reason |
| --- | --- |
| Monitor and the system widget | Phones do not give apps the processor load, and widgets update too rarely for live figures |
| Rules | They need the app to keep running in the background, which phones limit |
| Switching light and dark mode | Apps may not |
| Widgets that float or ignore clicks, and the slim strip | Phone widgets stay in the grid |
| Sounds | Most of the events they mark do not exist on a phone |
| Checking for updates | The stores do it |

### What the owner must decide or pay for

1. **Google Play:** 25 US dollars, once. A new personal account must also run a test with at least 12 people for 14 days in a row before the app can be published.
2. **Apple:** 99 US dollars every year. An individual's legal name is shown as the seller.
3. **Is the iPhone version worth it?** Apple's review rules name wallpaper, sound effect and simple timer apps as kinds it no longer accepts unless they are clearly different or better. It could be refused after the work and the fee. The look editor and matching widgets are the best argument.
4. **The promise "Everything can be undone"** cannot be kept for the wallpaper on Android. Suggested: say so before the first change, and offer the phone's default wallpaper.
5. **Android outside the store:** a file on GitHub is possible, but Google is bringing in checks on who made an app, worldwide in 2027. Suggested: use Google Play.
6. **Phones to test on:** at least one real Android phone and one real iPhone.

### What is needed to build and test

- Android: Android Studio, on any computer. Capacitor 9 supports Android 8 and later.
- iPhone: a Mac with macOS 26.6 or later and Xcode 27. Capacitor 9 supports iOS 16 and later. Trying the app on your own iPhone is free, but it must be installed again every 7 days.

### Steps, in order

1. Finish and publish 0.1 for computers.
2. Make `apps/mobile` with the looks and the drawing, and run it in an Android emulator. No accounts or fees yet.
3. Android: set the wallpaper, then try it on a real phone.
4. Android: the two widgets.
5. Owner decides on Google Play. Then the 14-day test, and publish.
6. iPhone: save to Photos, the two widgets, and try the Shortcuts route on a real iPhone.
7. Owner decides on Apple. Then test with TestFlight, and send it for review.
8. Tablets afterwards, once the phone layout works.

## Risks to check

- A screen or rule change may repaint over a newer wallpaper.
- macOS Spaces, and tidying drawings that are still in use.
- Uninstalling may leave a login entry, or a wallpaper that points into the data folder.
- Widget positions on Ubuntu, and after display scaling changes.
- Memory use and the size of the drawings folder over several days.

## Decided against

Settings pages inside Windows Settings, changing other programs' windows, replacing the dock or taskbar, free-form CSS themes, and trial countdowns.
