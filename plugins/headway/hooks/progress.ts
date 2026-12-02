// Pure counting: no `$`, no I/O. register.tsx reads the files and hands their text here.

/** One line of the plan: a ticket, or a checkbox nested `depth` levels deep. */
export type Item = { text: string; isDone: boolean; depth: number }

export type Progress = {
  /** What is being tracked: the ticket feature folder, or the checklist file's name. */
  source: string
  done: number
  total: number
  /** The first open item, or null when everything is done. */
  next: string | null
  /** Every item in plan order, for the expanded band. */
  items: Item[]
  /** True for a ticket feature folder, false for a checklist file. */
  isTickets: boolean
}

const fromItems = (source: string, items: Item[], isTickets: boolean): Progress | null => {
  if (items.length === 0) return null
  const done = items.filter(i => i.isDone).length
  return { source, done, total: items.length, next: items.find(i => !i.isDone)?.text ?? null, items, isTickets }
}

export type Ticket = { name: string; text: string }

// `resolved` from the local tracker's rules (issue-tracker-local.md), `wontfix` from its triage labels
// (triage-labels.md), `closed` for a ticket closed by hand.
const DONE_STATES = new Set(['resolved', 'closed', 'wontfix'])

const TICKET_NAME = /^(\d+)-(.+)\.md$/i

