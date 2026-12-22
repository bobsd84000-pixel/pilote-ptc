import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaDuJour, ical, route, simuler } from './outils.js';

export const reponse = (contenu) => () => Response.json({
  usage: { prompt_tokens: 10, completion_tokens: 5 }, choices: [{ message: { content: contenu } }] });
const bonne = reponse('{"priorites":[{"titre":"Préparer","pourquoi":"À 9 h"}]}');

test('priorités : un seul appel, modèle actif, sans lieu ni prénom', async () => {
  const vu = simuler({ ia: bonne });
  const r = await (await route())();
  assert.equal(r.statut, 200);
  assert.equal(r.entetes['cache-control'], 'no-store');
  assert.deepEqual(r.corps.pilote.priorites, [{ titre: 'Préparer', pourquoi: 'À 9 h' }]);
  assert.equal(r.corps.pilote.agenda[0].lieu, 'Adresse privée'); // affiché…
  assert.doesNotMatch(vu.envoyeIA, /Adresse privée|lieu|Tarik/); // …mais pas envoyé
  assert.equal(vu.ia, 1);
  assert.equal(JSON.parse(vu.envoyeIA).model, 'openai/gpt-oss-120b');
});

test('priorités : agenda vide, aucun appel IA', async () => {
  const vu = simuler({ agenda: () => new Response(ical()), ia: bonne });
  const r = await (await route())();
  assert.equal(r.statut, 200);
  assert.deepEqual(r.corps.pilote, { priorites: [], agenda: [], relances: [] });
  assert.equal(vu.ia, 0);
});

test('priorités : texte autour du JSON accepté, 5 au plus, lignes vides retirées', async () => {
  const liste = [{}, null, ...Array.from({ length: 7 }, (_, i) => ({ titre: 'P' + i }))];
  simuler({ ia: reponse('Voici :\n```json\n' + JSON.stringify({ priorites: liste }) + '\n```') });
  const r = await (await route())();
  assert.deepEqual(r.corps.pilote.priorites.map((p) => p.titre), ['P0', 'P1', 'P2', 'P3', 'P4']);
});

test('agenda seul : aucun appel IA', async () => {
  const vu = simuler({ ia: bonne });
  const r = await (await route())({ query: { partie: 'agenda' } });
  assert.equal(r.corps.agenda.length, 1);
  assert.equal(r.entetes['cache-control'], 'no-store');
  assert.equal(vu.ia, 0);
});

test('mémoire : appels simultanés et répétés = un seul appel IA ; agenda modifié = nouveau calcul', async () => {
  const vu = simuler({ ia: bonne });
  const appel = await route();
  await Promise.all([appel(), appel(), appel()]);
  assert.equal((await appel()).corps.en_cache, true);
  assert.equal(vu.ia, 1);
  const autre = simuler({ ia: bonne, agenda: () => new Response(agendaDuJour().replace('SUMMARY:Rdv', 'SUMMARY:Autre')) });
  assert.equal((await appel()).corps.en_cache, false);
  assert.equal(autre.ia, 1);
});

test('mémoire : nouveau calcul après 5 minutes', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-22T10:00:00Z') });
  const vu = simuler({ ia: bonne });
  const appel = await route();
  await appel();
  t.mock.timers.setTime(Date.parse('2026-12-22T10:04:59Z'));
  await appel();
  assert.equal(vu.ia, 1);
  t.mock.timers.setTime(Date.parse('2026-12-22T10:05:01Z'));
  await appel();
  assert.equal(vu.ia, 2);
});
