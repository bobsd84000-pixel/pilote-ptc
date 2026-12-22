# Pilote · agenda et priorités du jour

`GET /api/pilote?partie=agenda` renvoie l'agenda du jour, sans IA.
`GET /api/pilote` renvoie l'agenda et les priorités. Les relances restent vides pour l'instant (pas de Gmail).

L'agenda est lu et trié par le serveur. Groq reçoit la date, les heures et les titres, jamais les lieux, et propose 5 priorités au plus. Si Groq tombe, l'agenda reste affiché.

## Fichiers

| Fichier | Rôle |
|---|---|
| `api/pilote.js` | Lecture de l'agenda (iCal), puis un appel Groq pour les priorités |
| `index.html` | Page iPhone : clé Pilote, bouton, résultat |
| `vercel.json` | Fonction limitée à 60 s |
| `tests/` | Tests sans réseau : `npm test` |
| `STANDARDS.md` | Niveau exigé et façon de le vérifier |
| `.vercelignore` | Fichiers gardés hors de la mise en ligne |

Une seule dépendance : `node-ical` (récurrences, exceptions, heure d'été).

## Variables Vercel (Settings → Environment Variables)

| Nom | Valeur |
|---|---|
| `GROQ_API_KEY` | Ta clé Groq (console.groq.com) |
| `PILOTE_ICAL` | Adresse secrète iCal de ton Google Agenda (voir plus bas) |
| `PILOTE_CLE` | Un mot de passe de 20 caractères minimum (sinon la route refuse tout), demandé par la page |
| `PILOTE_MODELE` | Facultatif, `openai/gpt-oss-120b` par défaut. Le modèle doit accepter `reasoning_effort` |

## Adresse iCal (depuis Safari)

Google Agenda (version ordinateur du site) → roue dentée → Paramètres → ton agenda → **Intégrer l'agenda** → **Adresse secrète au format iCal**. Elle commence par `https://calendar.google.com/`.

Cette adresse donne accès à tout ton agenda : ne la partage pas, ne la colle jamais dans le code ni dans GitHub. Si elle fuit, « Réinitialiser » dans le même écran l'annule.

Lecture seule : le process ne peut rien modifier dans ton agenda.

## Déploiement

1. Repo GitHub `pilote-ptc` (compte bobsd84000-pixel), envoi des fichiers sur la branche `develop`.
2. Vercel, équipe Bob D → projet `pilote-ptc` → ajouter les variables → déployer.
3. Ouvrir l'URL, entrer la clé Pilote, toucher « Voir ma journée ».

## Brancher sur la page Pilote

```js
const r = await fetch('/api/pilote', { headers: { 'x-pilote-cle': CLE } });
const { pilote, erreur_ia } = await r.json(); // pilote.priorites, pilote.agenda, pilote.relances
```

La page doit être sur le même site que l'API : un autre domaine est bloqué par le navigateur.

## Limites

- Les relances Gmail ont besoin de Google OAuth (carte bancaire demandée) : retirées. La version avec Gmail est dans l'historique Git (commit `466def8`).
- Google met à jour l'adresse iCal avec un retard : un rendez-vous tout juste créé peut mettre quelques minutes à apparaître.
- Les dates ajoutées à la main dans une série par certains agendas (`RDATE`) ne sont pas lues.
- `PILOTE_CLE` : la coller sans espace ni retour à la ligne, sinon la bonne clé est refusée.
- Délais maximum : 10 s pour l'agenda, 20 s pour Groq.
- Les priorités sont gardées 5 minutes en mémoire tant que l'agenda ne change pas, pour épargner le quota Groq.
- Groq retire parfois un modèle : voir console.groq.com/docs/deprecations.
