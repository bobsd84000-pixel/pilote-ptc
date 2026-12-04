// Pilote : résumé du jour (priorités, agenda, relances) via Programmatic Tool Calling.
// Claude écrit un script qui appelle les outils Google dans le sandbox d'Anthropic.
// Les résultats bruts restent dans le sandbox : seul le JSON final revient dans le contexte.

import { timingSafeEqual } from 'node:crypto';

const API = 'https://api.anthropic.com/v1/messages';
const MODELE = process.env.PILOTE_MODELE || 'claude-sonnet-5-5';
const CE = 'code_execution_20260120';
const MAX_TOURS = 15;

const SYSTEME = `Tu prépares le Pilote du jour de Tarik. Écris un seul script qui appelle les outils, filtre et trie dans le code, puis affiche seulement le JSON final :
{"priorites":[{"titre":"","pourquoi":""}],"agenda":[{"heure":"","titre":"","lieu":""}],"relances":[{"a":"","sujet":"","envoye_le":"","jours":0}]}
Relance = mail envoyé par Tarik il y a plus de 3 jours, sans réponse dans le fil. 5 priorités max. Réponds ensuite avec ce JSON seul, en français.`;

const OUTILS = [
  { type: CE, name: 'code_execution' },
  {
    name: 'agenda_du_jour',
    description: 'Événements Google Agenda pour une date AAAA-MM-JJ (fuseau Europe/Paris). Renvoie [{heure, fin, titre, lieu}].',
    input_schema: { type: 'object', properties: { date: { type: 'string' } }, required: ['date'] },
    allowed_callers: [CE]
  },
  {
    name: 'chercher_mails',
    description: "Recherche Gmail (syntaxe Gmail, ex. 'in:sent newer_than:14d'). Renvoie [{id, fil, de, a, sujet, date, extrait}], 20 max.",
    input_schema: {
      type: 'object',
      properties: { requete: { type: 'string' }, max: { type: 'integer' } },
      required: ['requete']
    },
    allowed_callers: [CE]
  },
  {
    name: 'lire_fil',
    description: 'Fil Gmail par son id. Renvoie {nb_messages, dernier_de, derniere_date}.',
    input_schema: { type: 'object', properties: { fil: { type: 'string' } }, required: ['fil'] },
    allowed_callers: [CE]
  }
];

// ---------- Google ----------

async function jetonGoogle() {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  if (!r.ok) throw new Error('Connexion Google refusée (' + r.status + ')');
  return (await r.json()).access_token;
}

async function google(jeton, url) {
  const r = await fetch(url, { headers: { authorization: 'Bearer ' + jeton } });
  if (!r.ok) throw new Error('Google ' + r.status + ' sur ' + url.split('?')[0]);
  return r.json();
}

// Décalage horaire de Paris pour une date donnée, ex. "+01:00"
function decalage(date) {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Paris', timeZoneName: 'longOffset' })
    .formatToParts(new Date(date + 'T12:00:00Z'));
  return parts.find((p) => p.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
}

const heure = (d) => d.dateTime
  ? new Date(d.dateTime).toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })
  : 'journée';

const entete = (msg, nom) => (msg.payload?.headers || []).find((h) => h.name.toLowerCase() === nom)?.value || '';

const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';

async function executer(jeton, nom, entree) {
  if (nom === 'agenda_du_jour') {
    const z = decalage(entree.date);
    const q = new URLSearchParams({
      timeMin: `${entree.date}T00:00:00${z}`,
      timeMax: `${entree.date}T23:59:59${z}`,
      singleEvents: 'true',
      orderBy: 'startTime'
    });
    const j = await google(jeton, 'https://www.googleapis.com/calendar/v3/calendars/primary/events?' + q);
    return (j.items || []).map((e) => ({
      heure: heure(e.start), fin: heure(e.end), titre: e.summary || '(sans titre)', lieu: e.location || ''
    }));
  }

  if (nom === 'chercher_mails') {
    const max = Math.min(Math.max(entree.max || 10, 1), 20);
    const q = new URLSearchParams({ q: entree.requete, maxResults: String(max) });
    const liste = await google(jeton, `${GMAIL}/messages?${q}`);
    const champs = 'format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date';
    return Promise.all((liste.messages || []).map(async ({ id }) => {
      const m = await google(jeton, `${GMAIL}/messages/${id}?${champs}`);
      return {
        id, fil: m.threadId, de: entete(m, 'from'), a: entete(m, 'to'),
        sujet: entete(m, 'subject'), date: entete(m, 'date'), extrait: (m.snippet || '').slice(0, 160)
      };
    }));
  }

  if (nom === 'lire_fil') {
    // L'identifiant vient de l'IA : jamais collé tel quel dans l'adresse (injection de chemin).
    if (!/^[0-9a-f]{8,32}$/i.test(String(entree.fil))) throw new Error('Identifiant de fil invalide');
    const f = await google(jeton, `${GMAIL}/threads/${encodeURIComponent(entree.fil)}?format=metadata&metadataHeaders=From&metadataHeaders=Date`);
    const msgs = f.messages || [];
    const dernier = msgs[msgs.length - 1] || {};
    return { nb_messages: msgs.length, dernier_de: entete(dernier, 'from'), derniere_date: entete(dernier, 'date') };
  }

  throw new Error('Outil inconnu : ' + nom);
}

