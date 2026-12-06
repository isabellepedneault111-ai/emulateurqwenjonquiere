import assert from "node:assert/strict";
import { analyser, assainir, miroirPrive } from "../public/analyse.js";

const rep = (prenom, f, nature, extra = {}) => {
  const items = {};
  for (let n = 1; n <= 32; n++) { const [v, i, e] = f(n); items["q" + n] = { v, i, e }; }
  return { prenom, items, nature, cond: {}, leviers: { ajouter: [], retirer: [], modifier: [], preserver: [] }, ...extra };
};

// 1. Réponses vides : rien ne doit planter
const vide = analyser({}, {});
assert.ok(vide.portrait.titre);
assert.equal(vide.dimensions.length, 10);

// 2. Convergence amoureuse avec fondations solides
const fort = (n) => [4, 4, 1];
const A = rep("A", fort, { actuelle: "amoureuse", souhaitee: "amour_stable", dispo: 4, perception: "amour_stable", attirance: { romantique: 4, physique: 4 } }, { cond: { exclusivite: 0 } });
const B = rep("B", fort, { actuelle: "amoureuse", souhaitee: "amour_stable", dispo: 4, perception: "amour_stable", attirance: { romantique: 4, physique: 3 } }, { cond: { exclusivite: 0 } });
const r1 = analyser(A, B);
assert.equal(r1.potentiel.situation.code, "convergence");
assert.equal(r1.potentiel.desirReciproque, "Confirmé");
assert.equal(r1.alertes.filter(a => a.niveau === "important").length, 0);

// 3. Ingrédients sans romance
const C = rep("C", fort, { actuelle: "amitie_proche", souhaitee: "approfondir_amitie", dispo: 3, attirance: { romantique: 0 } });
const D = rep("D", fort, { actuelle: "amitie_proche", souhaitee: "preserver", dispo: 3, attirance: { romantique: 1 } });
assert.equal(analyser(C, D).potentiel.situation.code, "ingredients_sans_romance");

// 4. Désir fragile
const faible = (n) => [1, 3, 1];
const E = rep("E", faible, { actuelle: "hybride", souhaitee: "explorer_amour", dispo: 4 });
const F = rep("F", faible, { actuelle: "amitie", souhaitee: "amour_stable", dispo: 3 });
assert.equal(analyser(E, F).potentiel.situation.code, "desir_fragile");

// 5. Transformation unilatérale + non respecté → alerte importante
const G = rep("G", fort, { actuelle: "amitie", souhaitee: "explorer_amour", dispo: 4, perception: "explorer_amour" });
const H = rep("H", fort, { actuelle: "amitie", souhaitee: "preserver", dispo: 0, perception: "preserver" });
const r5 = analyser(G, H);
assert.ok(r5.alertes.some(a => a.titre.includes("unilatérale")));
assert.ok(r5.alertes.some(a => a.titre.includes("non réciproquement")));
assert.equal(r5.labo.facteur, 0);
assert.equal(r5.scenarios[2].statut, "Transformation non envisageable pour l'instant");
assert.equal(r5.convergence.perceptions[0].precision, 20);

// 6. Le bloc sécurité ne sort jamais
const priv = assainir({ ...G, securite: { s1: 0 }, contexteLibre: "secret", ouvertes: { ajouter: "x", retirer: "y" }, partage: { ajouter: true } });
assert.equal(priv.securite, undefined);
assert.equal(priv.contexteLibre, undefined);
assert.equal(priv.ouvertes.retirer, undefined);
assert.equal(priv.ouvertes.ajouter, "x");
assert.equal(miroirPrive({ ...G, securite: { s1: 0, s4: 4 } }).signaux.length, 2);

// 7. Tous les scores dans [0,100]
for (const r of [vide, r1, r5]) for (const d of r.dimensions) if (d.score != null) assert.ok(d.score >= 0 && d.score <= 100, d.id + " " + d.score);
console.log("✔ moteur d'analyse : tous les tests passent");
console.log(JSON.stringify({ portrait: r5.portrait, conv: r5.convergence.interpretation, scen: r5.scenarios.map(s => s.statut || s.titre) }, null, 1));
