// L'Atlas des relations — moteur d'analyse
// Fonctions pures. Aucune donnée n'est envoyée ailleurs : ce module est exécuté
// soit dans la fonction Netlify (mode en ligne), soit dans le navigateur (mode sans serveur).

import {
  SECTIONS, DIMENSIONS, NATURE_ACTUELLE, NATURE_SOUHAITEE, DISPONIBILITE,
  CONDITIONNELLES, LEVIERS, ITEM_TEXTE, SECURITE,
} from "./questions.js";

const TOUS_ITEMS = SECTIONS.flatMap((s) => s.items.map(([n]) => n));
const r = (x) => Math.round(x);
const moy = (arr) => {
  const ok = arr.filter((x) => typeof x === "number" && !Number.isNaN(x));
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
};
const clamp = (x, a = 0, b = 100) => Math.max(a, Math.min(b, x));
const v = (ans, n) => {
  const it = ans.items?.["q" + n];
  return it && typeof it.v === "number" ? it.v : null;
};
const imp = (ans, n) => {
  const it = ans.items?.["q" + n];
  return it && typeof it.i === "number" ? it.i : null;
};
const evo = (ans, n) => ans.items?.["q" + n]?.e ?? null;

export const souhait = (id) => NATURE_SOUHAITEE.find((x) => x.id === id) || NATURE_SOUHAITEE.find((x) => x.id === "ne_sais_pas");
export const actuelle = (id) => NATURE_ACTUELLE.find((x) => x.id === id) || NATURE_ACTUELLE.find((x) => x.id === "autre");
export const dispoLabel = (d) => (DISPONIBILITE.find((x) => x.v === d) || { label: "Non précisée" }).label;

export function niveau(score) {
  if (score == null) return "Inconnu";
  if (score >= 75) return "Élevé";
  if (score >= 55) return "Modéré";
  if (score >= 35) return "Fragile";
  return "Faible";
}

// ---------- Profil individuel ----------
export function profil(ans) {
  const dims = {};
  for (const d of DIMENSIONS) {
    if (!d.items.length) continue;
    const m = moy(d.items.map((n) => v(ans, n)));
    dims[d.id] = m == null ? null : m * 25;
  }
  const dispo = typeof ans.nature?.dispo === "number" ? ans.nature.dispo : null;
  const s = souhait(ans.nature?.souhaitee);
  const comportemental = moy([15, 16, 17, 18, 19, 20].map((n) => v(ans, n)));
  const intentionnel = moy([dispo, v(ans, 29), v(ans, 31), v(ans, 32)]);
  const vecu = moy(TOUS_ITEMS.filter((n) => n <= 20).map((n) => v(ans, n)));
  const desire = moy([
    moy(TOUS_ITEMS.filter((n) => n <= 20).map((n) => imp(ans, n))),
    moy([24, 26, 28].map((n) => v(ans, n))),
    s.intensite,
  ]);
  const possible = moy([dispo, v(ans, 31), v(ans, 32), v(ans, 19)]);

  // besoins non comblés : important pour moi, peu vécu
  const besoins = TOUS_ITEMS.filter((n) => n <= 20)
    .filter((n) => imp(ans, n) >= 3 && v(ans, n) != null && v(ans, n) <= 1)
    .map((n) => ({ q: n, texte: ITEM_TEXTE["q" + n] }));
  const inconnues = TOUS_ITEMS.filter((n) => ans.items?.["q" + n] && ans.items["q" + n].v == null && ans.items["q" + n].inconnu);
  const augmenter = TOUS_ITEMS.filter((n) => evo(ans, n) === 1);
  const diminuer = TOUS_ITEMS.filter((n) => evo(ans, n) === -1);

  return {
    dims,
    dispo,
    souhait: s,
    actuelle: actuelle(ans.nature?.actuelle),
    comportemental: comportemental == null ? null : comportemental * 25,
    intentionnel: intentionnel == null ? null : intentionnel * 25,
    triangle: {
      vecu: vecu == null ? null : r(vecu * 25),
      desire: desire == null ? null : r(desire * 25),
      possible: possible == null ? null : r(possible * 25),
    },
    besoins, inconnues, augmenter, diminuer,
    attirance: ans.nature?.attirance || {},
  };
}

