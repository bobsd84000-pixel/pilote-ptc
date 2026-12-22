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

for (const [longueur, statut] of [[0, 401], [19, 401], [20, 200]]) {
  test(`clé serveur de ${longueur} caractères : ${statut}`, async () => {
    const bonne = process.env.PILOTE_CLE;
    process.env.PILOTE_CLE = 'k'.repeat(longueur);
    try {
      simuler({});
      const r = await (await route())({ cle: 'k'.repeat(longueur), query: { partie: 'agenda' } });
      assert.equal(r.statut, statut);
    } finally { process.env.PILOTE_CLE = bonne; }
  });
}
