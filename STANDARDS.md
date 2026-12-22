# Standards de Pilote

Validés par Tarik le 22/12/2026. Tout changement doit les respecter. Vérification : `npm test`, sauf mention contraire.

## Qualité

| N° | Exigence | Vérification |
|---|---|---|
| Q1 | L'agenda du jour est juste : répétitions, déplacements, minuit, changement d'heure | `tests/agenda.test.js` |
| Q2 | Une panne est annoncée, jamais affichée comme un agenda vide | `tests/pannes.test.js` |
| Q3 | Clé, agenda, panne d'agenda et panne d'IA sont testés | `tests/` |
| Q4 | Le modèle IA est encore actif | console.groq.com/docs/deprecations |
| Q5 | Contraste du bouton : 4,5 minimum, en clair et en sombre | Calcul WCAG sur `--accent` et blanc |

## Sécurité

| N° | Exigence | Vérification |
|---|---|---|
| S1 | Sans la bonne clé, le serveur refuse tout | `tests/cle.test.js` |
| S2 | Les lieux ne partent jamais à l'IA | `tests/priorites.test.js` |
| S3 | Aucun secret dans le code, l'écran ou les journaux | `tests/pannes.test.js`, relecture |
| S4 | Aucune faille connue dans les dépendances | `npm audit` |
| S5 | Toute réponse de l'API porte `Cache-Control: no-store` | `tests/` |

## Vitesse

| N° | Exigence | Vérification |
|---|---|---|
| V1 | L'agenda s'affiche sans attendre l'IA | API : `tests/priorites.test.js`. Page : à regarder à l'écran, aucun test automatique |
| V2 | Un seul appel IA par calcul | `tests/priorites.test.js` |
| V3 | Zéro appel IA si l'agenda est en panne | `tests/pannes.test.js` |
| V4 | 3 000 rendez-vous lus en 110 ms environ, sur la machine de mesure du 22/12/2026 | Mesure à refaire si la lecture change |
