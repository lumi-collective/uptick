import type { PluginOptions } from 'claude-code'

import type { CheckResult, Problem, ToolItem } from '../types'

/** The kinds the mod may update, each by one fixed argv template. */
export const UPDATABLE = ['plugin', 'skill', 'brew', 'uv', 'winget'] as const

/** The skills CLI, pinned to the release this mod was tested with (checker/check_updates.py SKILLS_CLI). */
export const SKILLS_CLI = 'skills@1.13.1'

const PLUGIN_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}@[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
const SKILL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
const BREW_ID = /^[A-Za-z0-9][A-Za-z0-9@._+-]{0,127}(\/[A-Za-z0-9][A-Za-z0-9@._+-]{0,127}){0,2}$/
// A Python package name, as uv tool list prints it: no version, extra or path.
const UV_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
// A winget package id (Git.Git, Notepad++.Notepad++, a Store id like 9NBLGGH4NNS1): dot-separated parts, none
// empty; no space, path, shell or cmd.exe character, and no … of an id winget cut short. The checker keeps a
// copy (check_updates.py WINGET_ID), which a checker test holds to this one.
const WINGET_ID = /^(?=.{1,128}$)[A-Za-z0-9][A-Za-z0-9_+-]*(\.[A-Za-z0-9_+-]+)*$/

/**
 * The one argv an item may run, or undefined. The id comes from a command's output (a trust
 * boundary), so it must match its kind's pattern: no leading dash, no shell, no path tricks.
 */
export function argvFor(item: Pick<ToolItem, 'id' | 'kind' | 'cask'>): string[] | undefined {
  const { id, kind } = item
  if (kind === 'plugin' && PLUGIN_ID.test(id)) return ['claude', 'plugin', 'update', id]
  // --audit: UPDATE_ENV's telemetry switches would also turn off the audit check, which stops a critical finding.
  if (kind === 'skill' && SKILL_ID.test(id)) return ['npx', '--yes', SKILLS_CLI, 'update', '-g', '--audit', id]
  if (kind === 'brew' && BREW_ID.test(id)) return ['brew', 'upgrade', ...(item.cask === true ? ['--cask'] : []), id]
  if (kind === 'uv' && UV_ID.test(id)) return ['uv', 'tool', 'upgrade', id]
  // --exact: that id only, never a substring match. No prompt waits for an answer no one sees; a source's
  // agreement is not accepted for you, so an unaccepted one fails the update with winget's message.
  if (kind === 'winget' && WINGET_ID.test(id)) return ['winget', 'upgrade', '--id', id, '--exact', '--accept-package-agreements', '--disable-interactivity']
  return undefined
}

/** An item's identity: a skill and a formula, or a formula and a cask, may share a name. */
export const keyOf = (item: Pick<ToolItem, 'id' | 'kind' | 'cask'>): string => `${item.kind}:${item.id}${item.cask === true ? ':cask' : ''}`

/** Set over the host's environment for each kind's update. */
export const UPDATE_ENV: Partial<Record<string, Record<string, string>>> = {
  // The skills CLI reports each update to its telemetry unless told not to.
  skill: { DISABLE_TELEMETRY: '1', DO_NOT_TRACK: '1' },
  // Homebrew then runs `sudo -A`, which fails at once: a cask that wants a password must not wait on a prompt no one sees.
  brew: { SUDO_ASKPASS: '/usr/bin/false' },
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// Terminal escape sequences (CSI, OSC) whole, so no fragment of one reaches the drawing.
const ESCAPES = /\u001b\[[0-9;?]*[ -\/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)?/g

/** Outside text as one safe line: no escape sequences or control characters, bounded. */
export const clean = (v: unknown, max = 300): string =>
  typeof v === 'string' || typeof v === 'number'
    ? String(v).replace(ESCAPES, '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').slice(0, max)
    : ''

/** Outside text kept as lines (a command's output), otherwise as `clean`; the last `max` characters. */
export const cleanLines = (text: string, max: number): string =>
  text.replace(ESCAPES, '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, ' ').slice(-max)

const LEVELS = ['unknown', 'low', 'medium', 'high', 'critical']

/** A row's vulnerability count and level, only in the shape the checker writes. */
function vulnsOf(v: unknown): Pick<ToolItem, 'vulns'> {
  if (!isObject(v)) return {}
  const { count, level } = v
  return typeof count === 'number' && Number.isInteger(count) && count > 0 && typeof level === 'string' && LEVELS.includes(level)
    ? { vulns: { count: Math.min(count, 9999), level } }
    : {}
}

/** `2 vulns (high)`, or '' for a row with none known. */
export const vulnsText = (item: Pick<ToolItem, 'vulns'>): string =>
  item.vulns ? `${item.vulns.count} vuln${item.vulns.count === 1 ? '' : 's'}${item.vulns.level === 'unknown' ? '' : ` (${item.vulns.level})`}` : ''

/** The checker's JSON, or null when the text is not that shape. Unknown fields are dropped. */
export function parseResult(text: string): CheckResult | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(data) || !Array.isArray(data.items)) return null
  const lines = (v: unknown) => (Array.isArray(v) ? v.filter(s => typeof s === 'string').map(s => clean(s)) : [])
  const items: ToolItem[] = []
  for (const i of data.items) {
    if (!isObject(i) || typeof i.id !== 'string' || typeof i.kind !== 'string') continue
    items.push({
      id: i.id.slice(0, 300),
      kind: clean(i.kind, 20),
      name: clean(i.name) || clean(i.id),
      have: clean(i.have, 80),
      latest: clean(i.latest, 80),
      ...(i.note ? { note: clean(i.note) } : {}),
      ...(i.detail ? { detail: clean(i.detail, 600) } : {}),
      ...(i.cask === true ? { cask: true } : {}),
      ...(UPDATABLE.some(k => k === i.heldKind) ? { heldKind: i.heldKind as string } : {}),
      ...vulnsOf(i.vulns),
    })
  }
  const problems: Problem[] = []
  for (const p of Array.isArray(data.problems) ? data.problems : []) {
    if (typeof p === 'string') problems.push({ text: clean(p) })
    else if (isObject(p) && typeof p.text === 'string')
      problems.push({ text: clean(p.text), ...(p.hint ? { hint: clean(p.hint) } : {}), ...(p.offline === true ? { offline: true } : {}) })
  }
  return {
    checkedAt: clean(data.checkedAt, 40),
    ...(data.fetched === true ? { fetched: true as const } : {}),
    checked: lines(data.checked),
    skipped: lines(data.skipped),
    items,
    problems,
  }
}

export function parseKinds(option: PluginOptions[string] | undefined): string[] {
  const listed = typeof option === 'string' ? option.split(',').map(k => k.trim()) : []
  return UPDATABLE.filter(k => listed.includes(k))
}

export type Sorted = { updatable: ToolItem[]; info: ToolItem[]; broken: ToolItem[]; problems: Problem[] }

/** Splits a result into what the pane draws; an item with an id that is not valid becomes a problem row. */
export function sortItems(result: CheckResult | null, kinds: readonly string[]): Sorted {
  const out: Sorted = { updatable: [], info: [], broken: [], problems: [...(result?.problems ?? [])] }
  for (const item of result?.items ?? []) {
    if (item.kind === 'broken') out.broken.push(item)
    else if (item.kind === 'self' || item.kind === 'info') out.info.push(item)
    else if (!kinds.includes(item.kind)) continue
    else if (argvFor(item)) out.updatable.push(item)
    else out.problems.push({ text: `${item.name}: not a valid ${item.kind} id, not offered for update` })
  }
  // Grouped in display order (Plugins, Skills, Homebrew, uv tools, winget); Update all runs in this order too.
  out.updatable.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind))
  return out
}

