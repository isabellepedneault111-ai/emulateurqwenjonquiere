// L'Atlas des relations — fonction de jumelage
// Stocke deux questionnaires sous un code de jumelage, et ne livre que le RAPPORT
// (jamais les réponses brutes de l'autre), uniquement si les deux personnes y consentent.

import { getStore } from "@netlify/blobs";
import { createHash, randomBytes } from "node:crypto";
import { analyser, assainir } from "../../public/analyse.js";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans 0/O, 1/I/L
const DUREE_VIE_MS = 180 * 24 * 3600 * 1000; // 6 mois, puis effacement automatique à la lecture
const TAILLE_MAX = 60_000;

const store = () => getStore({ name: "atlas-des-relations", consistency: "strong" });
const hash = (t) => createHash("sha256").update(String(t)).digest("hex");
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const erreur = (message, status = 400) => json({ erreur: message }, status);

function nouveauCode() {
  const b = randomBytes(6);
  return Array.from(b, (x) => ALPHABET[x % ALPHABET.length]).join("");
}
const nouveauJeton = () => randomBytes(24).toString("base64url");
const codeValide = (c) => typeof c === "string" && /^[A-Z2-9]{6}$/.test(c);

async function lireSession(s, code) {
  const meta = await s.get(`${code}/meta`, { type: "json" });
  if (!meta) return null;
  if (meta.expire && meta.expire < Date.now()) {
    await effacer(s, code);
    return null;
  }
  const [a, b] = await Promise.all([s.get(`${code}/a`, { type: "json" }), s.get(`${code}/b`, { type: "json" })]);
  return { meta, a, b };
}

async function effacer(s, code) {
  const { blobs } = await s.list({ prefix: `${code}/` });
  await Promise.all(blobs.map((b) => s.delete(b.key)));
}

// ---------- Notre fil : rendez-vous d'écriture protégés ----------
const TYPES = ["question", "boucle", "pouls", "mot"];
const MAX_RDV = 400;
const idValide = (id) => typeof id === "string" && /^[a-z0-9]{8,32}$/.test(id);
const txt = (x, max) => (typeof x === "string" ? x.trim().slice(0, max) : "");
const note = (x) => (typeof x === "number" && x >= 0 && x <= 10 ? Math.round(x) : null);

function nettoyerContenu(type, c = {}) {
  if (!c || typeof c !== "object") return null;
  if (type === "question") return { reponses: (Array.isArray(c.reponses) ? c.reponses : []).slice(0, 3).map((x) => txt(x, 3000)) };
  if (type === "boucle") return { percois: txt(c.percois, 1500), ressens: txt(c.ressens, 1500), fais: txt(c.fais, 1500), besoin: txt(c.besoin, 1500) };
  if (type === "pouls") return { securite: note(c.securite), engagement: note(c.engagement), crainte: note(c.crainte), moimeme: note(c.moimeme), mot: txt(c.mot, 60) };
  if (type === "mot") return { texte: txt(c.texte, 3000) };
  return null;
}

async function lireFil(s, code) {
  const { blobs } = await s.list({ prefix: `${code}/rdv/` });
  const ids = [...new Set(blobs.map((b) => b.key.split("/")[2]))];
  const rdvs = await Promise.all(ids.map(async (id) => {
    const [meta, a, b] = await Promise.all(["meta", "a", "b"].map((k) => s.get(`${code}/rdv/${id}/${k}`, { type: "json" })));
    return meta ? { id, meta, a, b } : null;
  }));
  return rdvs.filter(Boolean).sort((x, y) => y.meta.cree - x.meta.cree);
}

// Ce qu'une personne a le droit de voir d'un rendez-vous
function vueRdv(r, qui) {
  const autre = qui === "a" ? "b" : "a";
  const revele = r.meta.type === "mot" || (!!r[qui]?.contenu && !!r[autre]?.contenu);
  const cote = (x, visible) => {
    if (!x) return null;
    if (!visible) return { ecrit: !!x.contenu, at: x.at }; // scellé : on sait seulement que c'est écrit
    return { contenu: x.contenu || null, at: x.at, reflet: x.reflet || null, refletAt: x.refletAt || null };
  };
  return {
    id: r.id, type: r.meta.type, titre: r.meta.titre || "", questions: r.meta.questions || [],
    parMoi: r.meta.par === qui, cree: r.meta.cree, revele,
    moi: cote(r[qui], true), autre: cote(r[autre], revele),
  };
}

