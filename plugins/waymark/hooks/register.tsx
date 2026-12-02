import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { WaymarkShown } from '../types'
import {
  BAR_CELLS,
  BAR_CHIP,
  BAR_DONE,
  BAR_SVG_H,
  BAR_SVG_W,
  BAR_TODO,
  barSvg,
  clampTop,
  filledCells,
  isPlainRelative,
  isTicketFile,
  planNote,
  progressOf,
  summary,
} from './progress'
import type { Snapshot } from './progress'

const current = atom({ plugin: 'waymark', key: 'current' } as const, null)
const isExpanded = atom({ plugin: 'waymark', key: 'isExpanded' } as const, false)
// Past the end means "the bottom": clampTop turns it into the last rows, what's left, next to the Progress line.
const PLAN_BOTTOM = Number.MAX_SAFE_INTEGER
const planTop = atom({ plugin: 'waymark', key: 'planTop' } as const, PLAN_BOTTOM)
// Plan rows that fit above the Progress line at the last draw; the scroll hook clamps with it.
let visibleRows = 1

const CHECKLISTS = ['PLAN.md', 'ROADMAP.md', 'TODO.md', 'docs/PLAN.md']

/** Reads the project folder into a Snapshot. Every read resolves links and stays inside the folder. */
const look = async ($: EngineInterface, planFile: string): Promise<WaymarkShown | null> => {
  const root = await $.session.root()
  const realRoot = (await $.fs.stat(root, { resolve: true })).realPath ?? root
  const sep = realRoot.includes('\\') ? '\\' : '/'
  const prefix = realRoot.endsWith(sep) ? realRoot : realRoot + sep
  const place = async (rel: string): Promise<string | null> => {
    if (!isPlainRelative(rel)) return null
    const real = (await $.fs.stat(`${root}/${rel}`, { resolve: true }).catch(() => undefined))?.realPath
    return real !== undefined && real.startsWith(prefix) ? real : null
  }
  const readText = async (rel: string) => {
    const real = await place(rel)
    return real === null ? null : await $.fs.read(real).catch(() => null)
  }
  const list = async (rel: string) => {
    const real = await place(rel)
    return { real, entries: real === null ? [] : await $.fs.list(real).catch(() => []) }
  }

  let snapshot: Snapshot
  if (planFile !== '') {
    snapshot = { features: [], checklists: [{ name: planFile, text: await readText(planFile) }] }
  } else {
    // `kind` is `other` for a symbolic link, so linked folders and files are skipped.
    // shortcut: every ticket is re-read each turn, no cap; add one if a .scratch grows to thousands of files.
    const folders = (await list('.scratch')).entries.filter(d => d.kind === 'dir')
    const features = await Promise.all(
      folders.map(async d => {
        const issues = await list(`.scratch/${d.name}/issues`)
        const files = issues.entries.filter(f => f.kind === 'file' && isTicketFile(f.name))
        // A plain file listed in a folder that passed place() is inside too: read it without another stat.
        const tickets = await Promise.all(
          files.map(async f => ({
            name: f.name,
            text: await $.fs.read(`${issues.real}${sep}${f.name}`).catch(() => ''),
          })),
        )
        return { name: d.name, changedMs: Math.max(0, ...files.map(f => f.mtimeMs)), tickets }
      }),
    )
    const hasTickets = features.some(f => f.tickets.length > 0)
    const checklists = hasTickets
      ? []
      : await Promise.all(CHECKLISTS.map(async name => ({ name, text: await readText(name) })))
    snapshot = { features, checklists }
  }

  return progressOf(snapshot)
}

// shortcut: polls every 3 s, re-reading the plan; a file-watch API would be cheaper if the engine gets one.
const POLL_MS = 3000

const refresh = async ($: EngineInterface, planFile: string) => {
  // A project that can't be read shows no band; a log line here would repeat on every poll.
  const shown = await look($, planFile).catch(() => null)
  // Write only on a change, so an unchanged plan doesn't redraw the band every poll.
  const before = await read($, current)
  if (JSON.stringify(before) !== JSON.stringify(shown)) await update($, current, () => shown)
}