/** Which updates the band was hidden for: it shows again when this changes, a new vulnerability finding included. */
export const signature = (items: readonly ToolItem[]): string =>
  items.map(i => `${keyOf(i)}@${i.latest}${i.vulns ? '!' : ''}`).sort().join('|')

/** `2 vulnerable`: the updates that replace a vulnerable version; '' for none. */
export const vulnerableText = (items: readonly ToolItem[]): string => {
  const n = items.filter(i => i.vulns).length
  return n ? `${n} vulnerable` : ''
}

export const hasOffline = (problems: readonly Problem[]): boolean => problems.some(p => p.offline === true)

/** What to tell after a kind ran: confirm-one, confirm-all and the result's Next line; skills say one thing. */
export const AFTER = {
  plugin: { one: 'run /reload-plugins to load it in this session', all: 'run /reload-plugins to load the plugin updates', next: 'run /reload-plugins to load the plugin update.' },
  skill: 'updated skills load in the next session',
} as const

export function checkerArgv(root: string, cachePath: string | undefined, isFetch: boolean, options: PluginOptions, isWindows = false): string[] {
  const opt = (key: string) => {
    const v = options[key]
    return typeof v === 'string' ? v.trim() : ''
  }
  // `--flag=value` so a value that starts with a dash is never read as a flag.
  // Windows: the py launcher, as `python3` there may be the Store alias that opens the Store.
  // UTF-8 mode, so the files and the tools' output are not read in the Windows code page.
  return [
    ...(isWindows ? ['py', '-3'] : ['python3']),
    '-I',
    '-X',
    'utf8',
    `${root}/checker/check_updates.py`,
    '--json',
    ...(cachePath ? [`--cache=${cachePath}`] : []),
    ...(isFetch ? ['--fetch'] : []),
    ...(opt('brewfile') ? [`--brewfile=${opt('brewfile')}`] : []),
    ...(opt('knownBroken') ? [`--known-broken=${opt('knownBroken')}`] : []),
    ...(opt('checkCommand') ? [`--extra=${opt('checkCommand')}`] : []),
    ...(typeof options.kinds === 'string' ? [`--kinds=${opt('kinds')}`] : []),
  ]
}

