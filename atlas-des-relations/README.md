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

## Notre fil : rendez-vous d'écriture protégés
Après l'atlas, le lien continue dans « Notre fil » :
- **Lettres scellées** : 1 à 3 questions choisies (banque thématique, suggestions tirées du rapport ou question personnelle). Les réponses ne sont révélées que lorsque les deux ont écrit, puis elles se figent.
- **Notre boucle** : chacun écrit sa moitié (je perçois / je ressens / alors je / j'ai besoin). L'app assemble le cercle, puis chacun écrit son point de sortie.
- **Le pouls** : sécurité, engagement perçu, crainte de perte, liberté d'être soi (0 à 10). Graphique dans le temps et lecture croisée quand les peurs se répondent.
- **Petit mot** : message direct, non scellé.
- **Reflet** : après la révélation, on écrit d'abord ce qu'on a compris.
- **Rythme** : prochain rendez-vous partagé, ajout à l'agenda (.ics avec récurrence et rappel).

Le scellé est appliqué par le serveur : un texte non révélé n'est jamais transmis au navigateur de l'autre.
