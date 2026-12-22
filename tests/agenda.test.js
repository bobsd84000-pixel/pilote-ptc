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
    rdv('20261223T090000', '20261223T100000', `RECURRENCE-ID${paris}20261222T090000`)]],
  ['déplacé de demain à ce jour', 1, [
    rdv('20261209T090000', '20261209T100000', 'RRULE:FREQ=WEEKLY'),
    rdv('20261222T090000', '20261222T100000', `RECURRENCE-ID${paris}20261223T090000`)]],
  ['déplacé d\'il y a trois jours à ce jour', 1, [
    rdv('20261205T090000', '20261205T100000', 'RRULE:FREQ=WEEKLY'),
    rdv('20261222T090000', '20261222T100000', `RECURRENCE-ID${paris}20261219T090000`)]],
  ['une occurrence renommée, sans doublon', 1, [
    rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY'),
    rdv('20261222T090000', '20261222T100000', `RECURRENCE-ID${paris}20261222T090000`)]],
  ['une occurrence annulée', 0, [
    rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY'),
    rdv('20261222T090000', '20261222T100000', `RECURRENCE-ID${paris}20261222T090000`, 'STATUS:CANCELLED')]],
  ['fini à minuit pile la veille au soir', 0, [rdv('20261221T220000', '20261222T000000')]],
  ['à cheval sur minuit', 1, [rdv('20261221T220000', '20261222T003000')]],
  ['durée nulle à minuit', 1, [rdv('20261222T000000', '20261222T000000')]],
  ['chaque jour à 0 h 30, veille exclue', 1, [rdv('20261201T003000', '20261201T010000', 'RRULE:FREQ=DAILY', `EXDATE${paris}20261221T003000`)]],
  ['journée répétée, ce jour exclu', 0, [['DTSTART;VALUE=DATE:20261201', 'RRULE:FREQ=DAILY', 'EXDATE;VALUE=DATE:20261222', 'SUMMARY:x']]],
  ['série horaire, ce jour exclu en date seule', 0, [rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY', 'EXDATE;VALUE=DATE:20261222')]],
  ['série horaire, ce jour déplacé en date seule, sans doublon', 1, [
    rdv('20261208T090000', '20261208T100000', 'RRULE:FREQ=WEEKLY'),
    rdv('20261222T110000', '20261222T120000', 'RECURRENCE-ID;VALUE=DATE:20261222')]],
  ['invité à deux dates sans la série', 1, ['15', '22'].map((j) =>
    rdv(`202612${j}T090000`, `202612${j}T100000`, `RECURRENCE-ID${paris}202612${j}T090000`))],
  ['passage à l\'heure d\'été, rendez-vous de la veille à 23 h', 0, [rdv('20270327T230000', '20270327T233000')], '2027-03-28'],
  ['passage à l\'heure d\'été, 23 h 30 le jour même', 1, [rdv('20270328T233000', '20270328T235900')], '2027-03-28'],
  ['passage à l\'heure d\'hiver, rendez-vous à 0 h', 1, [rdv('20271031T000000', '20271031T003000')], '2027-10-31'],
  ['passage à l\'heure d\'hiver, 23 h 30 le jour même', 1, [rdv('20271031T233000', '20271031T235900')], '2027-10-31'],
  ['passage à l\'heure d\'hiver, 0 h le lendemain', 0, [rdv('20271101T000000', '20271101T003000')], '2027-10-31'],
  ['chaque semaine, à travers le changement d\'heure', 1, [rdv('20271018T090000', '20271018T100000', 'RRULE:FREQ=WEEKLY')], '2027-11-01']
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
