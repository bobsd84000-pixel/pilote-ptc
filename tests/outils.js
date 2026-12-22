// Faux agenda et fausse IA : aucun test ne touche le réseau, l'agenda réel ou un service payant.
process.env.PILOTE_CLE = 'cle-de-test-pour-les-tests';
process.env.PILOTE_ICAL = 'https://calendar.google.com/faux';
process.env.GROQ_API_KEY = 'faux';

const P = ';TZID=Europe/Paris:';
export const rdv = (debut, fin, ...plus) => [`DTSTART${P}${debut}`, `DTEND${P}${fin}`, 'SUMMARY:Rdv', ...plus];
export const ical = (...evts) => 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n' + evts.map((l) =>
  `BEGIN:VEVENT\r\nUID:a\r\nDTSTAMP:20261201T000000Z\r\n${l.join('\r\n')}\r\nEND:VEVENT\r\n`).join('') + 'END:VCALENDAR\r\n';
export const paris = P;

export const aujourdhui = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
export const agendaDuJour = () => {
  const j = aujourdhui().replaceAll('-', '');
  return ical(rdv(j + 'T090000', j + 'T100000', 'LOCATION:Adresse privée'));
};

// Remplace fetch et compte les appels. agenda et ia : fonctions qui renvoient une Response.
export function simuler({ agenda = () => new Response(agendaDuJour()), ia }) {
  const vu = { agenda: 0, ia: 0, envoyeIA: '' };
  globalThis.fetch = async (url, options = {}) => {
    const hote = new URL(url).hostname;
    if (hote === 'calendar.google.com') { vu.agenda++; return agenda(options); }
    if (hote === 'api.groq.com') { vu.ia++; vu.envoyeIA += options.body; return ia(options); }
    throw new Error('Appel réseau interdit en test : ' + hote);
  };
  return vu;
}

// Charge une route neuve (mémoire vide), renvoie une fonction d'appel.
let n = 0;
export async function route() {
  const { default: handler } = await import(`../api/pilote.js?test=${n++}`);
  return async ({ cle = process.env.PILOTE_CLE, query = {} } = {}) => {
    const r = { entetes: {} };
    const res = {
      setHeader(k, v) { r.entetes[k.toLowerCase()] = v; return res; },
      status(s) { r.statut = s; return res; },
      json(c) { r.corps = c; return res; }
    };
    await handler({ method: 'GET', query, headers: cle === null ? {} : { 'x-pilote-cle': cle } }, res);
    return r;
  };
}
