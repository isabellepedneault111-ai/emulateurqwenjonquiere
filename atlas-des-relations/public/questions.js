// L'Atlas des relations — contenu du questionnaire
// Module partagé : utilisé par le navigateur ET par la fonction Netlify.

export const ECHELLES = {
  frequence: ["Jamais", "Rarement", "Parfois", "Souvent", "Toujours"],
  verite: ["Pas du tout", "Un peu", "Moyennement", "Beaucoup", "Tout à fait"],
  importance: ["Aucune", "Faible", "Moyenne", "Grande", "Essentielle"],
  evolution: { "-1": "Diminuer", "0": "Garder ainsi", "1": "Augmenter" },
};

export const SECTIONS = [
  {
    id: "A", ecran: 2, titre: "Le lien tel qu'il existe", echelle: "frequence",
    intro: "Décris ce qui se passe réellement entre vous, pas ce que tu voudrais.",
    items: [
      [1, "À quel point prenons-nous spontanément des initiatives pour être en contact ?"],
      [2, "À quel point sommes-nous présents l'un pour l'autre dans les moments importants ?"],
      [3, "Dans quelle mesure pouvons-nous être authentiques sans craindre le jugement ?"],
      [4, "À quel point nous intéressons-nous réellement à l'univers intérieur de l'autre ?"],
      [5, "Dans quelle mesure partageons-nous des expériences qui créent des souvenirs communs ?"],
      [6, "À quel point pouvons-nous compter l'un sur l'autre ?"],
      [7, "Dans quelle mesure nous accordons-nous une place réelle dans nos vies respectives ?"],
      [8, "À quel point nos interactions nous procurent-elles du bien-être, de la joie ou un sentiment d'appartenance ?"],
    ],
  },
  {
    id: "B", ecran: 2, titre: "La profondeur et la qualité du lien", echelle: "frequence",
    intro: "Ici, la profondeur : ce qu'on ose se dire, ce qu'on traverse ensemble.",
    items: [
      [9, "Jusqu'à quel point connaissons-nous les valeurs, les aspirations et les vulnérabilités de l'autre ?"],
      [10, "Pouvons-nous aborder des sujets inconfortables sans craindre de détériorer irrémédiablement notre relation ?"],
      [11, "Sommes-nous capables de traverser un désaccord et de retrouver notre complicité ?"],
      [12, "Avons-nous développé des formes d'intimité qui nous sont propres (codes, rituels, langage) ?"],
      [13, "Est-ce que je me sens considéré·e dans mes besoins, mes limites et mon individualité ?"],
      [14, "Notre relation comporte-t-elle une réciprocité réelle, plutôt qu'une dynamique où une personne porte l'essentiel du lien ?"],
    ],
  },
  {
    id: "C", ecran: 2, titre: "L'engagement concret", echelle: "frequence",
    intro: "Ces questions portent sur TES gestes à toi. Personne d'autre ne les verra un par un sans ton accord.",
    items: [
      [15, "Est-ce que je consacre volontairement du temps à cette relation ?"],
      [16, "Est-ce que je prends des initiatives sans attendre que l'autre fasse toujours le premier pas ?"],
      [17, "Est-ce que je tiens mes engagements envers cette personne ?"],
      [18, "Est-ce que je fais une place à cette personne dans mes décisions et mes projets ?"],
      [19, "Est-ce que je suis disposé·e à faire des ajustements personnels pour préserver et enrichir ce lien ?"],
      [20, "Est-ce que mes comportements témoignent de l'importance que j'accorde à cette personne ?"],
    ],
  },
  {
    id: "D", ecran: 3, titre: "La nature du lien et les sentiments", echelle: "verite",
    intro: "On entre dans le ressenti. Il n'y a aucune bonne réponse : seulement la tienne.",
    items: [
      [21, "Cette personne occupe une place émotionnelle importante dans ma vie."],
      [22, "Je ressens un attachement particulier qui distingue cette relation des autres."],
      [23, "Je ressens une forme d'attirance pour cette personne, peu importe sa nature."],
      [24, "Je ressens le désir de partager davantage de dimensions de ma vie avec cette personne."],
      [25, "Je ressens une forme de manque lorsque nous sommes éloignés."],
      [26, "Je souhaite que cette relation évolue, plutôt qu'elle conserve son caractère actuel."],
    ],
  },
  {
    id: "E", ecran: 3, titre: "La projection et les possibilités", echelle: "verite",
    intro: "Le POSSIBLE : ce que tu es réellement prêt·e à construire, pas seulement ce que tu souhaites.",
    items: [
      [27, "Je peux imaginer cette personne occupant une place importante dans ma vie à long terme."],
      [28, "J'aimerais partager davantage de quotidien avec cette personne."],
      [29, "Je serais disposé·e à définir plus clairement la nature de notre relation."],
      [30, "Je souhaite construire des projets communs avec cette personne."],
      [31, "Je suis réellement disponible pour faire évoluer cette relation."],
      [32, "Je serais prêt·e à assumer les responsabilités qui viendraient avec cette évolution."],
    ],
  },
];

