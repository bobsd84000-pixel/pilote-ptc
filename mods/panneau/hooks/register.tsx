import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Dashboard } from '../types'

const PANE = 'panneau'
const EMPTY: Dashboard = { sessions: [], surfaces: [], cacheRead: 0 }

// Le tableau de bord lu par le panneau. Changer `shape` si la forme change.
const dashboard = atom({ plugin: 'panneau', key: 'dashboard' } as const, EMPTY, {
  shape: 'dashboard-1',
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // Recharge les chiffres : sessions, surfaces et jetons lus dans le cache.
    const sync = async () => {
      const agents = await $.agent.list()
      const surfaces = await $.session.surfaces()
      const cacheRead = agents.reduce(
        (sum, agent) =>
          sum +
          (agent.usage ?? []).reduce((n, u) => n + u.cache_read_input_tokens, 0),
        0,
      )

      await update($, dashboard, () => ({
        sessions: agents.map(agent => ({
          id: agent.id,
          label: agent.description,
          isSub: agent.parentId !== undefined,
        })),
        surfaces: [...surfaces],
        cacheRead,
      }))
    }

    await $.command.register({
      name: 'panneau',
      description: 'Ouvrir le panneau de bord',
    })
    await $.command.register({
      name: 'panneau-resume',
      description: 'Afficher le résumé dans le chat',
    })
    void $.ui.open({ id: PANE, title: 'Panneau de bord' })
    void sync()
    // Rafraîchit toutes les 5 secondes.
    $.clock.every(5000, () => {
      void sync()
    })

    return next(e)
  })

  on('command.run', { command: 'panneau' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Panneau de bord' })

    return { text: 'Panneau de bord ouvert.' }
  })

  // Résumé en texte simple dans le chat : s'affiche sur toutes les surfaces.
  on('command.run', { command: 'panneau-resume' }, async $ => {
    const d = await read($, dashboard)

    return {
      text:
        `Sessions connectées : ${d.sessions.length}\n` +
        `Crédits économisés : ${d.cacheRead.toLocaleString('fr-FR')} jetons relus depuis le cache (estimation)`,
    }
  })

  // Bandeau d'une ligne au-dessus de la zone de saisie.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // Laisse la place si le moteur affiche un sondage.
    if (e.props.hasSurvey) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const d = await read($, dashboard)

    return (
      <Box>
        <Text dimColor>
          Sessions : {d.sessions.length} · Économisé :{' '}
          {d.cacheRead.toLocaleString('fr-FR')} jetons (cache)
        </Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const d = await read($, dashboard)

    return (
      <Box flexDirection="column">
        <Text bold>Sessions connectées</Text>
        {d.sessions.length === 0 && <Text dimColor>Aucune session connectée.</Text>}
        {d.sessions.map(s => (
          <Text dimColor={s.isSub}>
            {s.isSub ? '  ↳ ' : '• '}
            {s.label}
          </Text>
        ))}
        <Text> </Text>
        <Text bold>Crédits économisés</Text>
        <Text>{d.cacheRead.toLocaleString('fr-FR')} jetons relus depuis le cache</Text>
        <Text dimColor>Estimation : le cache évite de repayer ces jetons.</Text>
        <Text dimColor>Surfaces : {d.surfaces.join(', ') || 'aucune'}</Text>
      </Box>
    )
  })
}
