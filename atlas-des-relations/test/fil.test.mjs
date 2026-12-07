import { register } from "node:module";
import assert from "node:assert/strict";
register("./loader.mjs", import.meta.url);
const { default: h } = await import("../netlify/functions/atlas.mjs");
const { _data } = await import("./blobs-mock.mjs");
const call = async (b) => { const r = await h(new Request("http://x/api/atlas", { method: "POST", body: JSON.stringify(b) })); return [r.status, await r.json()]; };

const [, A] = await call({ action: "creer" });
const [, B] = await call({ action: "rejoindre", code: A.code });
const a = (x) => call({ code: A.code, jeton: A.jeton, ...x });
const b = (x) => call({ code: A.code, jeton: B.jeton, ...x });

// Boucle scellée
const [, { id }] = await a({ action: "fil_creer", type: "boucle" });
await a({ action: "fil_repondre", id, contenu: { percois: "tu tardes à répondre", ressens: "peur que tu partes", fais: "je me retiens", besoin: "savoir que tu restes" } });
let [, fb] = await b({ action: "fil" });
assert.equal(fb.rdvs[0].revele, false);
assert.deepEqual(fb.rdvs[0].autre, { ecrit: true, at: fb.rdvs[0].autre.at }, "B ne voit pas le texte scellé de A");
assert.ok(!JSON.stringify(fb).includes("tardes"), "aucune fuite du texte scellé");
let [st] = await b({ action: "fil_reflet", id, reflet: "x" }); assert.equal(st, 409, "pas de reflet avant révélation");
await b({ action: "fil_repondre", id, contenu: { percois: "tu te retiens", ressens: "insécurité", fais: "je prends du recul", besoin: "de la chaleur" } });
[, fb] = await b({ action: "fil" });
assert.equal(fb.rdvs[0].revele, true); assert.equal(fb.rdvs[0].autre.contenu.percois, "tu tardes à répondre");
[st] = await a({ action: "fil_repondre", id, contenu: { percois: "modif" } }); assert.equal(st, 409, "verrouillé après révélation");
[st] = await a({ action: "fil_reflet", id, reflet: "La prochaine fois, je te le dirai." }); assert.equal(st, 200);
[, fb] = await b({ action: "fil" }); assert.equal(fb.rdvs[0].autre.reflet, "La prochaine fois, je te le dirai.");
[st] = await a({ action: "fil_supprimer", id }); assert.equal(st, 409, "pas de retrait après que l'autre a écrit");

// Questions, mot, pouls, rythme
[st] = await a({ action: "fil_creer", type: "question", questions: [] }); assert.equal(st, 400);
const [, q] = await b({ action: "fil_creer", type: "question", questions: ["Q1", "Q2"] });
[st] = await a({ action: "fil_supprimer", id: q.id }); assert.equal(st, 403, "seul le créateur retire");
[st] = await b({ action: "fil_supprimer", id: q.id }); assert.equal(st, 200);
const [, m] = await a({ action: "fil_creer", type: "mot", contenu: { texte: "Je pense à toi." } });
[, fb] = await b({ action: "fil" }); assert.equal(fb.rdvs.find((r) => r.id === m.id).autre.contenu.texte, "Je pense à toi.");
[st] = await b({ action: "fil_reflet", id: m.id, reflet: "Moi aussi." }); assert.equal(st, 200);
const [, p] = await a({ action: "fil_creer", type: "pouls" });
await a({ action: "fil_repondre", id: p.id, contenu: { securite: 99, crainte: 8, mot: "brouillard" } });
[, fb] = await a({ action: "fil" }); assert.equal(fb.rdvs.find((r) => r.id === p.id).moi.contenu.securite, null, "note hors bornes rejetée");
await b({ action: "fil_rythme", prochain: "2026-12-14T19:00", frequence: "semaine" });
[, fb] = await a({ action: "fil" }); assert.equal(fb.rythme.frequence, "semaine");
[st] = await call({ action: "fil", code: A.code, jeton: "intrus" }); assert.equal(st, 403);
await a({ action: "effacer" }); assert.equal(_data.size, 0, "l'effacement emporte tout le fil");
console.log("✔ notre fil : tous les tests passent");
