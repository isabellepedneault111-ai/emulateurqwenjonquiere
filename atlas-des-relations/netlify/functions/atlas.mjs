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
  await Promise.all(["meta", "a", "b"].map((k) => s.delete(`${code}/${k}`)));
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
