# Wesley Donut Forget

A Windows and Mac to-do app with categories, repeating tasks, a pomodoro timer, Wesley on the desktop, and two small desktop cards: today.txt, and a timer that appears when a pomodoro starts. English and Thai.

- `npm start` runs it, `npm test` checks the rules, `npm run dist` builds the installer into `dist/`.
- `main.js`: windows, tray, saving, reminders. `app/core.js`: all task, timer and mood rules. `app/pages/`: the page designs. `app/common.js`: all wording in both languages.
- The list is saved in `%APPDATA%\Wesley Donut Forget\wesley.json`, with a backup copy beside it.
- Wesley's artwork belongs to GMMTV. This is an unofficial fan-made app.

## Sending out an update

The app looks for new versions on the GitHub Releases page named in `package.json` under `build.publish`.

1. Raise `version` in `package.json` (it must be higher than the last release), then `npm run dist`.
2. Make a new public release on that page, tagged `v` + the version, with three files from `dist/`: the `.exe`, its `.exe.blockmap`, and `latest.yml`.
3. Installed copies look ten seconds after opening and every four hours, download quietly, and show **Restart to update**.

## The Mac app

GitHub builds it, because Mac apps can only be made on a Mac (`.github/workflows/mac.yml`).

1. Every push to `main` builds it, tries it on an Apple chip Mac and an Intel Mac, and puts it on the `mac-trial` pre-release.
2. To give it to everyone, open Actions > Mac app > Run workflow, and type the tag of a published release. It adds the `.dmg` and `latest-mac.yml`, and the download page then shows its Mac button by itself.
3. There is no paid Apple certificate, so Macs warn at first, and the app opens the download page for a new version instead of updating itself. Do step 2 for every release.