/**
 * The known-broken list the checker reads: the knownBroken setting, else the checker's default. `home` is the one the
 * checker expands `~` to, `cwd` the folder it runs from, where a relative setting lands (on Windows the two can
 * differ: Python reads USERPROFILE, the mod runs it from HOME). `~name` (another user's home) is not resolved.
 */
export function knownBrokenPath(options: PluginOptions, xdgConfig: string | undefined, home: string | undefined, cwd = home): string | undefined {
  const set = typeof options.knownBroken === 'string' ? options.knownBroken.trim() : ''
  if (!set) return xdgConfig ? `${xdgConfig}/uptick/known-broken.json` : home ? `${home}/.config/uptick/known-broken.json` : undefined
  if (/^([\\/]|[A-Za-z]:[\\/])/.test(set)) return set
  if (!set.startsWith('~')) return cwd ? `${cwd}/${set}` : undefined
  return home && /^~[\\/]/.test(set) ? `${home}${set.slice(1)}` : undefined
}

// The checker knows Skip's entries by this note (check_updates.py SKIP_NOTE); a checker test holds the two together.
const SKIP_NOTE = 'skipped in the Uptick pane'

/**
 * The known-broken list's new text, holding back this version, or why it stays as it is. `text` is undefined when
 * the file does not exist yet. A list that is not a JSON object, or an entry for the id that Skip did not write, is
 * never written over; Skip's own entry is replaced, so a later version can be skipped too.
 */
export function withSkip(text: string | undefined, item: Pick<ToolItem, 'id' | 'kind' | 'latest'>, since: string): { text: string } | { refused: string } {
  const parsed = parseList(text)
  if ('refused' in parsed) return parsed
  const { list } = parsed
  // One id can name a skill and a brew package: Skip's own entry for another kind is still someone's hold.
  if (Object.prototype.hasOwnProperty.call(list, item.id) && !isSkipEntry(list, item.id, item.kind)) return { refused: `it already has an entry for ${item.id}` }
  // exact: only this version; the checker would otherwise hold back every version that starts with it (1.7 → 1.7.1).
  const entry = { match: item.latest, kind: item.kind, exact: true, note: SKIP_NOTE, since }
  return { text: `${JSON.stringify({ ...list, [item.id]: entry }, null, 2)}\n` }
}

/**
 * The known-broken list's new text without Skip's entry for this item, or why it stays as it is. Only the entry Skip
 * wrote for the item's kind goes: a hand-written one, or one for another kind, is someone's hold.
 */
export function withoutSkip(text: string | undefined, item: Pick<ToolItem, 'id' | 'heldKind'>): { text: string } | { refused: string } {
  const parsed = parseList(text)
  if ('refused' in parsed) return parsed
  const { list } = parsed
  if (item.heldKind === undefined || !isSkipEntry(list, item.id, item.heldKind)) return { refused: `it has no entry Skip wrote for ${clean(item.id)}` } // a broken row's id passed no pattern
  const rest = Object.fromEntries(Object.entries(list).filter(([id]) => id !== item.id))
  return { text: `${JSON.stringify(rest, null, 2)}\n` }
}