// ---------- Miroir privé (sécurité) : n'est JAMAIS calculé côté serveur ----------
export function miroirPrive(ans) {
  const sec = ans.securite || {};
  const signaux = [];
  for (const q of SECURITE) {
    const val = sec[q.id];
    if (typeof val !== "number") continue;
    if ((q.sens === 1 && val <= 1) || (q.sens === -1 && val >= 3)) signaux.push(q.texte);
  }
  const p = profil(ans);
  const t = p.triangle;
  const lectures = [];
  if (t.vecu != null && t.desire != null) {
    const ecart = t.desire - t.vecu;
    if (ecart >= 25) lectures.push("Tu désires nettement plus que ce que tu vis actuellement dans ce lien. Ce n'est pas un problème en soi : c'est une information précieuse sur ce qui t'appelle.");
    else if (ecart <= -20) lectures.push("Tu vis déjà plus que ce que tu dis désirer. Prends le temps de te demander si ce lien te convient tel qu'il est, ou s'il prend plus de place que tu ne le souhaites.");
    else lectures.push("Ce que tu vis et ce que tu désires sont assez proches : le lien semble aligné avec tes besoins actuels.");
  }
  if (t.desire != null && t.possible != null) {
    const e2 = t.desire - t.possible;
    if (e2 >= 25) lectures.push("Ton désir dépasse ce que tu te sens prêt·e à construire en ce moment. Qu'est-ce qui te retient ? La réponse t'appartient, et elle mérite d'être respectée.");
    else if (e2 <= -25) lectures.push("Tu te sens plus disponible que désireux·se : tu pourrais donner beaucoup à ce lien. Assure-toi que ce soit par choix et non par obligation.");
  }
  if (p.besoins.length >= 3) lectures.push(`${p.besoins.length} éléments très importants pour toi sont peu présents dans la relation. Lequel aimerais-tu nommer en premier ?`);
  return { signaux, lectures, triangle: t, besoins: p.besoins };
}

// ---------- Compatibilités ----------
const PAIRES_PROCHES = [
  ["amitie", "stabilite"], ["amitie", "affectif"], ["affectif", "amoureux"],
  ["stabilite", "affectif"], ["collaboration", "amitie"], ["collaboration", "stabilite"],
];
function compatDirections(d1, d2) {
  if (d1 === d2) return d1 === "inconnu" ? 50 : 100;
  if (d1 === "inconnu" || d2 === "inconnu") return 50;
  if (d1 === "distance" || d2 === "distance") return 10;
  if (PAIRES_PROCHES.some(([x, y]) => (x === d1 && y === d2) || (x === d2 && y === d1))) return 60;
  if ((d1 === "amoureux" && ["amitie", "stabilite"].includes(d2)) || (d2 === "amoureux" && ["amitie", "stabilite"].includes(d1))) return 25;
  return 35;
}

function precisionPerception(devine, reel) {
  if (!devine) return null;
  if (devine === "ne_sais_pas") return 40;
  if (devine === reel) return 100;
  if (souhait(devine).direction === souhait(reel).direction) return 70;
  return 20;
}

const NOMS_DIRECTION = {
  stabilite: "préserver le lien tel qu'il est", amitie: "approfondir l'amitié", affectif: "développer une intimité affective",
  amoureux: "une dimension amoureuse", collaboration: "un partenariat de projets", distance: "prendre de la distance", inconnu: "une destination encore floue",
};

