# Pilote · process Groq (function calling)

`GET /api/pilote` renvoie le Pilote du jour en JSON : priorités et agenda. Les relances restent vides pour l'instant (pas de Gmail).

Le modèle Groq appelle l'outil `agenda_du_jour`, exécuté par l'application (lecture de l'agenda). Seul le JSON final sort.

## Fichiers

| Fichier | Rôle |
|---|---|
| `api/pilote.js` | Boucle function calling Groq + outil `agenda_du_jour` (lecture iCal) |
| `index.html` | Page de test (iPhone) : clé Pilote, bouton, résultat |
| `vercel.json` | Fonction limitée à 60 s |

Une seule dépendance : `node-ical` (récurrences, exceptions, heure d'été).

## Variables Vercel (Settings → Environment Variables)

| Nom | Valeur |
|---|---|
| `GROQ_API_KEY` | Ta clé Groq (console.groq.com) |
| `PILOTE_ICAL` | Adresse secrète iCal de ton Google Agenda (voir plus bas) |
| `PILOTE_CLE` | Un mot de passe de 20 caractères minimum (sinon la route refuse tout), demandé par la page de test |
| `PILOTE_MODELE` | Facultatif, `llama-3.3-70b-versatile` par défaut |

## Adresse iCal (depuis Safari)

Google Agenda (version ordinateur du site) → roue dentée → Paramètres → ton agenda → **Intégrer l'agenda** → **Adresse secrète au format iCal**. Elle commence par `https://calendar.google.com/`.

Cette adresse donne accès à tout ton agenda : ne la partage pas, ne la colle jamais dans le code ni dans GitHub. Si elle fuit, « Réinitialiser » dans le même écran l'annule.

Lecture seule : le process ne peut rien modifier dans ton agenda.

## Déploiement

1. Repo GitHub `pilote-ptc` (compte bobsd84000-pixel), envoi des fichiers sur la branche `develop`.
2. Vercel, équipe Bob D → projet `pilote-ptc` → ajouter les variables → déployer.
3. Ouvrir l'URL, entrer la clé Pilote, toucher « Générer ».

## Brancher sur la page Pilote

```js
const r = await fetch('https://TON-PROJET.vercel.app/api/pilote', { headers: { 'x-pilote-cle': CLE } });
const { pilote } = await r.json(); // pilote.priorites, pilote.agenda, pilote.relances
```

## Limites

- Les relances Gmail ont besoin de Google OAuth (carte bancaire demandée) : retirées. La version avec Gmail est dans l'historique Git (commit `466def8`).
- Google met à jour l'adresse iCal avec un retard : un rendez-vous tout juste créé peut mettre quelques minutes à apparaître.
- Un appel d'outil en attente expire après environ 4 minutes.
- Le sandbox de code est facturé en plus des tokens.
- Le résultat est gardé 5 minutes en mémoire pour limiter la facture.
