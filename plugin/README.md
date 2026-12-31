# Uptick

Uptick lists the updates for Claude Code, its plugins and your tools, and runs one only after you confirm the
command.

Type /uptick to open a pane that lists newer versions of Claude Code itself, your plugins, the skills you
installed with the skills CLI, your Homebrew packages and, if you turn them on, the tools you installed with
uv tool install and, on Windows, your winget packages. Pick one item or all of them, read the command it will run, and confirm. A line above the
prompt tells you when updates are waiting.

With the opt-in vulnerability scan turned on, updates that replace a vulnerable version are marked.

## Where it works

Claude Code on your own computer only. Use Claude Code from the stable channel or newer.
It needs Python 3.9 or newer on that
computer (on macOS: xcode-select --install; on Windows: winget install -e --id Python.Python.3.13, or
python.org with its py launcher). In a terminal on macOS it is used daily. On Windows, with Uptick 0.2.0, the pane,
the confirm step, one skill update from the pane, Update all, the claude -p report and the vulnerability scan
worked in a terminal; with 0.4.1, a winget update worked too. Homebrew is not available there. On Linux its tests pass in CI; it has not been tried in a session.
In the local session of the desktop app and in the VS Code extension, the line above the prompt, /uptick and the
pane worked. A winget update from the pane worked in the desktop app on Windows; updates are not tried in the
desktop app on macOS or in VS Code. It does not work on claude.ai on the web or on mobile, or in Cowork.

## What it runs, and when

- When the pane opens and the session's own last check is more than 5 minutes old, when you press Check now, again after each run of confirmed updates and after a Skip or an Unskip,
  for a claude -p "/uptick" report, and at a session start when the last check is more than a day old or no check
  has fetched for a day: the bundled checker, with python3 (on Windows, the py launcher). The
  checker asks claude, npm, gh, brew, when uv is in the kinds setting uv (uv tool list --outdated) and, when
  winget is in the kinds setting on Windows, winget (winget upgrade --disable-interactivity) for installed and
  latest versions. When vulns is in the kinds setting, once a day per target (an hour after a
  failed scan), it also runs brew vulns, npm ls -g and osv-scanner on the global npm tree and the lockfiles
  it found, with an empty osv-scanner config of its own, so that a scanned folder's config cannot hide a
  finding. It installs nothing; with Check now, or at a session start when no check has fetched for a day, it
  first refreshes marketplace and Homebrew metadata.
- Only after you press Update in the confirm step: one fixed command per item, built from a template and
  the item's name, which must match a strict pattern. A plugin updates through claude, a skill through
  npx running the skills CLI (pinned to version 1.13.1, with --audit), a Homebrew package through brew, a uv tool
  through uv tool upgrade, a winget package through winget upgrade --id with its id, --exact,
  --accept-package-agreements and --disable-interactivity, so that no prompt waits for an answer no one
  sees. It accepts no source agreement for you: a source whose agreement you have not accepted fails the
  update with winget's message. A package whose publisher asks winget to update it only by name is shown, never offered. Each runs from your home folder, as an argument list without a shell; on
  Windows, npx and claude start through cmd.exe, and the confirm step shows cmd.exe /d /c before them;
  winget starts as it is.
- Reload plugins never runs anything: it only types /reload-plugins into your prompt, and you press Enter.
- Skip, in the confirm step for one item, runs nothing either: it writes that version into your known-broken
  list (the knownBroken setting, else uptick/known-broken.json in your config folder). It adds that item's
  entry, or replaces one it wrote before, and keeps the others. It leaves alone a list it cannot read and an
  entry you wrote for the item. Then it checks again.
- Unskip, under a version you skipped, runs nothing either: it removes the entry Skip wrote for that item from
  the same list and keeps the others. If the list has no such entry, or it cannot read the list, it writes
  nothing. Then it checks again.
- Your own extra check command, if you set one in the settings.

The plugin also adds uptick-check, the same check as a command line for a daily scheduler. It refreshes
marketplace and Homebrew metadata first, unless you pass --no-fetch. When it finds updates or problems, or
the check fails, it sends a notification with notify-send on Linux (none on macOS); --no-notify turns
that off. If its settings file, uptick/check.env in your config folder, exists, it runs that file as
shell code to set its options (UPTICK_BREWFILE, UPTICK_KNOWN_BROKEN, UPTICK_CHECK_COMMAND, UPTICK_KINDS,
UPTICK_PATH), and it puts UPTICK_PATH, or by default your ~/.local/bin and the usual Homebrew folders,
before PATH. Without UPTICK_KNOWN_BROKEN it reads the known-broken list set in the knownBroken setting,
where Skip writes.

## What it reads and writes

