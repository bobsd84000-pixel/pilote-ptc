import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'panneau',
  component: 'Pane',
  requestId: 'panneau',
  props: {
    title: 'Panneau de bord',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('le panneau affiche les deux rubriques, sur chaque surface', async ($) => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })

    expect((await ui.find({ type: 'Text', text: /Sessions connectées/ }))?.text).toBe(
      'Sessions connectées',
    )
    expect((await ui.find({ type: 'Text', text: /Crédits économisés/ }))?.text).toBe(
      'Crédits économisés',
    )
    await ui.unmount()
  }
})

test('sans session, le panneau le dit', async ($) => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  expect((await ui.find({ type: 'Text', text: /Aucune session/ }))?.text).toBe(
    'Aucune session connectée.',
  )
  await ui.unmount()
})