function role(session, jeton) {
  if (!jeton) return null;
  const h = hash(jeton);
  if (session.a?.jeton === h) return "a";
  if (session.b?.jeton === h) return "b";
  return null;
}

const etatPublic = (slot) => ({
  present: !!slot,
  soumis: !!slot?.reponses,
  consentement: !!slot?.consentement,
  prenom: slot?.reponses?.prenom || null,
});

export default async (req) => {
  if (req.method !== "POST") return erreur("Méthode non permise", 405);
  const brut = await req.text();
  if (brut.length > TAILLE_MAX) return erreur("Requête trop volumineuse", 413);
  let corps;
  try { corps = JSON.parse(brut || "{}"); } catch { return erreur("JSON invalide"); }
  const { action, code, jeton } = corps;
  const s = store();

  try {
    if (action === "creer") {
      const mode = corps.mode === "jeune" ? "jeune" : "adulte";
      for (let essai = 0; essai < 5; essai++) {
        const c = nouveauCode();
        const { modified } = await s.setJSON(`${c}/meta`, { cree: Date.now(), expire: Date.now() + DUREE_VIE_MS, mode }, { onlyIfNew: true });
        if (!modified) continue;
        const j = nouveauJeton();
        await s.setJSON(`${c}/a`, { jeton: hash(j) });
        return json({ code: c, jeton: j, role: "a", mode });
      }
      return erreur("Impossible de générer un code, réessaie.", 503);
    }

    if (!codeValide(code)) return erreur("Code de jumelage invalide.");
    const session = await lireSession(s, code);
    if (!session) return erreur("Aucun atlas ne correspond à ce code (il a peut-être été effacé).", 404);

    if (action === "rejoindre") {
      const j = nouveauJeton();
      const { modified } = await s.setJSON(`${code}/b`, { jeton: hash(j) }, { onlyIfNew: true });
      if (!modified) return erreur("Deux personnes participent déjà à cet atlas. Si c'est toi, utilise ton lien de reprise personnel.", 409);
      return json({ code, jeton: j, role: "b", mode: session.meta.mode });
    }

    const qui = role(session, jeton);
    if (!qui) return erreur("Clé personnelle non reconnue pour cet atlas.", 403);
    const autre = qui === "a" ? "b" : "a";

    if (action === "etat") {
      return json({ role: qui, mode: session.meta.mode, moi: etatPublic(session[qui]), autre: etatPublic(session[autre]), expire: session.meta.expire });
    }

    if (action === "soumettre") {
      if (!corps.reponses || typeof corps.reponses !== "object") return erreur("Réponses manquantes.");
      const reponses = assainir(corps.reponses); // double sécurité : le bloc sécurité ne doit jamais être stocké
      reponses.mode = session.meta.mode;
      await s.setJSON(`${code}/${qui}`, { jeton: session[qui].jeton, reponses, consentement: !!corps.consentement, soumisLe: Date.now() });
      return json({ ok: true });
    }

    if (action === "consentement") {
      if (!session[qui]?.reponses) return erreur("Soumets d'abord tes réponses.");
      await s.setJSON(`${code}/${qui}`, { ...session[qui], consentement: !!corps.valeur });
      return json({ ok: true, consentement: !!corps.valeur });
    }

    if (action === "rapport") {
      const A = session.a, B = session.b;
      if (!A?.reponses || !B?.reponses) return erreur("Les deux questionnaires ne sont pas encore complétés.", 409);
      if (!A.consentement || !B.consentement) return erreur("La mise en commun exige le consentement des deux personnes.", 403);
      // Le rapport est calculé ici : le navigateur de l'autre ne reçoit jamais les réponses brutes.
      return json({ rapport: analyser(A.reponses, B.reponses), role: qui });
    }

    // ----- Notre fil
    if (action === "fil") {
      const prenom = txt(corps.prenom, 40);
      if (prenom && !session[qui]?.reponses?.prenom && session[qui]?.prenomFil !== prenom) {
        session[qui] = { ...session[qui], prenomFil: prenom };
        await s.setJSON(`${code}/${qui}`, session[qui]);
      }
      const nomDe = (x) => x?.reponses?.prenom || x?.prenomFil || null;
      const [rdvs, rythme] = await Promise.all([lireFil(s, code), s.get(`${code}/rythme`, { type: "json" })]);
      return json({
        role: qui,
        noms: { moi: nomDe(session[qui]), autre: nomDe(session[autre]) },
        autrePresent: !!session[autre],
        rythme: rythme || null,
        rdvs: rdvs.map((r) => vueRdv(r, qui)),
      });
    }

    if (action === "fil_creer") {
      const type = corps.type;
      if (!TYPES.includes(type)) return erreur("Type de rendez-vous inconnu.");
      const { blobs } = await s.list({ prefix: `${code}/rdv/` });
      if (blobs.length / 2 > MAX_RDV) return erreur("Votre fil est plein. Effacez d'anciens rendez-vous.", 409);
      const questions = type === "question" ? (Array.isArray(corps.questions) ? corps.questions : []).map((q) => txt(q, 300)).filter(Boolean).slice(0, 3) : [];
      if (type === "question" && !questions.length) return erreur("Choisis au moins une question.");
      const id = Date.now().toString(36) + randomBytes(4).toString("hex");
      await s.setJSON(`${code}/rdv/${id}/meta`, { type, questions, titre: txt(corps.titre, 80), par: qui, cree: Date.now() });
      if (type === "mot") {
        const contenu = nettoyerContenu("mot", corps.contenu);
        if (!contenu?.texte) { await s.delete(`${code}/rdv/${id}/meta`); return erreur("Le mot est vide."); }
        await s.setJSON(`${code}/rdv/${id}/${qui}`, { contenu, at: Date.now() });
      }
      return json({ id });
    }

    if (["fil_repondre", "fil_reflet", "fil_supprimer"].includes(action)) {
      if (!idValide(corps.id)) return erreur("Rendez-vous invalide.");
      const base = `${code}/rdv/${corps.id}`;
      const [meta, moi, lui] = await Promise.all([s.get(`${base}/meta`, { type: "json" }), s.get(`${base}/${qui}`, { type: "json" }), s.get(`${base}/${autre}`, { type: "json" })]);
      if (!meta) return erreur("Ce rendez-vous n'existe plus.", 404);

      if (action === "fil_repondre") {
        if (meta.type === "mot") return erreur("On répond à un petit mot avec un reflet.");
        if (moi?.contenu && lui?.contenu) return erreur("Les réponses sont révélées : elles ne peuvent plus être modifiées. Tu peux ajouter un reflet.", 409);
        const contenu = nettoyerContenu(meta.type, corps.contenu);
        if (!contenu) return erreur("Réponse invalide.");
        await s.setJSON(`${base}/${qui}`, { ...(moi || {}), contenu, at: Date.now() });
        return json({ ok: true });
      }
      if (action === "fil_reflet") {
        if (meta.type !== "mot" && !(moi?.contenu && lui?.contenu)) return erreur("Le reflet s'écrit après la révélation des deux réponses.", 409);
        if (meta.type === "mot" && meta.par === qui) return erreur("On ne répond pas à son propre mot.");
        const reflet = txt(corps.reflet, 2000);
        await s.setJSON(`${base}/${qui}`, { ...(moi || {}), reflet, refletAt: Date.now() });
        return json({ ok: true });
      }
      if (action === "fil_supprimer") {
        if (meta.par !== qui) return erreur("Seule la personne qui a proposé ce rendez-vous peut le retirer.", 403);
        if (meta.type !== "mot" && lui?.contenu) return erreur("L'autre personne a déjà écrit : ce rendez-vous ne peut plus être retiré seul·e.", 409);
        await Promise.all(["meta", "a", "b"].map((k) => s.delete(`${base}/${k}`)));
        return json({ ok: true });
      }
    }

    if (action === "fil_rythme") {
      const prochain = typeof corps.prochain === "string" && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(corps.prochain) ? corps.prochain : null;
      const frequence = ["semaine", "deux_semaines", "mois", "libre"].includes(corps.frequence) ? corps.frequence : "libre";
      await s.setJSON(`${code}/rythme`, { prochain, frequence, par: qui, le: Date.now() });
      return json({ ok: true });
    }

    if (action === "effacer") {
      await effacer(s, code);
      return json({ ok: true });
    }

    return erreur("Action inconnue.");
  } catch (e) {
    console.error("atlas:", e);
    return erreur("Erreur du serveur : " + (e?.message || "inconnue"), 500);
  }
};

export const config = { path: "/api/atlas" };
