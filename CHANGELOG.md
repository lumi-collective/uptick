# Changelog

## 0.6.0

- The `fetchOnOpen` setting is gone. A session start still refreshes marketplace and Homebrew metadata once a
  day, and `r` (Check now) refreshes it at once. If you had the setting on, opening the pane no longer does.
- Skill updates run the skills CLI 1.13.1; it was 1.7.4. They run with `--audit`: the skills CLI asks skills.sh for the
  skill's security audits, and a critical finding stops the update.
- A skill whose lock entry holds a content hash, not a git tree hash, now shows under Info as `not compared`. The new
  skills CLI keeps such a hash, so the update would come back after every run.

## 0.5.0

- `o` shows the output of every update in the run, also the ones that worked. Before, it showed only a failed
  update's output.
- Opening the pane checks again only if the session's own last check is more than 5 minutes old. While a check
  runs, the pane offers no Update and no Skip. `r` (Check now) still checks at once, and with `fetchOnOpen` on every
  open checks as before. A reload, such as after a change in `/config`, starts the count afresh.
- A version you skipped now reads `skipped by you, keeping installed`, in the report too. Before, it read
  `upstream known broken`, as if the version itself were at fault. In the checker's JSON such an item carries the
  new field `heldKind`, the kind it had.
- Unskip takes a Skip back. It sits under a version you skipped, in Known issues, and has no hotkey. It removes
  the entry Skip wrote from your known-broken list and checks again, so the item can update again. It leaves
  entries you wrote alone.
- With the vulnerability scan on, the line above the prompt and the status line count the updates that replace a
  vulnerable version (`2 vulnerable`). The line shows the count from 40 columns. If you hid the line, a new finding
  for an update brings it back.
- Two rows whose names read the same once cut to the column now show their ids instead. The id is cut in the
  middle, so its end shows, such as `.x64` or `.x86`. The list, the confirm step and the result do this.
- An Info note too long for its row wraps on a line of its own, no longer cut off. The pane opens tall enough
  for these lines, so its buttons stay in view.

## 0.4.1

- After an update, **Back** returns to the list. Before, the way back was **Check now**, which checks everything
  again.
- The desktop app and the VS Code extension now show the line above the prompt and the pane. There, `/uptick`
  opens the pane, and a new session checks on its own when no check has fetched for a day. Before, both showed
  the text report of `claude -p` and nothing above the prompt. Uptick now draws wherever a surface is attached,
  not only in a session started at a terminal.
- On Windows, a `winget` kind, off by default: add `winget` to `kinds`. The check runs
  `winget upgrade --disable-interactivity` and reads its table by its layout, one header word per column; a
  header it cannot split (Korean, for one) is a problem row. A confirmed update runs
  `winget upgrade --id <id> --exact --accept-package-agreements --disable-interactivity`, without `cmd.exe`. A
  package whose publisher asks winget to update it only by name, or one whose id winget cut short, is shown as
  `not compared`, never offered. On other systems
  `winget` in `kinds` is one skipped line.
- The Claude Code row follows your release channel: with `autoUpdatesChannel` set to `stable` it compares with
  the npm registry's stable version, not latest. A Homebrew install no longer gets a row that says "updates
  itself": with `brew` in `kinds`, its update shows in the Homebrew group, from `brew outdated`.
- The daily check, `uptick-check`, reads the `knownBroken` you set in `/config`, where Skip writes, unless
  `UPTICK_KNOWN_BROKEN` is set. A version you skipped no longer comes back with the daily cache. The checker's
  new flag `--known-broken-from-config` does it. A Windows task that runs the checker needs the flag too:
  create it again with `--known-broken-from-config` added to its command.
- A fetch that fails is a problem row, no longer silent: a marketplace that `claude plugin marketplace update`
  did not refresh, and a failed `brew update`, since their rows then compare with an old copy. Skills not
  installed from GitHub get one `not compared` line instead of none.
- Use Claude Code from the stable channel or newer. CI tests the plugin on the latest and on the stable Claude
  Code.
- The schedulers for launchd, systemd and Task Scheduler are gone from `extras/`: a new session checks on its own
  when no check has fetched for a day. A schedule set up from an older release keeps working.

## 0.4.0

- The confirm step for one item has **Skip**, with no hotkey: it adds that version to your known-broken list, so
  the item waits under Known issues until a newer version comes. It holds back that version only, so a later
  patch release shows again. A later Skip of the same item replaces its own entry; a list it cannot read and an
  entry you wrote for the item are left alone. The known-broken list learns `"exact": true` for this.
- On macOS, `uptick-check` sends no notification. It used `osascript`, which macOS shows as Script Editor's,
  and a click on it opened an empty Script Editor window. Linux keeps `notify-send`.
- `vulns.json` says how often it scans: `"interval": {"ok": 86400, "retry": 3600}`, in seconds, so a tool that
  reads the file, such as Signoff, can tell a fresh result from a stale one.