// ---------- Analyse à deux ----------
export function analyser(A, B) {
  const pa = profil(A), pb = profil(B);
  const nA = A.prenom || "Personne A", nB = B.prenom || "Personne B";
  const jeune = A.mode === "jeune" || B.mode === "jeune";

  // --- Dimensions combinées
  const dims = {};
  for (const d of DIMENSIONS) {
    if (!d.items.length && d.id !== "vision") continue;
    if (d.id === "vision" || d.id === "clarte") continue;
    const a = pa.dims[d.id], b = pb.dims[d.id];
    dims[d.id] = { a, b, score: moy([a, b]), ecart: a != null && b != null ? Math.abs(a - b) : null };
  }
  // réciprocité : pénalisée par l'asymétrie d'engagement
  const ecartEng = pa.comportemental != null && pb.comportemental != null ? Math.abs(pa.comportemental - pb.comportemental) : 0;
  if (dims.reciprocite.score != null) dims.reciprocite.score = clamp(dims.reciprocite.score - ecartEng / 2);

  // vision commune
  const compat = compatDirections(pa.souhait.direction, pb.souhait.direction);
  const ecartProj = dims.projection.ecart ?? 30;
  const condComparees = [];
  for (const c of CONDITIONNELLES) {
    const ca = A.cond?.[c.id], cb = B.cond?.[c.id];
    if (ca == null || cb == null) continue;
    condComparees.push({ id: c.id, texte: c.texte, a: c.options[ca], b: c.options[cb], accord: ca === cb, inconnu: ca === 3 || cb === 3 });
  }
  const accordCond = condComparees.length ? (condComparees.filter((c) => c.accord).length / condComparees.length) * 100 : null;
  const vision = accordCond == null
    ? 0.7 * compat + 0.3 * (100 - ecartProj)
    : 0.55 * compat + 0.25 * (100 - ecartProj) + 0.2 * accordCond;
  dims.vision = { a: null, b: null, score: vision, ecart: null };

  // clarté du lien
  const memeNature = A.nature?.actuelle === B.nature?.actuelle ? 100 : pa.actuelle.famille === pb.actuelle.famille ? 70 : 30;
  const percA = precisionPerception(A.nature?.perception, B.nature?.souhaitee);
  const percB = precisionPerception(B.nature?.perception, A.nature?.souhaitee);
  const perc = moy([percA, percB]);
  const q29 = moy([v(A, 29), v(B, 29)]);
  const flou = [A, B].filter((x) => ["ne_sais_pas", "autre"].includes(x.nature?.souhaitee) || ["hybride", "autre"].includes(x.nature?.actuelle)).length;
  let clarte = 0.45 * memeNature + 0.35 * (perc ?? 50) + 0.2 * ((q29 ?? 2) * 25) - flou * 8;
  clarte = clamp(clarte);
  dims.clarte = { a: null, b: null, score: clarte, ecart: null };

  const S = (id) => (dims[id]?.score == null ? null : r(dims[id].score));
  const dimensions = DIMENSIONS.map((d) => ({
    id: d.id, label: d.label, score: S(d.id),
    a: dims[d.id]?.a == null ? null : r(dims[d.id].a),
    b: dims[d.id]?.b == null ? null : r(dims[d.id].b),
    ecart: dims[d.id]?.ecart == null ? null : r(dims[d.id].ecart),
  }));

  const fondations = moy([S("confiance"), S("complicite"), S("profondeur"), S("engagement"), S("reciprocite")]);
  const attA = pa.attirance, attB = pb.attirance;
  const romA = attA.romantique ?? null, romB = attB.romantique ?? null;
  const amourA = pa.souhait.direction === "amoureux", amourB = pb.souhait.direction === "amoureux";

  // ---------- 1. Portrait
  const memeActuelle = A.nature?.actuelle === B.nature?.actuelle;
  let titre, famille;
  if (memeActuelle) { titre = pa.actuelle.label; famille = pa.actuelle.famille; }
  else if (pa.actuelle.famille === pb.actuelle.famille) { titre = pa.actuelle.famille; famille = pa.actuelle.famille; }
  else { titre = "Lien à double lecture"; famille = "Hybride / en transition"; }
  const qualif = [];
  if (S("complicite") >= 75) qualif.push("une complicité élevée");
  else if (S("complicite") >= 55) qualif.push("une complicité réelle");
  if (S("profondeur") >= 70) qualif.push("une intimité émotionnelle importante");
  if (S("confiance") >= 75) qualif.push("une confiance solide");
  if (pa.dims.attachement >= 65 && pb.dims.attachement >= 65) qualif.push("un attachement réciproque élevé");
  else if (dims.attachement.ecart >= 30) qualif.push("un attachement vécu avec une intensité différente");
  if (S("engagement") >= 65) qualif.push("un engagement régulier");
  else if (S("engagement") < 45) qualif.push("un engagement encore intermittent");
  let texte = `Relation caractérisée par ${qualif.length ? listeFr(qualif) : "des fondations encore en construction"}.`;
  if (!memeActuelle) texte += ` ${nA} la décrit comme « ${pa.actuelle.label.toLowerCase()} », ${nB} comme « ${pb.actuelle.label.toLowerCase()} » : vous ne nommez pas ce lien de la même façon, et c'est déjà une information importante.`;
  if (S("clarte") < 50) texte += " La nature du lien demeure toutefois peu définie.";
  const portrait = { titre, famille, texte, tags: qualif };

  // ---------- 2. Engagement
  const engComp = moy([pa.comportemental, pb.comportemental]);
  const engInt = moy([pa.intentionnel, pb.intentionnel]);
  const engagement = {
    comportemental: { niveau: niveau(engComp), score: engComp == null ? null : r(engComp), a: rr(pa.comportemental), b: rr(pb.comportemental) },
    intentionnel: {
      niveau: Math.abs((pa.intentionnel ?? 0) - (pb.intentionnel ?? 0)) >= 25 || S("clarte") < 50 ? "À clarifier" : niveau(engInt),
      score: engInt == null ? null : r(engInt), a: rr(pa.intentionnel), b: rr(pb.intentionnel),
    },
  };

  // ---------- 4. Convergence
  const directionsEgales = pa.souhait.direction === pb.souhait.direction;
  let interpretation;
  if (A.nature?.souhaitee === B.nature?.souhaitee && pa.souhait.direction !== "inconnu") {
    interpretation = `Vous visez la même destination : ${pa.souhait.label.toLowerCase()}.`;
    if (Math.min(pa.dispo ?? 0, pb.dispo ?? 0) <= 2) interpretation += " La disponibilité réelle de chacun reste toutefois à confirmer avant d'en faire un projet commun.";
  } else if (directionsEgales && pa.souhait.direction !== "inconnu") {
    interpretation = `Vos intentions vont dans le même sens (${NOMS_DIRECTION[pa.souhait.direction]}), avec des nuances d'intensité à préciser ensemble.`;
  } else if (pa.souhait.direction === "inconnu" || pb.souhait.direction === "inconnu") {
    interpretation = "Au moins une personne ne sait pas encore vers où elle souhaite aller. C'est une position légitime : le lien peut se vivre sans destination fixée, à condition que ce flou soit nommé.";
  } else {
    interpretation = `L'attachement ${S("attachement") >= 55 ? "semble partagé" : "est présent"}, mais la destination relationnelle ne l'est pas encore : ${nA} se tourne vers ${NOMS_DIRECTION[pa.souhait.direction]}, ${nB} vers ${NOMS_DIRECTION[pb.souhait.direction]}.`;
    if (amourA !== amourB) interpretation += " Le potentiel amoureux ne peut être considéré comme un projet commun à ce stade.";
  }
  const perceptions = [
    { qui: nA, sur: nB, devine: A.nature?.perception ? souhait(A.nature.perception).label : "Non précisé", reel: pb.souhait.label, precision: percA },
    { qui: nB, sur: nA, devine: B.nature?.perception ? souhait(B.nature.perception).label : "Non précisé", reel: pa.souhait.label, precision: percB },
  ];
  const convergence = {
    a: { nom: nA, actuelle: pa.actuelle.label, souhaitee: pa.souhait.label, direction: pa.souhait.direction, dispo: pa.dispo, dispoLabel: dispoLabel(pa.dispo) },
    b: { nom: nB, actuelle: pb.actuelle.label, souhaitee: pb.souhait.label, direction: pb.souhait.direction, dispo: pb.dispo, dispoLabel: dispoLabel(pb.dispo) },
    compatibilite: r(compat), interpretation, perceptions, conditionnelles: condComparees,
  };

  // ---------- Potentiel ≠ désir (la nuance centrale)
  const potentielRelationnel = fondations == null ? null : r(fondations);
  const potentielAmoureux = romA != null && romB != null && fondations != null ? r(0.6 * fondations + 0.4 * Math.min(romA, romB) * 25) : null;
  let desirReciproque;
  if (amourA && amourB && (pa.dispo ?? 0) >= 3 && (pb.dispo ?? 0) >= 3) desirReciproque = "Confirmé";
  else if (amourA && amourB) desirReciproque = "Partagé, disponibilité à clarifier";
  else if (amourA || amourB) desirReciproque = "Asymétrique";
  else desirReciproque = "Non exprimé";
  let situation;
  if (amourA && amourB && fondations != null && fondations < 55) {
    situation = { code: "desir_fragile", titre: "Désir commun, fondations à consolider", texte: "Vous partagez un désir d'évolution amoureuse, mais certains fondements (confiance, réciprocité, engagement) demandent à être renforcés pour construire une relation sécurisante. Le désir ne remplace pas les fondations : il peut cependant motiver à les bâtir." };
  } else if (fondations >= 70 && S("projection") >= 55 && !(amourA && amourB) && (romA != null && romB != null && Math.min(romA, romB) < 2)) {
    situation = { code: "ingredients_sans_romance", titre: "Les ingrédients d'un partenariat, sans romance partagée", texte: "Votre lien réunit plusieurs ingrédients d'un partenariat durable (confiance, complicité, projection), sans que l'attirance romantique soit présente chez les deux. C'est une richesse rare, qui n'a pas besoin de devenir amoureuse pour être précieuse." };
  } else if (fondations >= 65 && compat < 60) {
    situation = { code: "compatibles_destinations", titre: "Profondément compatibles, destinations différentes", texte: "Sur le plan humain, vous êtes bien accordés. Mais vous ne désirez pas la même forme de relation. Compatibilité et destination sont deux choses distinctes : l'une n'oblige pas l'autre." };
  } else if (compat >= 60 && fondations >= 60 && Math.min(pa.dispo ?? 0, pb.dispo ?? 0) >= 3) {
    situation = { code: "convergence", titre: "Convergence : fondations, désir et disponibilité alignés", texte: "Vos fondations sont solides, vos intentions convergent et vous vous dites tous deux disponibles. Les conditions d'une évolution choisie à deux sont réunies, au rythme que vous déciderez." };
  } else {
    situation = { code: "exploration", titre: "Un lien en exploration", texte: "Le portrait ne pointe pas une trajectoire évidente. Ce n'est pas un manque : c'est une invitation à mieux vous connaître dans ce lien avant de décider de sa forme." };
  }
  const potentiel = { relationnel: potentielRelationnel, amoureux: potentielAmoureux, desirReciproque, situation, attirance: { a: attA, b: attB } };

  // ---------- Forces
  const forces = [];
  for (const d of dimensions) if (d.score >= 75 && !["vision", "clarte"].includes(d.id)) forces.push(`${d.label} élevée (${d.score}/100) : c'est une ressource sur laquelle vous pouvez vous appuyer.`);
  const ancrages = TOUS_ITEMS.filter((n) => n <= 20 && v(A, n) >= 3 && v(B, n) >= 3 && imp(A, n) >= 3 && imp(B, n) >= 3);
  if (ancrages.length) forces.push(`Vos ancrages communs (vécus et importants pour les deux) : ${ancrages.slice(0, 3).map((n) => "« " + raccourci(ITEM_TEXTE["q" + n]) + " »").join(", ")}.`);
  if (percA === 100 && percB === 100) forces.push("Vous vous lisez bien : chacun a deviné avec justesse ce que l'autre souhaite.");
  if (directionsEgales && pa.souhait.direction !== "inconnu") forces.push("Vos intentions pointent dans la même direction.");
  const presCommuns = commun(A.leviers?.preserver, B.leviers?.preserver);
  if (presCommuns.length) forces.push(`Vous voulez tous deux préserver : ${presCommuns.map((id) => lib("preserver", id).toLowerCase()).join(", ")}.`);
  if (!forces.length) forces.push("Le simple fait de remplir cet atlas à deux est un geste de considération envers le lien.");

  // ---------- 5. Tensions / défis
  const tensions = [];
  if (!memeActuelle) tensions.push("Vous ne nommez pas la relation actuelle de la même façon.");
  if (!directionsEgales) tensions.push("Les attentes quant à l'évolution du lien diffèrent.");
  if (S("clarte") < 50) tensions.push("La définition de la relation semble insuffisamment discutée.");
  if (Math.abs((pa.dispo ?? 2) - (pb.dispo ?? 2)) >= 2) tensions.push("La disponibilité pour une transformation n'est pas la même des deux côtés.");
  const gapsItems = TOUS_ITEMS.filter((n) => n <= 14 && v(A, n) != null && v(B, n) != null && Math.abs(v(A, n) - v(B, n)) >= 2);
  if (gapsItems.length) tensions.push(`Vous percevez différemment ${gapsItems.length} aspect${gapsItems.length > 1 ? "s" : ""} de votre vécu commun.`);
  for (const c of condComparees) if (!c.accord && !c.inconnu) tensions.push(`Point à clarifier : « ${raccourci(c.texte)} » (${nA} : ${c.a.toLowerCase()} · ${nB} : ${c.b.toLowerCase()}).`);
  if (pa.besoins.length + pb.besoins.length >= 4) tensions.push("Plusieurs besoins jugés importants sont peu comblés actuellement.");

  // ---------- Alertes (dangers / signaux à surveiller)
  const alertes = [];
  if (ecartEng >= 25) alertes.push({ niveau: "attention", titre: "Asymétrie d'engagement", texte: `L'investissement concret déclaré diffère nettement (${rr(pa.comportemental)} vs ${rr(pb.comportemental)}). À long terme, la personne qui porte le lien risque de s'épuiser, et l'autre de se sentir sous pression.` });
  if ((v(A, 14) ?? 4) <= 1 || (v(B, 14) ?? 4) <= 1) alertes.push({ niveau: "attention", titre: "Sentiment de porter le lien seul·e", texte: "Au moins une personne perçoit peu de réciprocité. Ce signal mérite d'être accueilli sans chercher de coupable : qui fait quoi, et comment chacun le vit-il ?" });
  if (S("attachement") >= 65 && S("clarte") < 45) alertes.push({ niveau: "attention", titre: "Ambiguïté prolongée", texte: "Un attachement fort dans un lien peu défini peut devenir inconfortable, surtout si les attentes implicites divergent. Une conversation explicite protège autant la relation que chacun de vous." });
  if (amourA !== amourB) {
    const qui = amourA ? nA : nB, autre = amourA ? pb : pa;
    alertes.push({ niveau: (autre.dispo ?? 2) <= 1 ? "important" : "attention", titre: "Désir amoureux non réciproquement confirmé", texte: `${qui} envisage une dimension amoureuse que l'autre ne nomme pas. ${(autre.dispo ?? 2) <= 1 ? "L'autre personne indique ne pas souhaiter ou ne pas être disponible pour cette évolution : ce « non » doit être entendu et respecté, sans insistance." : "Il ne faut pas présumer du désir de l'autre, ni interpréter sa réserve comme un « oui » à venir."}` });
  }
  if (percA != null && percA <= 20) alertes.push({ niveau: "info", titre: `${nA} se méprend sur les intentions de ${nB}`, texte: "Ce que l'on imagine de l'autre guide nos gestes. Une méprise peut créer des malentendus durables : vérifiez à voix haute plutôt que de deviner." });
  if (percB != null && percB <= 20) alertes.push({ niveau: "info", titre: `${nB} se méprend sur les intentions de ${nA}`, texte: "Ce que l'on imagine de l'autre guide nos gestes. Une méprise peut créer des malentendus durables : vérifiez à voix haute plutôt que de deviner." });
  for (const [p, P, n] of [[pa, A, nA], [pb, B, nB]]) {
    if (p.souhait.intensite >= 3 && (P === A ? pb : pa).dispo != null && (P === A ? pb : pa).dispo <= 1) {
      alertes.push({ niveau: "important", titre: "Risque de transformation unilatérale", texte: `${n} souhaite une transformation importante alors que l'autre n'est pas disponible. Une relation ne se transforme qu'à deux. Préserver ce qui existe peut être la voie la plus respectueuse.` });
    }
  }
  if (moy([v(A, 10), v(B, 10), v(A, 11), v(B, 11)]) != null && moy([v(A, 10), v(B, 10), v(A, 11), v(B, 11)]) <= 1.5) alertes.push({ niveau: "attention", titre: "Désaccords évités", texte: "Les sujets inconfortables semblent difficiles à aborder. Un lien qui ne peut pas traverser un désaccord reste fragile, peu importe sa chaleur." });
  for (const [P, n] of [[A, nA], [B, nB]]) {
    if ((v(P, 25) ?? 0) >= 3 && (v(P, 13) ?? 4) <= 1) alertes.push({ niveau: "attention", titre: "Attachement possiblement insécurisant", texte: `${n} ressent un manque important tout en se sentant peu considéré·e. Ce mélange peut entretenir l'anxiété dans le lien : il mérite une attention bienveillante, voire un accompagnement.` });
  }
  if (pa.souhait.direction === "distance" || pb.souhait.direction === "distance") alertes.push({ niveau: "important", titre: "Besoin de distance exprimé", texte: "Une personne souhaite prendre davantage de distance. Ce besoin est légitime et doit pouvoir s'exprimer sans culpabilité." });

  // ---------- 6. Leviers (laboratoire)
  const leviers = {};
  for (const k of Object.keys(LEVIERS)) {
    const a = A.leviers?.[k] || [], b = B.leviers?.[k] || [];
    leviers[k] = {
      communs: commun(a, b).map((id) => lib(k, id)),
      seulA: a.filter((x) => !b.includes(x)).map((id) => lib(k, id)),
      seulB: b.filter((x) => !a.includes(x)).map((id) => lib(k, id)),
    };
  }
  const recos = [];
  if (S("clarte") < 60) recos.push("Ajouter une conversation explicite sur les attentes de chacun.");
  if (presCommuns.length || S("complicite") >= 70) recos.push("Préserver la complicité existante : elle est votre socle.");
  if (Math.abs((pa.dispo ?? 2) - (pb.dispo ?? 2)) >= 2 || !directionsEgales) recos.push("Clarifier les limites et les disponibilités de chacun avant tout changement.");
  if (amourA !== amourB || (percA ?? 100) < 70 || (percB ?? 100) < 70) recos.push("Éviter de présumer du désir de l'autre : demander plutôt que deviner.");
  if (ecartEng >= 20) recos.push("Rééquilibrer les initiatives : qui écrit en premier, qui propose, qui organise ?");
  const faibleImportant = dimensions.filter((d) => d.score != null && d.score < 55 && !["vision", "clarte", "projection", "attachement"].includes(d.id)).map((d) => d.label.toLowerCase());
  if (faibleImportant.length) recos.push(`Investir d'abord dans : ${faibleImportant.slice(0, 2).join(" et ")}.`);

  // ---------- 7. Scénarios conditionnels
  const augmenterCommuns = commun(pa.augmenter, pb.augmenter).filter((n) => n <= 20);
  const scenarios = [];
  {
    let t;
    const frustr = pa.besoins.length + pb.besoins.length;
    if (S("attachement") >= 65 && S("clarte") < 50) t = "Si rien ne change, le lien restera probablement chaleureux, mais l'ambiguïté pourrait devenir plus lourde à porter, en particulier pour la personne qui souhaite le plus une évolution.";
    else if (frustr >= 4) t = "Si rien ne change, certains besoins importants risquent de rester en attente, et la frustration pourrait s'installer discrètement.";
    else if (fondations >= 65) t = "Si rien ne change, votre lien dispose de fondations suffisantes pour demeurer stable et nourrissant. La continuité est ici une trajectoire tout à fait valable.";
    else t = "Si rien ne change, le lien pourrait rester tel quel, mais ses fondations encore fragiles le rendent sensible aux aléas de la vie.";
    scenarios.push({ id: "continuite", titre: "Continuité", question: "Que devient le lien si rien ne change ?", texte: t });
  }
  {
    const pistes = augmenterCommuns.slice(0, 3).map((n) => raccourci(ITEM_TEXTE["q" + n]).toLowerCase());
    let t = pistes.length
      ? `Vous souhaitez tous deux voir augmenter : ${pistes.map((p) => "« " + p + " »").join(", ")}. En investissant ces dimensions, le lien pourrait gagner en profondeur sans changer de nature.`
      : "Aucune dimension n'est désignée par les deux comme à augmenter. Un approfondissement demanderait d'abord de s'entendre sur ce qui mérite plus de place.";
    if (leviers.ajouter.communs.length) t += ` Leviers communs à ajouter : ${leviers.ajouter.communs.map((x) => x.toLowerCase()).join(", ")}.`;
    scenarios.push({ id: "approfondissement", titre: "Approfondissement", question: "Que pourrait-il devenir si nous investissons davantage ?", texte: t });
  }
  {
    const conds = [];
    if (!directionsEgales) conds.push("si les deux personnes en viennent à désirer la même forme de relation");
    if (Math.min(pa.dispo ?? 0, pb.dispo ?? 0) < 3) conds.push("si chacun se dit réellement disponible");
    if (S("clarte") < 60) conds.push("si vous nommez explicitement ce que vous êtes l'un pour l'autre");
    if (fondations != null && fondations < 60) conds.push("si les fondations (confiance, réciprocité) se consolident");
    const cible = amourA && amourB ? "une relation amoureuse" : amourA || amourB ? "une relation plus intime" : pa.souhait.direction === pb.souhait.direction ? NOMS_DIRECTION[pa.souhait.direction] : "une autre forme de lien";
    let t = conds.length
      ? `Une évolution vers ${cible} pourrait être envisagée ${listeFr(conds)}.`
      : `Les conditions d'une transformation vers ${cible} semblent réunies. Elle reste un choix, jamais une obligation.`;
    t += " Le maintien d'un lien profond, sous sa forme actuelle, demeure également une trajectoire valable.";
    const refus = Math.min(pa.dispo ?? 2, pb.dispo ?? 2) <= 1 && !directionsEgales;
    if (refus) t = `Une personne indique ne pas souhaiter ou ne pas pouvoir faire évoluer la relation en ce moment. Ce choix se respecte : aucune transformation ne peut se construire sans les deux. Le lien peut néanmoins s'approfondir sous sa forme actuelle, si vous le souhaitez tous deux.`;
    const statut = refus ? "Transformation non envisageable pour l'instant" : conds.length === 0 ? "Conditions réunies" : conds.length <= 2 ? "Potentiel à explorer sous conditions" : "Transformation non envisageable pour l'instant";
    scenarios.push({ id: "transformation", titre: "Transformation", question: "Que pourrait-il devenir si nous modifions nos ententes ou la nature du lien ?", texte: t, statut });
  }

  // ---------- Miroir : écarts item par item & zones inconnues
  const ecarts = TOUS_ITEMS.filter((n) => n <= 14)
    .map((n) => ({ q: n, texte: ITEM_TEXTE["q" + n], a: v(A, n), b: v(B, n) }))
    .filter((x) => x.a != null && x.b != null)
    .map((x) => ({ ...x, ecart: Math.abs(x.a - x.b) }))
    .sort((x, y) => y.ecart - x.ecart);
  const convergences = ecarts.filter((x) => x.ecart === 0 && x.a >= 3).slice(0, 4);
  const divergences = ecarts.filter((x) => x.ecart >= 2).slice(0, 5);
  const inconnues = [...new Set([...pa.inconnues, ...pb.inconnues])].map((n) => ({ q: n, texte: ITEM_TEXTE["q" + n], qui: [pa.inconnues.includes(n) ? nA : null, pb.inconnues.includes(n) ? nB : null].filter(Boolean) }));

  // ---------- Cartes de conversation
  const cartes = [];
  if (!memeActuelle) cartes.push(`Toi, quel mot choisirais-tu pour nommer ce que nous sommes l'un pour l'autre ? Et quel mot t'inquiéterait ?`);
  if (divergences[0]) cartes.push(`Nous ne vivons pas pareil cet aspect : « ${raccourci(divergences[0].texte)} ». Raconte-moi un moment précis où tu l'as ressenti.`);
  if (!directionsEgales) cartes.push("Si notre lien restait exactement comme aujourd'hui pendant cinq ans, comment te sentirais-tu ?");
  if (amourA !== amourB) cartes.push("Comment pourrions-nous parler de désir et d'attentes sans que l'un se sente pressé ni l'autre rejeté ?");
  if (inconnues.length) cartes.push(`Il y a des zones que l'un de nous ne sait pas évaluer, par exemple : « ${raccourci(inconnues[0].texte)} ». Qu'aurais-je besoin de savoir ?`);
  if (ecartEng >= 20) cartes.push("Qu'est-ce que tu fais pour notre lien que je ne vois peut-être pas ?");
  cartes.push("Qu'est-ce qui, dans notre relation, mérite d'être protégé à tout prix ?");
  cartes.push("Quel petit geste, cette semaine, ferait une vraie différence pour toi ?");

  // ---------- Réponses ouvertes partagées
  const ouvertes = {};
  for (const k of ["ajouter", "retirer", "preserver"]) {
    ouvertes[k] = {
      a: A.partage?.[k] && A.ouvertes?.[k] ? String(A.ouvertes[k]).slice(0, 600) : null,
      b: B.partage?.[k] && B.ouvertes?.[k] ? String(B.ouvertes[k]).slice(0, 600) : null,
    };
  }

  // ---------- Triangle VÉCU / DÉSIRÉ / POSSIBLE
  const triangles = { a: pa.triangle, b: pb.triangle };

  return {
    version: 1,
    genereLe: new Date().toISOString(),
    noms: { a: nA, b: nB },
    jeune,
    portrait, engagement, dimensions, convergence, potentiel,
    forces, tensions, alertes, leviers, recommandations: recos, scenarios,
    miroir: { convergences, divergences, inconnues },
    cartes, ouvertes, triangles,
    labo: {
      dispoA: pa.dispo, dispoB: pb.dispo,
      facteur: Math.min(pa.dispo ?? 2, pb.dispo ?? 2) / 4,
    },
  };
}

