import test from 'node:test';
import assert from 'node:assert/strict';
import { ical, paris, rdv } from './outils.js';
import { evenementsDuJour } from '../api/pilote.js';

const JOUR = '2026-12-22';
const cas = [
  ['rendez-vous simple', 1, [rdv('20261222T090000', '20261222T100000')]],
  ['annulé', 0, [rdv('20261222T090000', '20261222T100000', 'STATUS:CANCELLED')]],
  ['toute la journée', 1, [['DTSTART;VALUE=DATE:20261222', 'DTEND;VALUE=DATE:20261223', 'SUMMARY:x']]],
  ['toute la journée, fini hier', 0, [['DTSTART;VALUE=DATE:20261221', 'DTEND;VALUE=DATE:20261222', 'SUMMARY:x']]],
  ['chaque semaine', 1, [rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY')]],
  ['chaque année, toute la journée', 1, [['DTSTART;VALUE=DATE:20201222', 'RRULE:FREQ=YEARLY', 'SUMMARY:x']]],
  ['chaque semaine, ce jour exclu', 0, [rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY', `EXDATE${paris}20261222T090000`)]],
  ['chaque semaine, ce jour déplacé à demain', 0, [
    rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY'),
    rdv('20261223T090000', '20261223T100000', `RECURRENCE-ID${paris}20261222T090000`)]]
];

for (const [nom, attendu, evts, jour = JOUR] of cas) {
  test(`agenda : ${nom} → ${attendu}`, () => {
    assert.equal(evenementsDuJour(ical(...evts), jour).length, attendu);
  });
}

test('agenda : heure, titre et lieu en heure de Paris, dans l\'ordre', () => {
  const r = evenementsDuJour(ical(
    ['DTSTART:20261222T130000Z', 'DTEND:20261222T140000Z', 'SUMMARY:B', 'LOCATION:Ici'],
    rdv('20261222T090000', '20261222T100000')).replace('UID:a', 'UID:b'), JOUR);
  assert.deepEqual(r, [
    { heure: '09:00', fin: '10:00', titre: 'Rdv', lieu: '' },
    { heure: '14:00', fin: '15:00', titre: 'B', lieu: 'Ici' }]);
});