/** True when the ticket's `Status:` line holds a resolved or closed state. No line means open. */
export const isTicketDone = (text: string): boolean => {
  // Only the head, before the first `## ` section, so a `Status:` quoted under `## Comments` can't count.
  const head = text.split(/^##\s/m)[0] ?? ''
  // Tolerates `Status: resolved`, `**Status:** resolved` and `Status: \`resolved\``.
  const line = head.match(/^[\s>*_-]*status[*_]*\s*:[\s*_`]*([a-z-]+)/im)
  return DONE_STATES.has(line?.[1]?.toLowerCase() ?? '')
}

/** `07-add-login-form.md` → `07 add login form`. */
export const ticketTitle = (name: string): string => {
  const parts = name.match(TICKET_NAME)
  return parts ? `${parts[1]} ${(parts[2] ?? '').replace(/[-_]+/g, ' ')}` : name
}

export const isTicketFile = (name: string): boolean => TICKET_NAME.test(name)

/** Counts one feature's tickets; "next" is the lowest-numbered open one. Null when there are none. */
export const countTickets = (feature: string, tickets: readonly Ticket[]): Progress | null => {
  const numbered = tickets
    .filter(t => isTicketFile(t.name))
    .map(t => ({ n: Number(t.name.match(TICKET_NAME)![1]), text: ticketTitle(t.name), isDone: isTicketDone(t.text) }))
    .sort((a, b) => a.n - b.n)
  return fromItems(feature, numbered.map(({ text, isDone }) => ({ text, isDone, depth: 0 })), true)
}

const CHECKBOX = /^(\s*)(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.*)$/

/** Counts `- [x]` / `- [ ]` items at any depth, outside code fences. Null when missing or none. */
export const countChecklist = (source: string, text: string | null): Progress | null => {
  if (text === null) return null
  let fence: string | null = null
  const items: Item[] = []
  // Indents of the open parents: an item's depth is how many of them sit left of it.
  const parents: number[] = []
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1]
    if (marker && fence === null) fence = marker
    else if (marker && fence !== null && marker[0] === fence[0] && marker.length >= fence.length) fence = null
    const box = fence === null && !marker ? line.match(CHECKBOX) : null
    if (!box) continue
    const indent = (box[1] ?? '').replace(/\t/g, '    ').length
    while (parents.length > 0 && indent <= parents[parents.length - 1]!) parents.pop()
    items.push({ text: (box[3] ?? '').trim(), isDone: box[2] !== ' ', depth: parents.length })
    parents.push(indent)
  }
  return fromItems(source, items, false)
}

/** True for a plain relative path that cannot climb out of the folder: no root, drive or `..`. */
export const isPlainRelative = (rel: string): boolean =>
  rel !== '' && !/^([\\/]|[A-Za-z]:)/.test(rel) && !rel.split(/[\\/]/).includes('..')

/** What register.tsx read from the project; `text: null` is a missing file. */
export type Snapshot = {
  /** `.scratch/<feature>/issues/` folders; `changedMs` is the newest ticket file's mtime. */
  features: readonly { name: string; changedMs: number; tickets: readonly Ticket[] }[]
  /** The candidate checklist files in search order (or the one `planFile`); the first that exists wins. */
  checklists: readonly { name: string; text: string | null }[]
}

/**
 * The one entry point: tickets win over checklists. Among features, the one with open tickets
 * that changed most recently; when every feature is finished, the most recently changed one.
 * Among checklists, the first that exists, even when it holds no checkbox. Null: draw no band.
 */
export const progressOf = (s: Snapshot): Progress | null => {
  const counted = s.features
    .map(f => ({ changedMs: f.changedMs, p: countTickets(f.name, f.tickets) }))
    .filter((f): f is { changedMs: number; p: Progress } => f.p !== null)
    .sort((a, b) => Number(b.p.next !== null) - Number(a.p.next !== null) || b.changedMs - a.changedMs)
  if (counted[0]) return counted[0].p
  const first = s.checklists.find(c => c.text !== null)
  return first ? countChecklist(first.name, first.text) : null
}

/** The first plan row to show when `visible` rows fit above the Progress line, kept within the plan. */
export const clampTop = (top: number, count: number, visible: number): number =>
  Math.min(Math.max(0, top), Math.max(0, count - visible))

export const BAR_CELLS = 10

/** How many of the bar's cells are filled. */
export const filledCells = (done: number, total: number): number =>
  total === 0 ? 0 : Math.round((done / total) * BAR_CELLS)

// Switchback: lime pills on ink violet, shared by the terminal's characters, the desktop's SVG and the logo.
export const BAR_DONE = '#C8F25A'
export const BAR_TODO = '#3A3554'
export const BAR_CHIP = '#12101C'

/** The desktop bar: ten round pills on an ink chip, sized `BAR_SVG_W` × `BAR_SVG_H`. */
export const BAR_SVG_W = 132
export const BAR_SVG_H = 18
export const barSvg = (filled: number): string => {
  const cells = Array.from({ length: BAR_CELLS }, (_, i) =>
    `<rect x="${6 + i * 12}" y="4" width="10" height="10" rx="5" fill="${i < filled ? BAR_DONE : BAR_TODO}"/>`)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${BAR_SVG_W}" height="${BAR_SVG_H}" viewBox="0 0 ${BAR_SVG_W} ${BAR_SVG_H}">` +
    `<rect width="${BAR_SVG_W}" height="${BAR_SVG_H}" rx="5" fill="${BAR_CHIP}"/>${cells.join('')}</svg>`
  )
}

/**
 * The note headway adds to Claude's system prompt while a plan exists, so the plan stays current without
 * anyone asking. Depends only on the source, so the prompt cache holds until the plan's source changes.
 */
export const planNote = (source: string, isTickets: boolean): string =>
  !isTickets
    ? `This project tracks its progress in the checklist \`${source}\`, shown to the user in a progress band above the prompt. ` +
      'Keep it current as you work: tick an item (`- [x]`) as soon as it is done, and when the user asks for a new change, ' +
      'fix or feature, add it as an open item (`- [ ]`) in the right place before you start on it. ' +
      'Leave items you are not working on as they are.'
    : `This project tracks its progress in local tickets under \`.scratch/${source}/issues/\`, shown to the user in a progress band above the prompt. ` +
      'Keep them current as you work: when a ticket is done, set its `Status:` line to `resolved`, and when the user asks for new work ' +
      'in this feature, add a ticket file numbered after the last one (`NN-short-slug.md`) before you start on it. ' +
      'Leave tickets you are not working on as they are.'

/** `12/20 · 60% · next: 07 add login form`, or `· all done` at the end. */
export const summary = (p: Progress): string => {
  const percent = Math.round((p.done / p.total) * 100)
  return `${p.done}/${p.total} · ${percent}% · ${p.next === null ? 'all done' : `next: ${p.next}`}`
}