export const register: Register = (on, options) => {
  const planFile = String(options.planFile ?? '').trim()

  // The plan changes while Claude works and when you edit it, so look again every few seconds.
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($, planFile)
    $.clock.every(POLL_MS, () => refresh($, planFile))
    return result
  })

  // Plan sync: while a plan exists, ask Claude to keep it current, so new asks and finished work show in the band.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const shown = await read($, current)
    if (shown === null) return composed
    return {
      sections: [...composed.sections, { id: 'waymark:plan', text: planNote(shown.source, shown.isTickets), scope: 'session' as const }],
    }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const shown = await read($, current)
    if (shown === null || e.props.hasSurvey) return next(e)
    // Stack this row above other mods' bands. Claude Code's own placeholder ({ type: 'engine' }) is never
    // nested: the desktop drops a band that nests it.
    const drawn = await Promise.resolve(next(e)).catch(() => null)
    const below = drawn && typeof drawn === 'object' && (drawn as { type?: string }).type !== 'engine' ? drawn : null

    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const isOpen = await read($, isExpanded)
    const filled = filledCells(shown.done, shown.total)
    const toggle = (
      <Button
        key="waymark-expand"
        label={isOpen ? '▼' : '▲'}
        plain
        onPress={async () => {
          await update($, planTop, () => PLAN_BOTTOM) // open at the bottom: what's left
          await update($, isExpanded, open => !open)
        }}
      />
    )
    // The terminal's element table is completed with an `Svg` that draws nothing: test the surface too.
    const row =
      e.surface !== 'terminal' && 'Svg' in ui ? (
        <Box flexDirection="row" alignItems="center" gap={1}>
          {toggle}
          <Text bold>Progress</Text>
          <ui.Svg
            source={barSvg(filled)}
            alt={`${shown.done} of ${shown.total} done`}
            width={BAR_SVG_W}
            height={BAR_SVG_H}
          />
          <Text dimColor wrap="truncate-end">{summary(shown)}</Text>
        </Box>
      ) : (
        <Box flexDirection="row" gap={1}>
          {toggle}
          <Text wrap="truncate-end">
            <Text bold>Progress</Text>
            {'  '}
            {/* A dark chip under the cells keeps them readable in light and dark terminal themes. */}
            <Text backgroundColor={BAR_CHIP}>
              {' '}
              <Text color={BAR_DONE}>{'●'.repeat(filled)}</Text>
              <Text color={BAR_TODO}>{'●'.repeat(BAR_CELLS - filled)}</Text>{' '}
            </Text>
            {'  '}
            <Text dimColor>{summary(shown)}</Text>
          </Text>
        </Box>
      )
    if (!isOpen) {
      return (
        <Box flexDirection="column">
          {row}
          {below}
        </Box>
      )
    }

    const lines = [
      <Text key="source" dimColor>{shown.source}</Text>,
      ...shown.items.map((item, i) => (
        <Text key={`item-${i}`} wrap="truncate-end" dimColor={item.isDone}>
          {'  '.repeat(item.depth + 1)}
          <Text color={item.isDone ? 'success' : undefined}>{item.isDone ? '✓' : '○'}</Text> {item.text}
        </Text>
      )),
    ]
    // The plan opens above the Progress line, drawn only as far as it fits, so the line sits on the window's
    // bottom row. A plan longer than that gets one blank row below the line: the band only raises ui.scroll when
    // it has something to scroll. The ui.scroll hook below refuses every move and slides the plan instead.
    // shortcut: another mod's band rows under ours can still push the tree past the window; fine while ours is alone.
    const rows = e.props.scroll?.bodyRows || e.props.maxRows
    visibleRows = Math.max(1, rows - 1)
    const top = clampTop(await read($, planTop), lines.length, visibleRows)
    const isLonger = lines.length > visibleRows
    return (
      <Box flexDirection="column">
        {lines.slice(top, top + visibleRows)}
        {row}
        {isLonger ? <Text key="scroll-room"> </Text> : null}
        {below}
      </Box>
    )
  })

  // While the plan is open, the wheel slides the plan's rows instead of moving the band (and the line with it).
  on('ui.scroll', { component: 'AbovePrompt' }, async ($, e, next) => {
    const shown = await read($, current)
    if (shown === null || !(await read($, isExpanded))) return next(e)
    const count = shown.items.length + 1
    if (count <= visibleRows) return next(e) // the plan fits: leave the band's own scroll alone
    await update($, planTop, top => clampTop(clampTop(top, count, visibleRows) + e.by, count, visibleRows))
    return {}
  }).catch(($, e, next) => next(e)) // if sliding the plan fails, let the band scroll as normal
}