export const ITEM_TEXTE = Object.fromEntries(SECTIONS.flatMap((s) => s.items.map(([n, t]) => ["q" + n, t])));

// Dimensions relationnelles : quels items les nourrissent
export const DIMENSIONS = [
  { id: "confiance", label: "Confiance", items: [3, 6, 10, 13] },
  { id: "complicite", label: "Complicité", items: [4, 5, 8, 12] },
  { id: "profondeur", label: "Profondeur", items: [9, 10, 11, 12] },
  { id: "disponibilite", label: "Disponibilité", items: [2, 7, 15] },
  { id: "reciprocite", label: "Réciprocité", items: [1, 14, 16] },
  { id: "engagement", label: "Engagement", items: [15, 16, 17, 18, 19, 20] },
  { id: "attachement", label: "Attachement", items: [21, 22, 24, 25] },
  { id: "projection", label: "Projection", items: [27, 28, 30, 31, 32] },
  { id: "vision", label: "Vision commune", items: [] },
  { id: "clarte", label: "Clarté du lien", items: [29] },
];

export const NATURE_ACTUELLE = [
  { id: "connaissance", label: "Connaissance", famille: "Indéfinie" },
  { id: "amitie", label: "Amitié", famille: "Amitié" },
  { id: "amitie_proche", label: "Amitié proche ou privilégiée", famille: "Amitié" },
  { id: "affective_intime", label: "Relation affective intime", famille: "Affectivement intime" },
  { id: "amoureuse", label: "Relation amoureuse", famille: "Amoureuse" },
  { id: "familiale", label: "Relation familiale", famille: "Familiale" },
  { id: "fraternelle", label: "Lien fraternel / famille choisie", famille: "Fraternelle" },
  { id: "complice", label: "Complicité créative ou d'aventure", famille: "Complice" },
  { id: "partenariat", label: "Partenariat / collaboration", famille: "Professionnelle" },
  { id: "hybride", label: "Relation hybride ou indéfinie", famille: "Hybride" },
  { id: "autre", label: "Autre / difficile à définir", famille: "Indéfinie" },
];

// direction : grande famille de destination ; intensite : ampleur de la transformation souhaitée
export const NATURE_SOUHAITEE = [
  { id: "preserver", label: "Préserver exactement notre relation actuelle", direction: "stabilite", intensite: 0 },
  { id: "approfondir_amitie", label: "Approfondir notre amitié", direction: "amitie", intensite: 1 },
  { id: "affective", label: "Développer une relation affective plus intime", direction: "affectif", intensite: 2 },
  { id: "explorer_amour", label: "Explorer une attirance ou une dimension amoureuse", direction: "amoureux", intensite: 3 },
  { id: "amour_stable", label: "Construire une relation amoureuse stable", direction: "amoureux", intensite: 4 },
  { id: "partenariat_vie", label: "Développer un partenariat de vie ou familial", direction: "amoureux", intensite: 4 },
  { id: "projets", label: "Créer un partenariat de projets ou de collaboration", direction: "collaboration", intensite: 2 },
  { id: "distance", label: "Prendre davantage de distance", direction: "distance", intensite: 2 },
  { id: "naturel", label: "Laisser notre relation évoluer naturellement", direction: "stabilite", intensite: 1 },
  { id: "ne_sais_pas", label: "Je ne sais pas encore", direction: "inconnu", intensite: 1 },
  { id: "autre", label: "Je souhaite autre chose", direction: "inconnu", intensite: 1 },
];

export const DISPONIBILITE = [
  { v: 4, label: "Je suis prêt·e à explorer cette possibilité" },
  { v: 3, label: "Je suis intéressé·e, mais j'ai des réserves" },
  { v: 2, label: "Je suis indécis·e" },
  { v: 1, label: "Je ne suis pas disponible actuellement" },
  { v: 0, label: "Je ne souhaite pas cette évolution" },
];

export const ATTIRANCES = [
  { id: "intellectuelle", label: "Intellectuelle", jeune: true },
  { id: "emotionnelle", label: "Émotionnelle", jeune: true },
  { id: "romantique", label: "Romantique", jeune: true },
  { id: "physique", label: "Physique", jeune: false },
];