/** The known-broken list as an object (an empty one when there is no file yet), or why it is not one. */
function parseList(text: string | undefined): { list: Record<string, unknown> } | { refused: string } {
  let list: unknown = {}
  if (text !== undefined) {
    try {
      list = JSON.parse(text)
    } catch {
      return { refused: 'it is not valid JSON' }
    }
  }
  return isObject(list) ? { list } : { refused: 'it is not a JSON object' }
}

/** Whether the list's own entry for this id is the one Skip wrote for this kind. */
function isSkipEntry(list: Record<string, unknown>, id: string, kind: string): boolean {
  const had = Object.prototype.hasOwnProperty.call(list, id) ? list[id] : undefined
  return isObject(had) && had.note === SKIP_NOTE && had.kind === kind
}

export type CheckFailure = 'start' | 'timeout' | 'output'

/** What to do about a check that failed, by how it failed and on which system. */
export function checkHint(failure: CheckFailure, isWindows: boolean, root: string): string {
  if (failure === 'timeout') return 'a tool or the network hung: press r to check again, or narrow kinds in /config'
  if (failure === 'start')
    return isWindows
      ? 'install Python 3: winget install -e --id Python.Python.3.13, or python.org with its py launcher'
      : 'install Python 3 (macOS: xcode-select --install or brew install python; Linux: the python3 package)'
  return `run it in a terminal to see the whole error: ${isWindows ? 'py -3' : 'python3'} -I -X utf8 ${root}/checker/check_updates.py`
}

// What a Python that is missing says when its launcher or stub starts: the macOS stub without the developer
// tools, and Windows' py launcher with no Python 3 installed.
export const NO_PYTHON = /xcrun: error|developer tools|No suitable Python runtime|Python was not found/i

/**
 * The argv as the host starts it. On Windows `npx`, and `claude` when npm installed it, are .cmd shims,
 * which only cmd.exe starts (a native claude.exe starts through it too); the plugin and skill id patterns
 * admit none of cmd's special characters. winget, brew and uv are native exes and start as they are.
 * Drop cmd.exe once $.process.run starts .cmd shims itself.
 */
export const onHost = (argv: readonly string[], isWindows: boolean): string[] =>
  isWindows && (argv[0] === 'npx' || argv[0] === 'claude') ? ['cmd.exe', '/d', '/c', ...argv] : [...argv]

/** The command line the confirm step and the report show: what the host starts, cmd.exe included. */
export const commandLine = (item: Pick<ToolItem, 'id' | 'kind' | 'cask'>, isWindows: boolean): string =>
  onHost(argvFor(item) ?? [], isWindows).join(' ')

/** `m:ss` */
export function elapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** The check's local time as `09:12`, or `10-19 09:12` when it was not today (in the check's own time zone). */
export function when(iso: string, nowMs: number): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/.exec(iso)
  if (!m) return iso || 'unknown'
  const [, day = '', time = '', zone = 'Z'] = m
  const offset = zone === 'Z' ? 0 : (zone.startsWith('-') ? -1 : 1) * (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(4, 6)))
  const today = new Date(nowMs + offset * 60_000).toISOString().slice(0, 10)
  return day === today ? time : `${day.slice(5)} ${time}`
}

/** Pads or cuts to exactly `width` cells (an ellipsis marks a cut). */
export function fit(text: string, width: number): string {
  if (width <= 0) return ''
  return text.length > width ? `${text.slice(0, width - 1)}…` : text.padEnd(width)
}

/** Cut in the middle to `width` cells, so both ends show (an id's `.x64` or `.x86`). */
export function middle(text: string, width: number): string {
  if (text.length <= width) return text
  if (width <= 0) return ''
  const head = Math.floor((width - 1) / 2)
  return `${text.slice(0, head)}…${text.slice(text.length - (width - 1 - head))}`
}

type Named = Pick<ToolItem, 'id' | 'kind' | 'name'>

/**
 * A row's name in `width` cells, unpadded. Rows whose names read the same once cut (two packages named alike) show
 * their ids instead, cut in the middle, so the end that tells them apart shows. The list, the confirm step and the
 * result all name rows through this, with every row on screen in `rows`.
 */
