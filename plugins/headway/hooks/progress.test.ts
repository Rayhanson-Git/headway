import { expect, test } from 'claude-code/testing'

import { clampTop, filledCells, isPlainRelative, isTicketDone, planNote, progressOf, summary } from './progress'

test('scrolling the plan stays within it', () => {
  expect(clampTop(-3, 10, 4)).toBe(0)
  expect(clampTop(3, 10, 4)).toBe(3)
  expect(clampTop(9, 10, 4)).toBe(6) // the last rows stay filled
  expect(clampTop(5, 3, 4)).toBe(0) // a plan that fits doesn't scroll
})

test('the plan-sync note names the right file and how to update it', () => {
  expect(planNote('PLAN.md', false)).toContain('checklist `PLAN.md`')
  expect(planNote('PLAN.md', false)).toContain('add it as an open item (`- [ ]`)')
  expect(planNote('auth', true)).toContain('`.scratch/auth/issues/`')
  // A feature folder with a dot in its name is still tickets.
  expect(planNote('release-1.2', true)).toContain('set its `Status:` line to `resolved`')
})

const ticket = (name: string, status?: string) => ({
  name,
  text: `# ${name}\n\n${status === undefined ? '' : `Status: ${status}\n`}\nBody.\n`,
})

test('tickets: mixed done and open, no Status line is open, next is the lowest open number', () => {
  const p = progressOf({
    features: [
      {
        name: 'auth',
        changedMs: 1,
        tickets: [
          ticket('01-scaffold.md', 'resolved'),
          { name: '02-schema.md', text: '**Status:** `closed`\n' },
          ticket('03-api.md', 'claimed'),
          ticket('07-add-login-form.md'),
          ticket('04-done-ish.md', 'wontfix'),
          ticket('05-later.md', 'ready-for-agent'),
          { name: 'spec.md', text: 'Status: resolved' },
        ],
      },
    ],
    checklists: [{ name: 'PLAN.md', text: '- [ ] ignored when tickets exist' }],
  })
  expect({ ...p, items: undefined }).toEqual({ source: 'auth', done: 3, total: 6, next: '03 api', items: undefined, isTickets: true })
  expect(p?.items.map(i => i.text)).toEqual(['01 scaffold', '02 schema', '03 api', '04 done ish', '05 later', '07 add login form'])
  expect(summary(p!)).toBe('3/6 · 50% · next: 03 api')
  expect(filledCells(3, 5)).toBe(6)
  expect(filledCells(0, 0)).toBe(0)
})

test('tickets: the feature with open tickets that changed most recently wins', () => {
  const p = progressOf({
    features: [
      { name: 'old-open', changedMs: 10, tickets: [ticket('01-a.md')] },
      { name: 'finished', changedMs: 99, tickets: [ticket('01-a.md', 'closed')] },
      { name: 'new-open', changedMs: 50, tickets: [ticket('01-b.md'), ticket('02-c.md', 'resolved')] },
    ],
    checklists: [],
  })
  expect(p?.source).toBe('new-open')
})

test('tickets: all finished shows the latest feature as all done', () => {
  const p = progressOf({
    features: [{ name: 'done', changedMs: 1, tickets: [ticket('01-a.md', 'resolved')] }],
    checklists: [],
  })
  expect(summary(p!)).toBe('1/1 · 100% · all done')
})

test('checklist: nested items count, fences are skipped, next is the first open item', () => {
  const plan = [
    '# Plan',
    '- [x] set up repo',
    '  - [x] add license',
    '  - [ ] add login form',
    '    * [X] deep done',
    '1. [ ] numbered open',
    '```',
    '- [ ] inside a fence',
    '~~~',
    '- [ ] still inside: a ~~~ line does not close a ``` fence',
    '```',
    'Plain prose - [ ] not at line start',
  ].join('\n')
  const p = progressOf({ features: [], checklists: [{ name: 'PLAN.md', text: plan }] })
  expect(p).toEqual({
    source: 'PLAN.md',
    isTickets: false,
    done: 3,
    total: 5,
    next: 'add login form',
    items: [
      { text: 'set up repo', isDone: true, depth: 0 },
      { text: 'add license', isDone: true, depth: 1 },
      { text: 'add login form', isDone: false, depth: 1 },
      { text: 'deep done', isDone: true, depth: 2 },
      { text: 'numbered open', isDone: false, depth: 0 },
    ],
  })
})

test('checklist: a missing file is skipped, the first existing one wins, an empty one is no band', () => {
  const missingThenTodo = progressOf({
    features: [],
    checklists: [
      { name: 'PLAN.md', text: null },
      { name: 'TODO.md', text: '- [ ] one' },
    ],
  })
  expect(missingThenTodo?.source).toBe('TODO.md')
  const emptyFirst = progressOf({
    features: [],
    checklists: [
      { name: 'PLAN.md', text: '' },
      { name: 'TODO.md', text: '- [ ] one' },
    ],
  })
  expect(emptyFirst).toBeNull()
  expect(progressOf({ features: [], checklists: [{ name: 'PLAN.md', text: null }] })).toBeNull()
  expect(progressOf({ features: [{ name: 'x', changedMs: 1, tickets: [] }], checklists: [] })).toBeNull()
})

test('a Status quoted under a later section does not close the ticket', () => {
  expect(isTicketDone('# 07 add login form\n\nBody.\n\n## Comments\n\nStatus: resolved\n')).toBe(false)
  expect(isTicketDone('# 07\n\nStatus: resolved\n\n## Comments\n\nStatus: claimed\n')).toBe(true)
})

test('planFile paths that climb out of the project are refused', () => {
  expect(isPlainRelative('docs/PLAN.md')).toBe(true)
  for (const bad of ['', '/etc/hosts', '../x.md', 'docs/../../x.md', 'C:\\x.md', '\\\\server\\x.md']) {
    expect(isPlainRelative(bad)).toBe(false)
  }
})