// Questions conditionnelles : n'apparaissent que si pertinentes
export const CONDITIONNELLES = [
  {
    id: "exclusivite", quand: "amoureux", adulte: true,
    texte: "Si la relation devenait amoureuse, quelle place aurait l'exclusivité pour moi ?",
    options: ["Essentielle", "À discuter ensemble", "Pas nécessaire", "Je ne sais pas"],
  },
  {
    id: "intimite", quand: "amoureux", adulte: true,
    texte: "Quel rythme me conviendrait pour une éventuelle intimité physique ?",
    options: ["Lentement, pas à pas", "Selon ce qui se présente", "Je ne la souhaite pas", "Je ne sais pas"],
  },
  {
    id: "famille", quand: "amoureux", adulte: true,
    texte: "Un projet de vie commune ou familiale (cohabitation, enfants) est-il envisageable pour moi ?",
    options: ["Souhaité", "Ouvert, sans plus", "Non", "Je ne sais pas"],
  },
  {
    id: "rythme", quand: "amoureux", adulte: false,
    texte: "À quel rythme aimerais-je qu'une éventuelle évolution se fasse ?",
    options: ["Très progressivement", "À un rythme naturel", "Rapidement", "Je ne sais pas"],
  },
  {
    id: "roles", quand: "collaboration", adulte: false,
    texte: "Dans un projet commun, comment devraient se partager les rôles et les décisions ?",
    options: ["À parts égales", "Selon nos forces", "Une personne mène", "Je ne sais pas"],
  },
  {
    id: "amitie_exclusive", quand: "amitie", adulte: false,
    texte: "Est-ce important pour moi d'occuper une place privilégiée (prioritaire) dans sa vie amicale ?",
    options: ["Oui, beaucoup", "Un peu", "Non", "Je ne sais pas"],
  },
];

// Leviers du laboratoire de transformation
export const LEVIERS = {
  ajouter: [
    ["temps", "Du temps partagé"], ["conversations", "Des conversations profondes"],
    ["initiatives", "Des initiatives de ma part"], ["projets", "Des projets communs"],
    ["tendresse", "De la tendresse et de l'attention"], ["clarte", "Une conversation explicite sur nos attentes"],
    ["jeu", "De l'humour, du jeu, de l'aventure"],
  ],
  retirer: [
    ["non_dits", "Les non-dits"], ["implicites", "Les attentes implicites"],
    ["ambiguite", "L'ambiguïté sur ce que nous sommes"], ["blessures", "Les comportements qui blessent"],
    ["desequilibre", "Le déséquilibre des efforts"], ["jalousie", "La jalousie ou la comparaison"],
  ],
  modifier: [
    ["frequence", "La fréquence des contacts"], ["communication", "Nos modes de communication"],
    ["limites", "Nos limites et nos frontières"], ["responsabilites", "Le partage des responsabilités"],
    ["conflits", "Notre façon de gérer les désaccords"],
  ],
  preserver: [
    ["complicite", "Notre complicité"], ["liberte", "Notre liberté et notre autonomie"],
    ["confiance", "Notre confiance"], ["humour", "Notre humour"],
    ["rituels", "Nos rituels et nos habitudes"], ["amitie", "Notre amitié, quoi qu'il arrive"],
  ],
};

// Bloc sécurité : PRIVÉ. Ne quitte jamais l'appareil de la personne.
export const SECURITE = [
  { id: "s1", texte: "Je me sens en sécurité, physiquement et émotionnellement, avec cette personne.", sens: 1 },
  { id: "s2", texte: "Je me sens libre de dire non sans craindre les conséquences.", sens: 1 },
  { id: "s3", texte: "Il m'arrive de modifier mon comportement par peur de sa réaction.", sens: -1 },
  { id: "s4", texte: "Cette personne contrôle ou surveille mes fréquentations, mon téléphone ou mon argent.", sens: -1 },
  { id: "s5", texte: "Je me sens poussé·e à faire évoluer la relation plus vite que je le souhaite.", sens: -1 },
];

export const RESSOURCES = [
  { nom: "SOS violence conjugale (24/7, confidentiel)", tel: "1 800 363-9010", web: "https://sosviolenceconjugale.ca" },
  { nom: "Tel-jeunes (jeunes, 24/7)", tel: "1 800 263-2266 · texto 514 600-1002", web: "https://www.teljeunes.com" },
  { nom: "Info-Social 811, option 2", tel: "811", web: "https://www.quebec.ca/sante/trouver-une-ressource/info-social-811" },
  { nom: "Urgence", tel: "911", web: "" },
];
