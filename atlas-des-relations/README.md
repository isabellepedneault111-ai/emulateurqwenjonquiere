# L'Atlas des relations

Explorer le lien. Comprendre sa nature. Mesurer son engagement. Cartographier ses possibilités.

Questionnaire rempli à deux, séparément, puis mis en commun (avec le consentement des deux) dans un rapport relationnel : portrait, engagement, dimensions, convergence des intentions, potentiel ≠ désir, forces, défis, signaux d'alerte, leviers, scénarios, laboratoire de transformation et cartes de conversation.

## Déployer sur Netlify
1. Nouveau site à partir de ce dépôt GitHub.
2. **Base directory** : `atlas-des-relations` (le reste est lu dans `netlify.toml`).
3. Netlify Blobs est activé automatiquement : aucune clé à configurer.

## Développer localement
```
npm install
npm run dev   # http://localhost:8888 (stockage simulé en mémoire)
npm test
```

## Vie privée
- Le bloc « sécurité » et le texte « histoire du lien » ne quittent jamais l'appareil.
- Le rapport est calculé côté serveur : personne ne reçoit les réponses brutes de l'autre.
- Rapport accessible seulement si les deux personnes consentent ; consentement révocable ; atlas effaçable ; effacement automatique après 6 mois.
- Mode sans serveur : échange de codes, rien n'est stocké en ligne.
