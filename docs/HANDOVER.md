# Handover

_Written 2026-12-27 for the next person or coding agent. Update or delete it once it is out of date; `docs/STATUS.md` is the note that must always be current._

Deskmood changes how a computer looks: wallpaper, light or dark mode, widgets, a monitor and rules. It is an Electron app for Mac (Apple silicon), Windows and Ubuntu, with a website where people try the looks and download it.

## Where things stand

| | Version | Where |
| --- | --- | --- |
| All systems, target | 0.1.2 | https://github.com/mohamedshez/deskmood/releases/tag/v0.1.2 |
| Website, target | 0.2.4 | https://deskmood.shez.app/version.json |

Complete the existing Mac release with the owner-approved **Complete the existing 0.1.2 release** workflow on main. It only accepts the installers from trial 52733565589. Once all three are present and Latest, run Website. Keep the original app tag and DMG.

`main` holds all finished work. The only other branch is `probe-intel`, which the owner wants kept.

## Start here

1. Read `AGENTS.md`, then `docs/PROJECT.md`, `docs/STATUS.md` and `docs/DECISIONS.md`. Read `docs/BRAND.md` before visual work.
2. Use Node.js 24. Run `npm ci`, then the checks listed in `README.md` under "Checks", so you know they pass before you change anything.
3. Make a branch from `main`, and open a pull request. GitHub runs the checks on it in about 4 minutes.

**Set `DESKMOOD_DRY_RUN=1` whenever a script or a test starts the app.** Without it the app can change the wallpaper of the computer you are working on. `DESKMOOD_ALLOW_DESKTOP_CHANGES=1` is only for GitHub's throwaway machines.

## Where the code is

| Folder | Holds |
| --- | --- |
| `packages/core/src` | Looks, wallpaper drawing, rules, saved data shapes, name and download links. Shared by the app and the website |
| `apps/desktop/electron` | The app's main process. `controller.ts` ties it together |
| `apps/desktop/electron/look` | Applying a look, and remembering and restoring the original desktop |
| `apps/desktop/electron/os` | What differs between macOS, Windows and Linux |
| `apps/desktop/electron/monitor` | Processor, graphics, memory and alerts |
| `apps/desktop/electron/windows` | The control window and the widgets |
| `apps/desktop/ui` | The app's interface (Next.js, exported as files) |
| `apps/desktop/e2e` | End-to-end tests of the real app |
| `apps/web` | The website. `app/api/tally` is its only server code |
| `tools`, `.github/workflows` | Checks, installers, release and website upload |

## Work to do, in this order

### 1. Fix the known problems

The list is in `docs/STATUS.md` under "Known problems". These four are in the app and need nobody's permission. For each, first write a test that shows the problem.

- After the old desktop is put back while a rule is active, restarting applies the rule's look again.
- Undoing the deletion of the look in use does not apply it again.
- A warning about damaged settings stays until the app restarts.
- A terminal start on Ubuntu keeps a second, idle process.

### 2. Test on real computers

Nobody has yet used the app for real on a person's own Windows or Ubuntu computer, or changed and restored a real wallpaper with it. "Not tested" in `docs/STATUS.md` is the full list. An agent cannot do most of it, so ask the owner to try it, and give them short steps. What they find comes before new features.

### 3. Build the next features

From `docs/LATER.md`, most useful first. The last column is where to start looking, not a full list of files; `electron/` there means `apps/desktop/electron/`.

| Feature | Start in |
| --- | --- |
| Draw the wallpaper at each screen's own size | `electron/look/renderer.ts`, `electron/look/drawings.ts` |
| Show or hide all widgets from the tray | `electron/tray.ts`, `electron/windows/widgets.ts` |
| "Put it back and quit", and the same offer when uninstalling | `electron/tray.ts`, `electron/controller.ts` |
| Save and open a single look as a file | `electron/backup.ts`, `packages/core/src/schema.ts` |
| A rule for full-screen apps | `packages/core/src/rules.ts`, `electron/os` |

### 4. Later

- **Phones.** The owner wants Android and iPhone, and in the end every kind of device. Nothing is built. The plan, limits and costs are in `docs/LATER.md`. The first step, an Android version in an emulator, needs no account or fee.
- **Macs with Intel.** Left out on purpose. See `docs/LATER.md`.