// ---------- utilitaires ----------
function rr(x) { return x == null ? null : r(x); }
function commun(a = [], b = []) { return (a || []).filter((x) => (b || []).includes(x)); }
function lib(k, id) { return (LEVIERS[k].find(([i]) => i === id) || [id, id])[1]; }
function listeFr(arr) {
  if (arr.length <= 1) return arr.join("");
  return arr.slice(0, -1).join(", ") + " et " + arr[arr.length - 1];
}
function raccourci(t) {
  return t.replace(/^(À quel point|Dans quelle mesure|Jusqu'à quel point|Est-ce que je|Est-ce que|Pouvons-nous|Sommes-nous|Avons-nous|Notre relation comporte-t-elle)\s*/i, "")
    .replace(/\s*\?$/, "").replace(/\.$/, "")
    .replace(/^./, (c) => c.toUpperCase());
}

// Nettoyage avant envoi/partage : retire tout ce qui doit rester privé
export function assainir(ans) {
  const copie = JSON.parse(JSON.stringify(ans || {}));
  delete copie.securite;
  delete copie.contexteLibre;
  copie.ouvertes = copie.ouvertes || {};
  for (const k of ["ajouter", "retirer", "preserver"]) if (!copie.partage?.[k]) delete copie.ouvertes[k];
  if (typeof copie.prenom === "string") copie.prenom = copie.prenom.slice(0, 40);
  return copie;
}
