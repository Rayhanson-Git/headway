import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'waymark',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 4,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 4 },
    view: {},
  },
} as const

const SHOWN = {
  source: 'PLAN.md',
  isTickets: false,
  done: 1,
  total: 2,
  next: 'add login form',
  items: [
    { text: 'set up repo', isDone: true, depth: 0 },
    { text: 'add login form', isDone: false, depth: 1 },
  ],
}

test('the band shows only the progress, and expands to the whole plan, on terminal and desktop', async ($, on) => {
  // Seeds what refresh() stored; isExpanded goes to the test kit's own state store.
  on('state.get', (_, e, next) => (e.key === 'current' ? { value: { value: SHOWN, version: 1 } } : next(e)))

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /1\/2/ }))?.text).toContain('1/2 · 50% · next: add login form')
    if (surface === 'terminal') {
      // Ten pills on the ink chip; the colour split is in the spans.
      expect((await ui.find({ type: 'Text', text: /●/ }))?.text).toBe('Progress   ●●●●●●●●●●   1/2 · 50% · next: add login form')
    } else {
      // The desktop draws the pills as an SVG: 5 lime, 5 dim.
      const svg = await ui.find({ type: 'Svg' })
      expect(svg?.props.alt).toBe('1 of 2 done')
      expect(String(svg?.props.source).match(/#C8F25A/g)?.length).toBe(5)
    }
    expect(await ui.find({ type: 'Text', text: /set up repo/ })).toBeUndefined()

    expect((await ui.find({ type: 'Button' }))?.props.label).toBe('▲')
    await ui.press({ key: 'waymark-expand' })
    expect((await ui.find({ type: 'Button' }))?.props.label).toBe('▼')
    expect((await ui.find({ type: 'Text', text: /set up repo/ }))?.text).toBe('  ✓ set up repo')
    expect((await ui.find({ type: 'Text', text: /○/ }))?.text).toBe('    ○ add login form')
    await ui.press({ key: 'waymark-expand' }) // collapse again for the next surface
    await ui.unmount()
  }
})

test('the opened plan fills the window above the Progress line, with one row of scroll room; the plan slides', async ($, on) => {
  let top = 0
  on('state.get', (_, e, next) =>
    e.key === 'current'
      ? { value: { value: SHOWN, version: 1 } }
      : e.key === 'isExpanded'
        ? { value: { value: true, version: 1 } }
        : e.key === 'planTop'
          ? { value: { value: top, version: 1 } }
          : next(e))

  // SHOWN opens to 3 plan rows (PLAN.md and two items); a 2-row window fits 1 of them above the Progress line.
  for (const [seeded, first] of [[0, 'PLAN.md'], [1, 'set up repo'], [2, 'add login form'], [9, 'add login form']] as const) {
    top = seeded
    const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, scroll: { offset: 0, bodyRows: 2 } } })
    const rows = ((await ui.find({ type: 'Box' }))?.children ?? []).map(c => JSON.stringify(c))
    // The window's 2 rows hold one plan row and the Progress line; one blank row below lets the band raise ui.scroll.
    expect(rows.length).toBe(3)
    expect(rows[0]).toContain(first)
    expect(rows[1]).toContain('Progress')
    await ui.unmount()
  }
  top = 0
  // A plan that fits: every plan row above, the Progress line last.
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, scroll: { offset: 0, bodyRows: 10 } } })
  const rows = ((await ui.find({ type: 'Box' }))?.children ?? []).map(c => JSON.stringify(c))
  expect(rows.findIndex(t => t.includes('Progress'))).toBe(3)
  await ui.unmount()
})

test('a long plan opens at the bottom, showing what is left next to the Progress line', async ($, on) => {
  // planTop is left to the test kit's store, so the mod's own starting value applies.
  on('state.get', (_, e, next) =>
    e.key === 'current' ? { value: { value: SHOWN, version: 1 } } : e.key === 'isExpanded' ? { value: { value: true, version: 1 } } : next(e))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, scroll: { offset: 0, bodyRows: 2 } } })
  const rows = ((await ui.find({ type: 'Box' }))?.children ?? []).map(c => JSON.stringify(c))
  expect(rows[0]).toContain('add login form') // the last item, not PLAN.md at the top
  expect(rows[1]).toContain('Progress')
  await ui.unmount()
})

test('no progress found draws no band', async ($, on) => {
  on('state.get', () => ({ value: { value: null, version: 1 } }))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /%/ })).toBeUndefined()
  await ui.unmount()
})