Its own cache file (the last result, in your cache folder), the metadata of your installed plugins and
skills, the list of your uv tools with the version specifier or source each was installed with (through
uv), the list of your winget packages with an upgrade (through winget), a Brewfile if you set one, and a known-broken list if you set one or the default file exists in
your config folder. When vulns is in the kinds setting, it also reads its scan file (vulns.json in your
cache folder), the list of your installed plugins and the lockfiles under each plugin install, the Appium
lockfile in ~/.appium, and the list of repositories to scan (scan-repos.json in your config folder, none
by default) with the lockfiles of each repository it lists. It reads the environment variables HOME,
USERPROFILE, OS, XDG_CACHE_HOME and XDG_CONFIG_HOME to find those files, and PATH to find the programs it
runs. To tell whether Claude Code updates itself, it reads DISABLE_UPDATES, DISABLE_AUTOUPDATER and
CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC from the environment and from the env block of your Claude Code
settings.json, and from that file its release channel (autoUpdatesChannel). The daily check also reads
there the knownBroken setting. Nothing else in that file. It
reads where the claude on your PATH links to: a Homebrew install is left to the Homebrew list.

It writes its cache file and, when vulns is in the kinds setting, its scan file. For a scan it writes an
empty osv-scanner config and a list of the global npm packages into a temporary folder, removed afterwards. In
Claude Code's store for the plugin it keeps when a check last fetched, when a session start last tried one, and
what Hide hid. Only when you press Skip or Unskip does it write your known-broken list.

What it passes on: the item names to the update commands (a uv tool's name to uv tool upgrade, a winget
package's id to winget upgrade); your
marketplace names to claude plugin marketplace update; the GitHub repositories, folders and refs named in
your plugin and skill metadata to gh api, which asks GitHub for them; and the Brewfile path, the
known-broken path and your extra check command to the checker.

## What it sends

Uptick itself sends nothing anywhere and has no telemetry. The programs it starts fetch what they need:
the npm registry for the newest Claude Code version on your release channel; the GitHub API through gh for skill folders and plugin
manifests; your marketplaces and Homebrew when you check now, when the daily check runs, or at a session start
when no check has fetched for a day (tried again at a later start if the network was down); whatever your own extra check command fetches; and whatever an update you confirm
downloads. Skill updates run with DISABLE_TELEMETRY=1 and DO_NOT_TRACK=1, which turn off the skills CLI's own
telemetry. With --audit it still asks skills.sh for the security audits of the skill, unless its repository is
private. This sends the repository's and the skill's name. A critical finding stops the update. Any other
finding is only a warning in the output. If skills.sh does not answer, or GitHub does not confirm that the
repository is public, the update runs without this check.

uv tools are off by default. Add uv to the kinds setting (in /config, UPTICK_KINDS for the daily check, or
--kinds) to turn them on; uv tool list --outdated then sends the name of every uv tool to PyPI (or the
package index you set for uv) on every check, also of one installed from git, a URL or a folder, which is
shown as not compared.

winget packages are off by default, and only ever checked on Windows. Add winget to the kinds setting to
turn them on; winget upgrade then asks your winget sources on every check. By default these are the winget
community repository and the Microsoft Store (cdn.winget.microsoft.com and storeedgefd.dsx.mp.microsoft.com,
as Microsoft's docs list them; not measured). Uptick has not checked what winget sends them: it may include
the ids of your installed packages for the Store source. winget also sends its own telemetry to Microsoft
unless you turn it off in winget's settings. Uptick accepts no source agreement for you.

The vulnerability scan is off by default. Add vulns to the kinds setting to turn it on; once a day per
target (an hour after a failed scan), brew vulns and osv-scanner then send the names and versions of your
Homebrew formulae, global npm packages, Appium and plugin dependencies, and of the packages in the lockfiles
of the repositories you listed, to api.osv.dev, and brew vulns downloads Homebrew's public advisory list from
formulae.brew.sh and raw.githubusercontent.com. The advisory IDs and package names stay in the local scan
file; an update row shows only a count and a level.

## What its hooks do

On session start it registers /uptick and reads the cache, starts a check in the background when the last
one is more than a day old or no check has fetched for a day, then reads the cache again every 15 minutes. The
desktop app and VS Code attach just after the start, and then it does the same. A session with nothing to draw on,
such as claude -p, skips all of this but the /uptick command. It adds
nothing to the conversation. It answers /uptick with one line, saying when a fresh check is running; claude -p
gets the full report. It passes every other command on untouched. It notes when its own pane is closed,
and it draws its pane and its line above the prompt, which stays while Claude works.

## Install

At the prompt of a Claude Code session in a terminal:

```
/plugin install uptick --marketplace lumi-collective/uptick
```

Full documentation, settings and source: https://github.com/lumi-collective/uptick