## Publishing

Ask the owner before each of these. Both are started by hand on GitHub, from `main`.

**The app.** The version is in `apps/desktop/package.json`, the root `package.json` and `package-lock.json`.

For 0.1.1 select **Windows and Ubuntu only** in the trial and the fresh publishing run. This excludes every Mac job and accepts only the two selected installers. Keep GitHub’s Latest badge on 0.1.0 because the old updater expects all three files. Users must download 0.1.1 manually. Website 0.2.2 verifies both releases and links each installer to its own checksums. The next signed release needs a new version and the full matrix.

For Mac 0.1.2 only, run the full installer workflow on main with both inputs off. After every job passes, use its run ID in **Mac 0.1.2 without Apple notarization**. Compare the disk image against the reviewed SHA-256, tag the exact main commit with `v0.1.2`, then approve `app-release`. Keep Windows and Ubuntu on 0.1.1. Deploy website 0.2.3 separately after the Mac release. See decision 22.

The normal signed Mac release requires the main-only `mac-signing` environment with the owner as sole reviewer. Store a base64-encoded Developer ID Application certificate and private key exported as a password-protected PKCS#12 in `MAC_CERTIFICATE`, its password in `MAC_CERTIFICATE_PASSWORD`, plus `APPLE_ID`, `APPLE_TEAM_ID` and `APPLE_APP_SPECIFIC_PASSWORD` as environment secrets. Never put credentials in the repository or chat. Approve signing only for the reviewed main commit. A local or preview build uses an ad hoc signature and cannot be distributed as a verified release.

1. Run the workflow "Installers and release" with "publish" off. It builds, installs, opens and removes the app on each selected system.
2. Only `mohamedshez` can start a publishing run. Start a fresh run on `main` with "publish" on. Wait for all tests, installer checks and checksums.
3. Review the commit, files and checksums. The run summary shows a command to create the lightweight version tag on the tested commit. Run that command locally as the owner if the tag is absent. Never move an existing tag.
4. In Actions, choose **Review deployments**, select **app-release**, then **Approve and deploy**. This publishes the GitHub release. If `main` advanced, start a fresh run with a free version. If the tag already matches, a fresh run can reuse it.
5. The website needs its own approval. Follow the steps below when the owner wants it updated.

**The website.** The version is in `apps/web/package.json` and `package-lock.json`.

1. Set up the environment secret `WEBSITE_VERCEL_TOKEN` in `website-production` and retire the old repository secret `VERCEL_TOKEN`. Keep `VERCEL_ORG_ID` as a repository variable. Never put the deployment credential in a repository variable or in chat.
2. Raise the website version and update the lock file in a PR if the current version already belongs to another commit.
3. Only `mohamedshez` starts a fresh **Website** run on `main`. Review the checks, website version, published app version and commit. If the tag is absent, run the lightweight tag command from the summary as the owner. Never move a tag.
4. To update deskmood.shez.app, choose **Review deployments**, select **website-production** and choose **Approve and deploy**. The workflow checks the tag, main and app version before using Vercel and again before uploading. It builds on GitHub and checks the live version after upload.
5. If the build fails, the tag still reserves the version. Start a fresh run for the same commit, or raise the version for a different commit. A tag alone does not confirm deployment.

Vercel must not build the site itself: the owner pays for build time. Keep `git.deploymentEnabled` off, collect changes, and publish once. The Vercel token is a GitHub secret. Never ask for it, print it or store it anywhere else.

## Waiting for the owner

- Add a rate limit for `/api/tally` in Vercel's firewall? Without it, a script can push the counts up.
- Turn on private vulnerability reporting in the GitHub settings? `SECURITY.md` sends people there.
- Future Mac releases require Developer ID signing and notarization. Windows still has no signing certificate.

## The owner's own rules

- Plain words, calm design, light and dark. Apple's product pages are the inspiration, never copied.
- The thumbs-up stays alone. No thumbs-down.
- The name, the repository and the web address are the owner's choice. Do not change them.
- No credit line for an AI tool in commits, pull requests or files.
- Keep logs and scratch files in `.logs/` inside this folder. Git ignores it.
- Stage files by name, never force-push, and remove a branch once its pull request is merged. `probe-intel` stays.