// ---------- Boucle Programmatic Tool Calling ----------

async function appelClaude(corps) {
  const r = await fetch(API, {
    method: 'POST',
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json'
    },
    body: JSON.stringify(corps)
  });
  const j = await r.json();
  if (!r.ok) throw new Error('Anthropic ' + r.status + ' : ' + (j.error?.message || 'erreur'));
  return j;
}

function lireJson(contenu) {
  const texte = contenu.filter((b) => b.type === 'text').map((b) => b.text).join('');
  const debut = texte.indexOf('{');
  const fin = texte.lastIndexOf('}');
  if (debut < 0 || fin < debut) throw new Error('Réponse sans JSON');
  return JSON.parse(texte.slice(debut, fin + 1));
}

export async function genererPilote(date) {
  const jeton = await jetonGoogle();
  const messages = [{ role: 'user', content: `Date du jour : ${date}. Prépare mon Pilote.` }];
  const conso = { entree: 0, sortie: 0 };
  let container;
  let appels = 0;

  for (let tour = 1; tour <= MAX_TOURS; tour++) {
    const rep = await appelClaude({
      model: MODELE,
      max_tokens: 4096,
      system: SYSTEME,
      tools: OUTILS, // même tableau d'outils à chaque requête
      messages,
      ...(container && { container }) // obligatoire tant que des appels sont en attente
    });
    if (rep.container) container = rep.container.id;
    conso.entree += rep.usage?.input_tokens || 0;
    conso.sortie += rep.usage?.output_tokens || 0;
    messages.push({ role: 'assistant', content: rep.content });

    if (rep.stop_reason !== 'tool_use') {
      return { pilote: lireJson(rep.content), tours: tour, appels_outils: appels, tokens: conso };
    }

    // Répondre à chaque appel en attente : le message ne contient que des tool_result.
    const enAttente = rep.content.filter((b) => b.type === 'tool_use');
    appels += enAttente.length;
    const resultats = await Promise.all(enAttente.map(async (b) => {
      try {
        return { type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(await executer(jeton, b.name, b.input)) };
      } catch (e) {
        return { type: 'tool_result', tool_use_id: b.id, content: e.message, is_error: true };
      }
    }));
    messages.push({ role: 'user', content: resultats });
  }
  throw new Error('Trop de tours, arrêt de sécurité');
}

// ---------- Route Vercel : GET /api/pilote ----------

// Clé : 20 caractères minimum, comparée en temps constant.
function cleValide(recue) {
  const attendue = process.env.PILOTE_CLE || '';
  if (attendue.length < 20) return false;
  const a = Buffer.from(String(recue || ''));
  const b = Buffer.from(attendue);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Résultat gardé 5 minutes : limite la facture si la route est appelée en boucle.
let cache = { date: '', t: 0, val: null };
const DUREE_CACHE = 5 * 60 * 1000;

export default async function handler(req, res) {
  if (!cleValide(req.headers['x-pilote-cle'])) {
    return res.status(401).json({ erreur: 'Clé Pilote manquante ou fausse' });
  }
  const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }); // AAAA-MM-JJ
  if (cache.val && cache.date === date && Date.now() - cache.t < DUREE_CACHE) {
    return res.status(200).json({ date, ...cache.val, en_cache: true });
  }
  try {
    const val = await genererPilote(date);
    cache = { date, t: Date.now(), val };
    res.status(200).json({ date, ...val });
  } catch (e) {
    res.status(500).json({ erreur: e.message });
  }
}
