import test from 'node:test';
import assert from 'node:assert/strict';
import { route, simuler } from './outils.js';

for (const [nom, cle] of [['absente', null], ['vide', ''], ['fausse', 'x'.repeat(26)], ['presque bonne', 'cle-de-test-pour-les-test']]) {
  test(`clé ${nom} : refus, sans lire l'agenda ni appeler l'IA`, async () => {
    const vu = simuler({});
    const r = await (await route())({ cle });
    assert.equal(r.statut, 401);
    assert.deepEqual([vu.agenda, vu.ia], [0, 0]);
    assert.deepEqual(Object.keys(r.corps), ['erreur']);
    assert.equal(r.entetes['cache-control'], 'no-store');
  });
}

test('clé serveur de moins de 20 caractères : tout est refusé', async () => {
  const bonne = process.env.PILOTE_CLE;
  process.env.PILOTE_CLE = 'courte';
  try {
    simuler({});
    assert.equal((await (await route())({ cle: 'courte' })).statut, 401);
  } finally { process.env.PILOTE_CLE = bonne; }
});
