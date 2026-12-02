/** What the band draws: the counted progress and every item of the plan. */
export type HeadwayShown = {
  source: string
  done: number
  total: number
  next: string | null
  items: { text: string; isDone: boolean; depth: number }[]
  isTickets: boolean
}

declare module 'claude-code' {
  interface PluginState {
    headway: { current: HeadwayShown | null; isExpanded: boolean; planTop: number }
  }
}
