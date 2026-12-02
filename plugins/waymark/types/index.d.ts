/** What the band draws: the counted progress and every item of the plan. */
export type WaymarkShown = {
  source: string
  done: number
  total: number
  next: string | null
  items: { text: string; isDone: boolean; depth: number }[]
  isTickets: boolean
}

declare module 'claude-code' {
  interface PluginState {
    waymark: { current: WaymarkShown | null; isExpanded: boolean; planTop: number }
  }
}
