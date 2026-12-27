# Contributing

Thank you for helping.

- **Found a bug?** Open an issue. Say which system you use, what you did, what you expected and what happened. The app can save a report that leaves out names, notes and file paths; read it before you attach it.
- **Have an idea?** Open an issue before writing code. [docs/PROJECT.md](docs/PROJECT.md) lists what is out of scope for now.
- **Found a security problem?** Follow [SECURITY.md](SECURITY.md) instead.

## Changing the code

[AGENTS.md](AGENTS.md) holds the working rules, for people and coding tools alike. The [README](README.md#build-from-source) says how to run the project.

Before you open a pull request, run these from the top folder and look at the results:

```sh
npm run build:web
npm run build:desktop
npm run typecheck
npm run lint
npm test
npm run e2e --workspace @deskmood/desktop
```

The end-to-end tests open the real app but never change your desktop. If you work on the app by hand and want the same protection, start it with `DESKMOOD_DRY_RUN=1`: it then writes what it would have done to a file called `dry-run.log` in its data folder.

Say in the pull request which systems you tried it on, and which you could not.

By contributing you agree that your work is released under the [MIT licence](LICENSE).