export function shownName(row: Named, rows: readonly Named[], width: number): string {
  const cut = (r: Named) => (r.name.length <= width ? r.name : width <= 0 ? '' : `${r.name.slice(0, width - 1)}…`)
  const own = cut(row)
  // The id is outside text too: a Known issue's or an Info row's id passed no id pattern.
  return rows.some(r => (r.id !== row.id || r.kind !== row.kind) && cut(r) === own) ? middle(clean(row.id), width) : own
}

/** The pane's name and version columns: the name capped at 40 % of the width, the versions after it. */
export function columnWidths(rows: readonly Pick<ToolItem, 'name' | 'have' | 'latest'>[], w: number): { nameW: number; verW: number } {
  const nameW = Math.max(8, Math.min(Math.max(0, ...rows.map(i => i.name.length)), Math.floor(w * 0.4)))
  const verW = Math.max(0, Math.min(Math.max(0, ...rows.map(i => i.have.length + i.latest.length + 3)), w - 3 - nameW - 4 - 8))
  return { nameW, verW }
}

/** An Info row's note; one that does not fit beside the name and versions gets a line of its own. */
export const infoNote = (item: Pick<ToolItem, 'note'>): string => item.note ?? 'updates itself'
export const noteFits = (item: Pick<ToolItem, 'note'>, nameW: number, verW: number, w: number): boolean =>
  3 + nameW + 2 + verW + 2 + infoNote(item).length <= w

/**
 * The rows the pane asks for at `w` columns: enough for the list and for Update all's confirm step, up to 36, so
 * that nine Info rows with notes on lines of their own still leave the buttons in view.
 */
export function paneRows(result: CheckResult | null, kinds: readonly string[], w: number): number {
  if (!result) return 14
  const { updatable, broken, info, problems } = sortItems(result, kinds)
  const { nameW, verW } = columnWidths([...updatable, ...broken, ...info], w)
  const headers = new Set(updatable.map(i => i.kind)).size + (broken.length ? 1 : 0) + (info.length ? 1 : 0)
  // An Info note on lines of its own: indented 5, wrapped at the pane's edge.
  const noteLines = info.filter(i => !noteFits(i, nameW, verW, w)).reduce((n, i) => n + Math.ceil(infoNote(i).length / Math.max(1, w - 5)), 0)
  // A Known issue's detail and Unskip each take a line more.
  const extra = broken.filter(i => i.detail).length + broken.filter(i => i.heldKind).length + noteLines
  // The heading, the ✓ line, the action row and its margin, and one for a wrapped problem or detail line.
  const list = 5 + headers + updatable.length + broken.length + info.length + extra + problems.length + result.skipped.length
  // The heading, up to six commands of two lines each, the then and skips lines, the buttons, their margin and the hint.
  const confirm = updatable.length > 1 ? 8 + 2 * Math.min(updatable.length, 6) : 0
  return Math.min(36, Math.max(list, confirm))
}

/** The last non-empty line of a command's output, as one safe line. */
export const lastLine = (text: string): string =>
  clean(
    cleanLines(text, 100_000)
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean)
      .at(-1) ?? '',
  )

const versions = (i: ToolItem) => `${i.have} → ${i.latest}`

/** The plain-text report: the command's reply everywhere, and the whole UX under `claude -p`. */
export function report(result: CheckResult | null, kinds: readonly string[], isHeadless: boolean, nowMs: number, isWindows = false): string {
  if (!result) return 'Uptick: not checked yet'
  const { updatable, info, broken, problems } = sortItems(result, kinds)
  const status = updatable.length ? `${updatable.length} available` : 'all current'
  const lines = [`Uptick: ${status} (checked ${when(result.checkedAt, nowMs)})`]
  if (!updatable.length && result.checked.length) lines.push(`  ✓ ${result.checked.join(' · ')}`)
  for (const i of updatable) lines.push(`  ↑ ${i.name} ${versions(i)}${i.vulns ? `  ! ${vulnsText(i)}` : ''}`, `      ${commandLine(i, isWindows)}`)
  for (const i of info) lines.push(`  · ${i.name} ${versions(i)} (${i.note ?? 'updates itself; new sessions get it'})`)
  for (const i of broken) lines.push(`  ! ${i.name}: ${i.note ?? 'upstream known broken'}`)
  for (const p of problems) lines.push(`  ? ${p.text}${p.hint ? ` (${p.hint})` : ''}`)
  for (const s of result.skipped) lines.push(`  · ${s}`)
  if (isHeadless && updatable.length) lines.push('To update, run /uptick in an interactive session.')
  return lines.join('\n')
}