- The SwiftBar menu bar plugin is gone from `extras/`. Since 0.3.1 a new session checks on its own, and the line
  above the prompt shows the count. A link to `uptick.5m.py` in a SwiftBar plugin folder now points at nothing;
  remove it.

## 0.3.1

- A new session checks in the background, fetching metadata first, when no check has fetched it for a day. The
  line above the prompt then shows updates without `/uptick`, which the desktop app cannot run. Nothing goes into
  the conversation.
- The interactive `/uptick` reply is one line; the list is in the pane. `claude -p "/uptick"` still prints the
  whole report.
- With no list yet, a check that failed shows in the line above the prompt, with what to do.
- On Windows, the hint for a missing Python names `winget install -e --id Python.Python.3.13`.
- No `claude` on the PATH is a skipped line, not silence. A missing gh names the command that installs it; a gh
  that gets no answer says signed out or offline. On Windows, no `Homebrew not found` line.
- A plugin that runs from its folder (a directory marketplace) is compared at the folder's version, not at the
  version it was installed at, so it no longer shows a false update.
- A refused environment read at session start no longer drops the rest of the start.

## 0.3.0

- The checked list names Signoff, which shows the scanned repositories, instead of "the inbox".
- On Windows, the confirm step and the text report show the command as it runs: `cmd.exe /d /c` before
  `npx` and `claude`.
- The `/uptick` reply says when a fresh check is running; the list above it is the last check's.
- A listed repository that could not be scanned is a problem row that says why, also when updates are listed.
- On Windows, the hint for a missing osv-scanner is `winget install --exact --id Google.OSVScanner`.
- The checker's tests skip the symlink cases on a Windows account that may not make symlinks.

## 0.2.0

- A vulnerability scan, off by default; on when `vulns` is in `kinds`. Once a day per target (an hour after a failed scan), `brew vulns`
  and `osv-scanner` (api.osv.dev) scan Homebrew, global npm, Appium and the plugins' lockfiles. An update row
  whose installed version is vulnerable shows a count and a level (`"vulns"` in the JSON); a finding without
  an update is only counted. The details stay in `~/.cache/uptick/vulns.json`, which also holds the scans of
  the repositories listed in `~/.config/uptick/scan-repos.json`, for other tools. `--vulns-now` rescans.
- A new kind, `uv`: tools installed with `uv tool install`, read from `uv tool list --outdated` (uv 0.10.10+,
  asks PyPI) and updated with `uv tool upgrade <name>`. Off by default; on when `uv` is in `kinds`. A tool
  installed from git, a folder, or an exact pin shows under Info as `not compared`. One with a range, or
  pinned through `-c`/`--overrides` (which uv's list does not show), is offered.
- A plugin with several installs (user scope and a project's) is compared at the one the pane's update
  reaches, not at the first one listed, so its row no longer stays after the update or goes missing.
- An unknown entry in `kinds` (such as `skill;`) now shows a problem row instead of being dropped silently.
- The Claude Code row no longer says "updates itself" when its auto-update is off (`DISABLE_UPDATES`,
  `DISABLE_AUTOUPDATER` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`, in the environment or in
  `~/.claude/settings.json`): it says so, and with `DISABLE_AUTOUPDATER` alone it says to run `claude update`.
- A `scan-repos.json` saved with a byte order mark (as Windows PowerShell 5.1 writes UTF-8) is read.
- A shorter README with a new demo; the details moved to `docs/reference.md`.
- Tested with Claude Code 2.1.319.

## 0.1.0

First release.

- `/uptick` pane: updates for Claude Code, plugins, skills-CLI skills and Homebrew, grouped, with a
  confirm step that shows the exact command; Update all; Stop after the current item; output of a failed
  update. **Reload plugins** types `/reload-plugins` into the prompt for you to run.
- A line above the prompt when updates are waiting, also while Claude works, or a status line entry, or
  nothing (`hint`). A running session re-reads the cache every 15 minutes, so a result from the daily check reaches it without a
  restart.
- `claude -p "/uptick"`: a read-only text report.
- Settings: `kinds`, `brewfile`, `knownBroken`, `checkCommand`, `hint`, `fetchOnOpen`.
- A known-broken list that holds back an upstream version, optionally per kind.
- The checker, `plugin/checker/check_updates.py`: Python 3.9+, standard library only; JSON and text output,
  a cache file, a time limit that keeps a slow fetch from costing the result.
- The daily check, `plugin/bin/uptick-check`. The plugin's `bin/` folder keeps it to Claude Code on your own
  computer.
- `plugin/` is the whole plugin; tests, media and companions stay outside it.
- Companions in `extras/`: schedulers for launchd, systemd and Task Scheduler, a SwiftBar menu bar plugin
  and a Raycast command.
