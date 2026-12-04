# Pilote · process Programmatic Tool Calling

`GET /api/pilote` renvoie le Pilote du jour en JSON : priorités, agenda, relances.

Claude écrit un seul script qui appelle Google Agenda et Gmail dans le sandbox d'Anthropic. Les mails bruts restent dans le sandbox : seul le JSON final revient au modèle.

## Fichiers

| Fichier | Rôle |
|---|---|
| `api/pilote.js` | Boucle PTC + 3 outils : `agenda_du_jour`, `chercher_mails`, `lire_fil` |
| `index.html` | Page de test (iPhone) : clé Pilote, bouton, résultat |
| `vercel.json` | Fonction limitée à 60 s |

Aucune dépendance npm.

## Variables Vercel (Settings → Environment Variables)

| Nom | Valeur |
|---|---|
| `ANTHROPIC_API_KEY` | Ta clé Anthropic |
| `GOOGLE_CLIENT_ID` | ID client OAuth Google |
| `GOOGLE_CLIENT_SECRET` | Secret client OAuth Google |
| `GOOGLE_REFRESH_TOKEN` | Jeton de rafraîchissement (voir plus bas) |
| `PILOTE_CLE` | Un mot de passe de 20 caractères minimum (sinon la route refuse tout), demandé par la page de test |
| `PILOTE_MODELE` | Facultatif, `claude-sonnet-5-5` par défaut |

## Jeton Google (depuis Safari)

1. console.cloud.google.com → nouveau projet → activer **Gmail API** et **Google Calendar API**.
2. Identifiants → ID client OAuth → type « Application Web » → URI de redirection : `https://developers.google.com/oauthplayground`.
3. Écran de consentement : ajoute ton adresse Gmail comme utilisateur test.
4. developers.google.com/oauthplayground → roue dentée → « Use your own OAuth credentials » → colle l'ID et le secret.
5. Scopes : `https://www.googleapis.com/auth/gmail.readonly` et `https://www.googleapis.com/auth/calendar.readonly` → Authorize → Exchange → copie le **refresh token**.

Lecture seule : le process ne peut ni envoyer, ni supprimer, ni modifier.

## Déploiement

1. Repo GitHub `pilote-ptc` (compte bobsd84000-pixel), envoi des fichiers sur la branche `develop`.
2. Vercel, équipe Bob D → importer le repo → ajouter les variables → déployer.
3. Ouvrir l'URL, entrer la clé Pilote, toucher « Générer ».

## Brancher sur la page Pilote

```js
const r = await fetch('https://TON-PROJET.vercel.app/api/pilote', { headers: { 'x-pilote-cle': CLE } });
const { pilote } = await r.json(); // pilote.priorites, pilote.agenda, pilote.relances
```

## Limites

- Les outils MCP (connecteurs Gmail de Claude) ne sont pas appelables depuis le code : d'où les appels Google directs.
- Un appel d'outil en attente expire après environ 4 minutes.
- Le sandbox de code est facturé en plus des tokens.
