// Ce que le panneau garde en mémoire entre deux rafraîchissements.

export type PanelSession = {
  id: string
  label: string
  isSub: boolean
}

export type Dashboard = {
  sessions: PanelSession[]
  surfaces: string[]
  // Nombre de jetons relus depuis le cache (économie estimée).
  cacheRead: number
}

declare module 'claude-code' {
  interface PluginState {
    panneau: { dashboard: Shaped<Dashboard> }
  }
}
