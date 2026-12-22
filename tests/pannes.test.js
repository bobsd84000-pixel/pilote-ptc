import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaDuJour, route, simuler } from './outils.js';

const pannes = {
  'Google répond 404': () => new Response('', { status: 404 }),
  'page web au lieu d\'un agenda': () => new Response('<!doctype html><html></html>'),
  'réponse vide': () => new Response(''),
  'fichier coupé': () => new Response(agendaDuJour().slice(0, -20)),
  'Google ne répond pas': () => { throw new DOMException('délai', 'TimeoutError'); }
};
for (const [nom, agenda] of Object.entries(pannes)) {
  test(`panne agenda (${nom}) : annoncée, zéro appel IA`, async () => {
    const vu = simuler({ agenda });
    const r = await (await route())();
    assert.equal(r.statut, 502);
    assert.match(r.corps.erreur, /agenda/i);
    assert.equal(r.corps.pilote, undefined);
    assert.equal(vu.ia, 0);
  });
}

for (const [nom, valeur] of [['absente', undefined], ['autre site', 'https://exemple.fr/secret-abc']]) {
  test(`PILOTE_ICAL ${nom} : annoncée, sans montrer sa valeur`, async () => {
    const bonne = process.env.PILOTE_ICAL;
    if (valeur) process.env.PILOTE_ICAL = valeur; else delete process.env.PILOTE_ICAL;
    try {
      const vu = simuler({});
      const r = await (await route())();
      assert.equal(r.statut, 502);
      assert.match(r.corps.erreur, /PILOTE_ICAL/);
      assert.doesNotMatch(JSON.stringify(r.corps), /secret-abc/);
      assert.deepEqual([vu.agenda, vu.ia], [0, 0]);
    } finally { process.env.PILOTE_ICAL = bonne; }
  });
}

const paquet = (contenu) => Response.json({ choices: [{ message: { content: contenu } }] });
const pannesIA = {
  'erreur 500': () => Response.json({ error: { message: 'détail interne org_123' } }, { status: 500 }),
  'page web': () => new Response('<html>502</html>', { status: 502 }),
  'sans réponse': () => Response.json({}),
  'texte vide': () => paquet(''),
  'JSON sans priorités': () => paquet('{}'),
  'priorités en texte': () => paquet('{"priorites":"rien"}'),
  'délai dépassé': () => { throw new DOMException('délai', 'TimeoutError'); }
};
for (const [nom, ia] of Object.entries(pannesIA)) {
  test(`panne IA (${nom}) : annoncée, agenda gardé, pas mise en mémoire`, async () => {
    const vu = simuler({ ia });
    const appel = await route();
    const r = await appel();
    assert.equal(r.statut, 200);
    assert.equal(r.corps.pilote.agenda.length, 1);
    assert.ok(r.corps.erreur_ia);
    await appel();
    assert.equal(vu.ia, 2);
  });
}

test('panne agenda puis retour : le nouvel essai marche tout de suite', async () => {
  const appel = await route();
  simuler({ agenda: () => new Response('', { status: 404 }) });
  assert.equal((await appel()).statut, 502);
  simuler({ ia: () => paquet('{"priorites":[]}') });
  assert.equal((await appel()).corps.pilote.agenda.length, 1);
});
