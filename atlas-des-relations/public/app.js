// L'Atlas des relations — application
import {
  SECTIONS, ECHELLES, NATURE_ACTUELLE, NATURE_SOUHAITEE, DISPONIBILITE, ATTIRANCES,
  CONDITIONNELLES, LEVIERS, SECURITE, RESSOURCES,
} from "./questions.js";
import { analyser, assainir, miroirPrive, souhait } from "./analyse.js";

const app = document.getElementById("app");
const fil = document.getElementById("fil");
const API = "/api/atlas";

// ------------------------------------------------------------------ état
const ETAPES = [
  { id: "lien", ecran: 1, titre: "Découvrir le lien" },
  { id: "A", ecran: 2 }, { id: "B", ecran: 2 }, { id: "C", ecran: 2 },
  { id: "D", ecran: 3 }, { id: "E", ecran: 3 },
  { id: "vision", ecran: 3, titre: "Vers quoi voulons-nous aller ?" },
  { id: "leviers", ecran: 3, titre: "Ajouter, retirer, modifier, préserver" },
  { id: "securite", ecran: 3, titre: "Un moment pour toi seul·e" },
  { id: "envoi", ecran: 3, titre: "Ton miroir personnel" },
];
const ECRANS = ["Découvrir le lien", "Mon expérience", "Ma vision", "Notre miroir", "Notre cartographie"];

const nouvellesReponses = () => ({
  prenom: "", mode: "adulte", duree: "", contexteLibre: "",
  items: {}, nature: { attirance: {} }, cond: {},
  leviers: { ajouter: [], retirer: [], modifier: [], preserver: [] },
  ouvertes: { ajouter: "", retirer: "", preserver: "" },
  partage: { ajouter: true, retirer: true, preserver: true },
  securite: {},
});

let S = { session: null, rep: nouvellesReponses(), etape: 0, soumis: false };
let sondage = null;

const cle = () => "atlas:" + (S.session?.code || "local");
function sauver() {
  try {
    localStorage.setItem(cle(), JSON.stringify(S));
    if (S.session?.code) localStorage.setItem("atlas:dernier", S.session.code);
  } catch { /* stockage plein ou désactivé */ }
}
function charger(code) {
  try { return JSON.parse(localStorage.getItem("atlas:" + code) || "null"); } catch { return null; }
}

// ------------------------------------------------------------------ utilitaires
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("visible");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("visible"), 2600);
}
async function copier(texte, msg = "Copié !") {
  try { await navigator.clipboard.writeText(texte); toast(msg); }
  catch { prompt("Copie ce texte :", texte); }
}
function majFil(ecran) {
  fil.innerHTML = ecran ? ECRANS.map((n, i) => `<span class="${i + 1 === ecran ? "actif" : i + 1 < ecran ? "fait" : ""}">${i + 1}. ${n}</span>`).join("") : "";
}
function afficher(html, ecran = 0) {
  arreterSondage();
  majFil(ecran);
  app.innerHTML = html;
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  app.focus({ preventScroll: true });
}
async function api(action, donnees = {}) {
  let res;
  try {
    res = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...donnees }) });
  } catch {
    throw new Error("Connexion impossible. Vérifie ta connexion Internet, ou utilise le mode sans serveur.");
  }
  const type = res.headers.get("content-type") || "";
  if (!type.includes("json")) throw new Error("Le service de jumelage n'est pas disponible ici (la fonction Netlify n'est pas déployée). Utilise le mode sans serveur.");
  const data = await res.json();
  if (!res.ok) throw new Error(data.erreur || "Erreur " + res.status);
  return data;
}
const lienPartage = (code) => `${location.origin}${location.pathname}?code=${code}`;
const lienReprise = (code, jeton) => `${location.origin}${location.pathname}?code=${code}&cle=${encodeURIComponent(jeton)}`;

// ------------------------------------------------------------------ accueil
function accueil() {
  const dernier = localStorage.getItem("atlas:dernier");
  const reprise = dernier ? charger(dernier) : null;
  afficher(`
  <section class="heros apparait">
    <div class="surtitre">Outil de cartographie du potentiel relationnel</div>
    <h1>L'Atlas des relations</h1>
    <p class="devise">Explorer le lien. Comprendre sa nature. Mesurer son engagement. Cartographier ses possibilités.</p>
    <p class="question-centrale">Qui sommes-nous l'un pour l'autre aujourd'hui ? Qui souhaitons-nous devenir l'un pour l'autre ? Et sommes-nous tous les deux disposés à poser les gestes qui rendraient cette transformation possible ?</p>
    <div class="trois-realites">
      <div><strong>VÉCU</strong><span>Ce qui se passe réellement entre nous.</span></div>
      <div><strong>DÉSIRÉ</strong><span>Ce que je voudrais vivre avec cette personne.</span></div>
      <div><strong>POSSIBLE</strong><span>Ce que je suis réellement prêt·e à construire.</span></div>
    </div>
  </section>
  ${reprise && reprise.session ? `<div class="carte apparait"><div class="surtitre">Reprendre</div>
    <p>Tu as un atlas en cours (code <strong>${esc(reprise.session.code)}</strong>${reprise.rep?.prenom ? `, au nom de ${esc(reprise.rep.prenom)}` : ""}).</p>
    <button class="btn" data-act="reprendre" data-code="${esc(reprise.session.code)}">Reprendre où j'en étais</button></div>` : ""}
  <div class="grille apparait">
    <button class="choix" data-act="vers-creer"><span class="ico">🧭</span><h3>Créer notre atlas</h3><p>Tu reçois un code de jumelage à transmettre à l'autre personne. Chacun répond de son côté, à distance.</p></button>
    <button class="choix" data-act="vers-rejoindre"><span class="ico">🔑</span><h3>J'ai reçu un code</h3><p>Rejoins l'atlas créé par l'autre personne avec le code à six caractères.</p></button>
    <button class="choix" data-act="vers-horsligne"><span class="ico">✉️</span><h3>Mode sans serveur</h3><p>Rien n'est stocké en ligne : chacun génère un code de réponses et vous les fusionnez vous-mêmes.</p></button>
    <button class="choix" data-act="demo"><span class="ico">🗺️</span><h3>Voir un exemple</h3><p>Un rapport fictif (Camille et Sacha) pour découvrir ce que produit l'atlas.</p></button>
  </div>
  <div class="carte apparait" style="margin-top:1.5rem">
    <h3>Comment ça fonctionne</h3>
    <ol class="liste-puces">
      <li><strong>Chacun répond seul·e</strong>, sans regarder les réponses de l'autre (environ 20 minutes).</li>
      <li><strong>Ton miroir personnel</strong> t'est montré à toi seul·e avant tout envoi.</li>
      <li><strong>La mise en commun exige deux consentements.</strong> Le serveur calcule le rapport : vos réponses brutes ne sont jamais transmises à l'autre.</li>
      <li><strong>Votre cartographie</strong> : portrait, engagement, convergence des intentions, forces, défis, signaux d'alerte, leviers et scénarios d'évolution.</li>
      <li>Refaites l'exercice <strong>dans 30, 60 ou 90 jours</strong> pour voir le lien bouger.</li>
    </ol>
  </div>`);
}

function vueCreer() {
  afficher(`
  <div class="carte apparait">
    <div class="surtitre">Nouvel atlas</div>
    <h2>Pour quel contexte ?</h2>
    <p class="sous">Ce choix adapte les questions conditionnelles pour les deux personnes.</p>
    <div class="options" role="radiogroup">
      <label class="option coche"><input type="radio" name="mode" value="adulte" checked><span><strong>Adultes</strong><br><span class="aide">Toutes les questions, y compris celles sur l'exclusivité, l'intimité physique et le projet de vie (affichées seulement si pertinentes).</span></span></label>
      <label class="option"><input type="radio" name="mode" value="jeune"><span><strong>Jeunes (adolescence)</strong><br><span class="aide">Sans questions sur l'intimité physique, l'exclusivité ou le projet familial. Ressources jeunesse mises de l'avant.</span></span></label>
    </div>
    <div class="actions fin">
      <button class="btn secondaire" data-act="accueil">← Retour</button>
      <button class="btn or" data-act="creer">Créer et obtenir le code</button>
    </div>
  </div>`);
}

function vueCodeCree() {
  const { code, jeton } = S.session;
  afficher(`
  <div class="carte apparait" style="text-align:center">
    <div class="surtitre">Votre code de jumelage</div>
    <div class="code-geant">${esc(code)}</div>
    <p class="sous" style="margin-top:1rem">Transmets ce code (ou le lien ci-dessous) à l'autre personne. Elle pourra répondre de son côté, sur son propre appareil.</p>
    <div class="lien-copie"><code>${esc(lienPartage(code))}</code><button class="btn petit" data-act="copier" data-texte="${esc(lienPartage(code))}">Copier le lien</button></div>
  </div>
  <div class="carte prive apparait">
    <div class="surtitre">🔒 Ton lien de reprise personnel</div>
    <p>Garde-le pour toi : il te permet de revenir à tes réponses et au rapport, même depuis un autre appareil. <strong>Ne le partage pas.</strong></p>
    <div class="lien-copie"><code>${esc(lienReprise(code, jeton))}</code><button class="btn petit secondaire" data-act="copier" data-texte="${esc(lienReprise(code, jeton))}">Copier</button></div>
  </div>
  <div class="actions" style="justify-content:center"><button class="btn or" data-act="commencer">Commencer mon questionnaire →</button></div>`);
}

function vueRejoindre(codePre = "") {
  afficher(`
  <div class="carte apparait" style="text-align:center">
    <div class="surtitre">Rejoindre un atlas</div>
    <h2>Entre le code de jumelage</h2>
    <p class="sous">Six caractères, reçus de l'autre personne.</p>
    <input type="text" id="code" class="code-input" maxlength="6" autocomplete="off" value="${esc(codePre)}" aria-label="Code de jumelage">
    <p id="msg" class="sous" role="alert"></p>
    <div class="actions" style="justify-content:center">
      <button class="btn secondaire" data-act="accueil">← Retour</button>
      <button class="btn or" data-act="rejoindre">Rejoindre</button>
    </div>
  </div>`);
  document.getElementById("code").focus();
}

// ------------------------------------------------------------------ questionnaire
function vueEtape() {
  const e = ETAPES[S.etape];
  const pct = Math.round((S.etape / ETAPES.length) * 100);
  let corps = "";
  if (e.id === "lien") corps = etapeLien();
  else if (["A", "B", "C", "D", "E"].includes(e.id)) corps = etapeSection(SECTIONS.find((s) => s.id === e.id));
  else if (e.id === "vision") corps = etapeVision();
  else if (e.id === "leviers") corps = etapeLeviers();
  else if (e.id === "securite") corps = etapeSecurite();
  else if (e.id === "envoi") corps = etapeEnvoi();
  afficher(`
    <div class="progression" aria-label="Progression ${pct} %"><div style="width:${pct}%"></div></div>
    ${corps}
    <div class="actions fin no-print">
      <button class="btn secondaire" data-act="precedent">← ${S.etape === 0 ? "Accueil" : "Précédent"}</button>
      ${e.id !== "envoi" ? `<button class="btn" data-act="suivant">Suivant →</button>` : ""}
    </div>`, e.ecran);
}

function etapeLien() {
  const r = S.rep;
  return `
  <div class="carte apparait">
    <div class="surtitre">Écran 1 · Découvrir le lien</div>
    <h2>Identifions la relation</h2>
    <p class="sous">Code ${esc(S.session?.code || "hors ligne")} · Contexte : ${S.rep.mode === "jeune" ? "jeunes" : "adultes"}</p>
    <label class="champ" for="prenom">Ton prénom ou un pseudonyme <span class="aide">C'est le nom qui apparaîtra dans le rapport commun.</span></label>
    <input type="text" id="prenom" data-champ="prenom" maxlength="40" value="${esc(r.prenom)}" autocomplete="given-name">
    <label class="champ" for="duree">Depuis combien de temps vous connaissez-vous ?</label>
    <select id="duree" data-champ="duree">
      ${["", "Moins de 6 mois", "6 mois à 2 ans", "2 à 5 ans", "5 à 10 ans", "Plus de 10 ans", "Depuis toujours"].map((d) => `<option ${r.duree === d ? "selected" : ""} value="${esc(d)}">${d || "Choisir…"}</option>`).join("")}
    </select>
    <label class="champ" for="contexte">L'histoire de ce lien, en quelques mots <span class="aide">🔒 Privé : ce texte reste sur ton appareil et n'est jamais partagé.</span></label>
    <textarea id="contexte" data-champ="contexteLibre" maxlength="1500" placeholder="Comment vous êtes-vous rencontrés ? Qu'est-ce qui a marqué votre histoire ?">${esc(r.contexteLibre)}</textarea>
  </div>
  <div class="carte apparait" id="bloc-q36">
    <div class="surtitre">Question 36</div>
    <h3>Comment définirais-tu actuellement cette relation ?</h3>
    <p class="sous">Choisis le mot le plus juste aujourd'hui, même s'il est imparfait.</p>
    ${radios("actuelle", NATURE_ACTUELLE.map((n) => [n.id, n.label]), r.nature.actuelle)}
  </div>`;
}

function radios(nom, opts, valeur, cible = "nature") {
  return `<div class="options" role="radiogroup">${opts.map(([v, l]) => `
    <label class="option ${String(valeur) === String(v) ? "coche" : ""}"><input type="radio" name="${nom}" value="${esc(v)}" data-cible="${cible}" ${String(valeur) === String(v) ? "checked" : ""}><span>${esc(l)}</span></label>`).join("")}</div>`;
}

function segments(q, k, n, valeur, classe = "", labels = []) {
  return `<div class="segments" data-q="${q}" data-k="${k}">${Array.from({ length: n }, (_, i) => {
    const val = k === "e" ? i - 1 : i;
    const txt = k === "e" ? ["↓", "=", "↑"][i] : String(i);
    return `<button type="button" class="seg ${classe}" data-act="val" data-q="${q}" data-k="${k}" data-val="${val}" aria-pressed="${valeur === val}" title="${esc(labels[i] || "")}">${txt}</button>`;
  }).join("")}${k === "v" ? `<button type="button" class="seg inconnu" data-act="val" data-q="${q}" data-k="v" data-val="?" aria-pressed="${S.rep.items[q]?.inconnu === true}" title="Je ne sais pas">?</button>` : ""}</div>`;
}

function etiquetteItem(q, k) {
  const it = S.rep.items[q] || {};
  const sec = SECTIONS.find((s) => s.items.some(([n]) => "q" + n === q));
  if (k === "v") return it.inconnu ? "Je ne sais pas" : it.v != null ? ECHELLES[sec.echelle][it.v] : "";
  if (k === "i") return it.i != null ? ECHELLES.importance[it.i] : "";
  if (k === "e") return it.e != null ? ECHELLES.evolution[String(it.e)] : "";
  return "";
}

function etapeSection(sec) {
  const ech = ECHELLES[sec.echelle];
  return `
  <div class="carte apparait">
    <div class="surtitre">Écran ${sec.ecran} · ${sec.ecran === 2 ? "Mon expérience" : "Ma vision"} · Bloc ${sec.id}</div>
    <h2>${esc(sec.titre)}</h2>
    <p class="sous">${esc(sec.intro)}</p>
    <div class="legende">
      <span><b>Vécu</b> 0 = ${ech[0].toLowerCase()} → 4 = ${ech[4].toLowerCase()} · <b>?</b> = je ne sais pas</span>
      <span><b>Importance</b> pour moi, 0 → 4</span>
      <span><b>Évolution</b> ↓ diminuer · = garder · ↑ augmenter</span>
    </div>
    ${sec.items.map(([n, t]) => {
      const q = "q" + n, it = S.rep.items[q] || {};
      return `<div class="item" id="item-${q}">
        <div class="enonce"><span class="num">${n}.</span><span>${esc(t)}</span></div>
        <div class="rangee"><span>Vécu</span><div>${segments(q, "v", 5, it.v, "", ech)}<span class="etiquette" id="et-${q}-v">${esc(etiquetteItem(q, "v"))}</span></div></div>
        <div class="rangee"><span>Importance</span><div>${segments(q, "i", 5, it.i, "imp", ECHELLES.importance)}<span class="etiquette" id="et-${q}-i">${esc(etiquetteItem(q, "i"))}</span></div></div>
        <div class="rangee"><span>Évolution</span><div>${segments(q, "e", 3, it.e, "evo", ["Diminuer", "Garder ainsi", "Augmenter"])}<span class="etiquette" id="et-${q}-e">${esc(etiquetteItem(q, "e"))}</span></div></div>
      </div>`;
    }).join("")}
  </div>`;
}

function condVisibles() {
  const r = S.rep;
  const dir = r.nature.souhaitee ? souhait(r.nature.souhaitee).direction : null;
  const act = r.nature.actuelle;
  const quand = new Set();
  if (dir === "amoureux" || ["amoureuse", "affective_intime", "hybride"].includes(act)) quand.add("amoureux");
  if (dir === "collaboration" || act === "partenariat" || act === "complice") quand.add("collaboration");
  if (["amitie", "stabilite"].includes(dir) && ["amitie", "amitie_proche", "fraternelle", "complice"].includes(act)) quand.add("amitie");
  return CONDITIONNELLES.filter((c) => quand.has(c.quand) && (!c.adulte || r.mode !== "jeune"));
}

function blocCond() {
  const cs = condVisibles();
  if (!cs.length) return `<p class="sous">Aucune question d'approfondissement ne s'applique à tes réponses actuelles.</p>`;
  return cs.map((c) => `<div style="margin-bottom:1rem"><p><strong>${esc(c.texte)}</strong></p>${radios("cond-" + c.id, c.options.map((o, i) => [i, o]), S.rep.cond[c.id], "cond")}</div>`).join("");
}

function etapeVision() {
  const r = S.rep;
  const att = ATTIRANCES.filter((a) => a.jeune || r.mode !== "jeune");
  return `
  <div class="carte apparait">
    <div class="surtitre">Écran 3 · Ma vision · Question 37</div>
    <h2>Vers quelle forme de relation aimerais-tu évoluer ?</h2>
    <p class="sous">Le désir, pas la prédiction. Personne ne te demande de savoir ce que l'autre veut.</p>
    ${radios("souhaitee", NATURE_SOUHAITEE.map((n) => [n.id, n.label]), r.nature.souhaitee)}
  </div>
  <div class="carte apparait">
    <div class="surtitre">Question 38 · le POSSIBLE</div>
    <h3>Quelle est ta disponibilité réelle pour cette évolution ?</h3>
    ${radios("dispo", DISPONIBILITE.map((d) => [d.v, d.label]), r.nature.dispo)}
  </div>
  <div class="carte apparait">
    <div class="surtitre">Potentiel ≠ désir</div>
    <h3>Quelles formes d'attirance ressens-tu ?</h3>
    <p class="sous">On sépare les attirances pour ne pas tout confondre : on peut admirer l'esprit de quelqu'un sans désir romantique, et inversement. 0 = aucune, 4 = très forte.</p>
    ${att.map((a) => `<div class="rangee"><span>${esc(a.label)}</span><div>${segmentsAttirance(a.id)}</div></div>`).join("")}
  </div>
  <div class="carte apparait">
    <div class="surtitre">Le miroir des perceptions</div>
    <h3>Et selon toi, vers quoi l'autre personne aimerait-elle faire évoluer la relation ?</h3>
    <p class="sous">Devine sans demander. Le rapport comparera ce que chacun imagine de l'autre avec la réalité : c'est souvent là que se cachent les malentendus.</p>
    ${radios("perception", NATURE_SOUHAITEE.map((n) => [n.id, n.label]), r.nature.perception)}
  </div>
  <div class="carte apparait">
    <div class="surtitre">Approfondissement</div>
    <h3>Questions qui s'appliquent à ta situation</h3>
    <p class="sous">Elles n'apparaissent que si elles sont pertinentes selon tes réponses.</p>
    <div id="bloc-cond">${blocCond()}</div>
  </div>`;
}

function segmentsAttirance(id) {
  const val = S.rep.nature.attirance?.[id];
  return `<div class="segments">${[0, 1, 2, 3, 4].map((i) => `<button type="button" class="seg" data-act="attirance" data-id="${id}" data-val="${i}" aria-pressed="${val === i}">${i}</button>`).join("")}</div>`;
}

function etapeLeviers() {
  const r = S.rep;
  const titres = { ajouter: "➕ Ajouter", retirer: "➖ Retirer ou diminuer", modifier: "🔁 Modifier", preserver: "🛡️ Préserver" };
  const ouvertes = {
    ajouter: ["39", "Qu'aimerais-tu ajouter à cette relation ?", "Davantage de temps partagé et de conversations profondes…"],
    retirer: ["40", "Qu'aimerais-tu retirer ou diminuer ?", "Les non-dits et les attentes implicites…"],
    preserver: ["41", "Qu'aimerais-tu absolument préserver ?", "Notre complicité et notre liberté…"],
  };
  return `
  <div class="carte apparait">
    <div class="surtitre">Écran 3 · Le laboratoire de transformation</div>
    <h2>Les quatre leviers</h2>
    <p class="sous">Sélectionne tout ce qui te parle. Le rapport fera ressortir ce que vous choisissez tous les deux… et ce que chacun choisit seul.</p>
    ${Object.entries(LEVIERS).map(([k, opts]) => `
      <h3 style="margin-top:1.2rem">${titres[k]}</h3>
      <div class="puces">${opts.map(([id, l]) => `<button type="button" class="puce" data-act="levier" data-k="${k}" data-id="${id}" aria-pressed="${r.leviers[k].includes(id)}">${esc(l)}</button>`).join("")}</div>`).join("")}
  </div>
  <div class="carte apparait">
    <div class="surtitre">Dans tes mots</div>
    ${Object.entries(ouvertes).map(([k, [n, q, ph]]) => `
      <label class="champ" for="ouv-${k}">${n}. ${q}</label>
      <textarea id="ouv-${k}" data-ouverte="${k}" maxlength="600" placeholder="${esc(ph)}">${esc(r.ouvertes[k])}</textarea>
      <label class="bascule"><input type="checkbox" data-partage="${k}" ${r.partage[k] ? "checked" : ""}> Partager cette réponse dans le rapport commun</label>`).join("")}
  </div>`;
}

function etapeSecurite() {
  return `
  <div class="carte prive apparait">
    <div class="surtitre">🔒 Strictement privé · ne quitte jamais ton appareil</div>
    <h2>Un moment pour toi seul·e</h2>
    <p>Ces questions ne sont <strong>jamais envoyées</strong>, ni à l'autre personne, ni au serveur. Elles servent uniquement à ton miroir personnel. Tu peux les passer.</p>
    ${SECURITE.map((q) => `<div class="item"><div class="enonce"><span>${esc(q.texte)}</span></div>
      <div class="segments">${[0, 1, 2, 3, 4].map((i) => `<button type="button" class="seg" data-act="securite" data-id="${q.id}" data-val="${i}" aria-pressed="${S.rep.securite[q.id] === i}" title="${ECHELLES.verite[i]}">${i}</button>`).join("")}</div></div>`).join("")}
    <p class="aide" style="margin-top:1rem">0 = pas du tout vrai · 4 = tout à fait vrai</p>
  </div>`;
}

function barresTriangle(t, couleur) {
  const ligne = (l, v) => `<div class="triangle-ligne"><span>${l}</span><div class="barre"><div style="width:${v ?? 0}%;background:${couleur}"></div></div><strong>${v ?? "–"}</strong></div>`;
  return ligne("Vécu", t.vecu) + ligne("Désiré", t.desire) + ligne("Possible", t.possible);
}

function etapeEnvoi() {
  const m = miroirPrive(S.rep);
  const horsLigne = S.session?.horsLigne;
  const ressources = RESSOURCES.filter((x) => S.rep.mode !== "jeune" || true);
  return `
  <div class="carte prive apparait">
    <div class="surtitre">🔒 Ton miroir personnel · visible par toi seul·e</div>
    <h2>Avant de mettre en commun</h2>
    ${barresTriangle(m.triangle, "var(--encre)")}
    <ul class="liste-puces" style="margin-top:1rem">${m.lectures.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
    ${m.besoins.length ? `<p style="margin-top:.8rem"><strong>Importants pour toi, peu présents :</strong></p><ul class="liste-puces">${m.besoins.map((b) => `<li>${esc(b.texte)}</li>`).join("")}</ul>` : ""}
  </div>
  ${m.signaux.length ? `<div class="carte apparait" style="border:2px solid var(--danger)">
    <div class="surtitre" style="color:var(--danger)">🔒 Pour toi seulement</div>
    <h3>Certaines de tes réponses méritent qu'on s'y arrête</h3>
    <p>Tu as indiqué : ${m.signaux.map((s) => "« " + esc(s.toLowerCase().replace(/\.$/, "")) + " »").join(" ; ")}.</p>
    <p>Une relation saine laisse chacun libre de dire non, sans peur. Ce que tu ressens compte. <strong>Ces réponses ne seront jamais partagées.</strong> Avant de mettre en commun, demande-toi si tu te sens en sécurité de le faire. Tu peux aussi parler à quelqu'un, en toute confidentialité :</p>
    <ul class="ressources">${ressources.map((x) => `<li><strong>${esc(x.nom)}</strong> : ${esc(x.tel)}${x.web ? ` · <a href="${esc(x.web)}" target="_blank" rel="noopener">site</a>` : ""}</li>`).join("")}</ul>
  </div>` : ""}
  <div class="carte apparait">
    <div class="surtitre">Écran 3 → 4 · Consentement</div>
    <h2>${horsLigne ? "Générer mon code de réponses" : "Envoyer mes réponses"}</h2>
    <p>${horsLigne
      ? "Ton code contiendra tes réponses (sans le bloc sécurité ni le texte privé). La personne qui fusionnera les codes pourra techniquement les lire : ne le transmets qu'à quelqu'un de confiance."
      : "Tes réponses sont déposées sous le code de jumelage. Le rapport commun n'est produit que lorsque <strong>vous avez tous les deux consenti</strong>. Même alors, l'autre ne reçoit que le rapport, jamais tes réponses brutes. Tu pourras retirer ton consentement ou effacer l'atlas en tout temps."}</p>
    ${!horsLigne ? `<label class="option ${S.consent ? "coche" : ""}" style="margin:1rem 0"><input type="checkbox" id="consent" ${S.consent ? "checked" : ""}><span>J'accepte que mes réponses soient mises en commun dans un rapport partagé, lorsque l'autre personne aura aussi consenti.</span></label>` : ""}
    <p id="msg" class="sous" role="alert"></p>
    <div class="actions"><button class="btn or" data-act="soumettre">${horsLigne ? "Générer mon code" : "Envoyer mes réponses"}</button></div>
  </div>`;
}

function validerEtape() {
  const e = ETAPES[S.etape];
  const manque = [];
  if (e.id === "lien") {
    if (!S.rep.prenom.trim()) manque.push("ton prénom ou pseudonyme");
    if (!S.rep.nature.actuelle) manque.push("la question 36");
  } else if (["A", "B", "C", "D", "E"].includes(e.id)) {
    const sec = SECTIONS.find((s) => s.id === e.id);
    app.querySelectorAll(".item.manquant").forEach((x) => x.classList.remove("manquant"));
    let premier = null;
    for (const [n] of sec.items) {
      const it = S.rep.items["q" + n];
      if (!it || (it.v == null && !it.inconnu)) {
        const el = document.getElementById("item-q" + n);
        el?.classList.add("manquant");
        premier = premier || el;
      }
    }
    if (premier) { premier.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Indique au moins ton « vécu » pour chaque question (ou « ? »)."); return false; }
  } else if (e.id === "vision") {
    if (!S.rep.nature.souhaitee) manque.push("la question 37");
    if (S.rep.nature.dispo == null) manque.push("la question 38");
  }
  if (manque.length) { toast("Il manque : " + manque.join(", ")); return false; }
  return true;
}

// ------------------------------------------------------------------ envoi / attente
async function soumettre() {
  const msg = document.getElementById("msg");
  if (S.session?.horsLigne) {
    const code = await encoder(assainir(S.rep));
    S.codeReponses = code; S.soumis = true; sauver();
    return vueHorsLigneCode();
  }
  const consent = document.getElementById("consent")?.checked || false;
  S.consent = consent;
  msg.textContent = "Envoi en cours…";
  try {
    await api("soumettre", { code: S.session.code, jeton: S.session.jeton, reponses: assainir(S.rep), consentement: consent });
    S.soumis = true; sauver();
    vueAttente();
  } catch (e) { msg.textContent = e.message; }
}

function arreterSondage() { if (sondage) { clearInterval(sondage); sondage = null; } }

async function vueAttente() {
  const { code, jeton } = S.session;
  afficher(`
  <div class="carte apparait">
    <div class="surtitre">Écran 4 · Notre miroir</div>
    <h2>Le point de rencontre</h2>
    <p class="sous">Code de jumelage <strong>${esc(code)}</strong>. Cette page se met à jour toute seule.</p>
    <div id="etat" class="statuts"><p><span class="pulse"></span>Lecture de l'état…</p></div>
    <div id="partage-autre"></div>
    <div class="actions">
      <button class="btn secondaire petit" data-act="modifier">Modifier mes réponses</button>
      <button class="btn secondaire petit" data-act="copier" data-texte="${esc(lienReprise(code, jeton))}">Copier mon lien de reprise</button>
      <button class="btn danger petit" data-act="effacer">Effacer cet atlas</button>
    </div>
  </div>`, 4);
  const tic = async () => {
    try {
      const e = await api("etat", { code, jeton });
      S.consent = e.moi.consentement; sauver();
      const st = (p, titre, moi) => `<div class="statut"><h3>${esc(titre)}</h3>
        <p><span class="pastille ${p.present ? "ok" : ""}"></span>${p.present ? "A rejoint l'atlas" : "N'a pas encore rejoint"}</p>
        <p><span class="pastille ${p.soumis ? "ok" : ""}"></span>${p.soumis ? "Questionnaire complété" : "Questionnaire en cours"}</p>
        <p><span class="pastille ${p.consentement ? "ok" : ""}"></span>${p.consentement ? "Consent à la mise en commun" : "N'a pas (encore) consenti"}</p>
        ${moi && p.soumis ? `<button class="btn petit ${p.consentement ? "secondaire" : "or"}" data-act="consentir" data-val="${!p.consentement}">${p.consentement ? "Retirer mon consentement" : "Je consens à la mise en commun"}</button>` : ""}
      </div>`;
      document.getElementById("etat").innerHTML = st(e.moi, "Moi" + (e.moi.prenom ? ` (${e.moi.prenom})` : ""), true) + st(e.autre, e.autre.prenom || "L'autre personne", false);
      document.getElementById("partage-autre").innerHTML = !e.autre.present
        ? `<div class="lien-copie" style="margin-top:1rem"><code>${esc(lienPartage(code))}</code><button class="btn petit" data-act="copier" data-texte="${esc(lienPartage(code))}">Copier le lien à envoyer</button></div>` : "";
      if (e.moi.soumis && e.autre.soumis && e.moi.consentement && e.autre.consentement) {
        arreterSondage();
        const { rapport } = await api("rapport", { code, jeton });
        S.rapport = rapport; sauver();
        vueRapport(rapport);
      }
    } catch (err) {
      document.getElementById("etat").innerHTML = `<p>${esc(err.message)}</p>`;
      if (/Aucun atlas|non reconnue/.test(err.message)) arreterSondage();
    }
  };
  await tic();
  if (!S.rapport || app.querySelector("#etat")) sondage = setInterval(tic, 6000);
}

// ------------------------------------------------------------------ mode sans serveur
async function encoder(obj) {
  const texte = JSON.stringify(obj);
  const enB64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if ("CompressionStream" in window) {
    const flux = new Blob([texte]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    return "ATLASz." + enB64(new Uint8Array(await new Response(flux).arrayBuffer()));
  }
  return "ATLAS." + enB64(new TextEncoder().encode(texte));
}
async function decoder(code) {
  code = String(code || "").trim().replace(/\s+/g, "");
  const [pref, corps] = code.split(".");
  if (!corps || !["ATLAS", "ATLASz"].includes(pref)) throw new Error("Ce code ne ressemble pas à un code de l'Atlas.");
  const b = atob(corps.replace(/-/g, "+").replace(/_/g, "/"));
  const u8 = Uint8Array.from(b, (c) => c.charCodeAt(0));
  if (pref === "ATLASz") {
    const flux = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return JSON.parse(await new Response(flux).text());
  }
  return JSON.parse(new TextDecoder().decode(u8));
}

function vueHorsLigne() {
  afficher(`
  <div class="carte apparait">
    <div class="surtitre">Mode sans serveur</div>
    <h2>Rien n'est stocké en ligne</h2>
    <p>Chaque personne remplit le questionnaire sur son appareil et obtient un <strong>code de réponses</strong>. Vous échangez ensuite vos codes (texto, courriel, en personne) et l'un de vous les fusionne pour produire le rapport.</p>
    <p class="sous">Le bloc sécurité et ton texte privé ne sont jamais inclus dans le code.</p>
    <label class="champ">Contexte</label>
    <div class="options">
      <label class="option coche"><input type="radio" name="mode" value="adulte" checked><span>Adultes</span></label>
      <label class="option"><input type="radio" name="mode" value="jeune"><span>Jeunes (adolescence)</span></label>
    </div>
    <div class="actions">
      <button class="btn or" data-act="horsligne-commencer">Remplir mon questionnaire</button>
      <button class="btn secondaire" data-act="vers-fusion">J'ai déjà deux codes : fusionner</button>
    </div>
  </div>`);
}

function vueHorsLigneCode() {
  afficher(`
  <div class="carte apparait">
    <div class="surtitre">Ton code de réponses</div>
    <h2>Transmets ce code à l'autre personne</h2>
    <textarea readonly style="min-height:140px;font-family:ui-monospace,monospace;font-size:.75rem">${esc(S.codeReponses)}</textarea>
    <div class="actions">
      <button class="btn" data-act="copier" data-texte="${esc(S.codeReponses)}">Copier mon code</button>
      <button class="btn or" data-act="vers-fusion">Fusionner avec le code de l'autre →</button>
    </div>
  </div>`, 4);
}

function vueFusion() {
  afficher(`
  <div class="carte apparait">
    <div class="surtitre">Écran 4 · Notre miroir</div>
    <h2>Fusionner deux codes</h2>
    <label class="champ" for="code1">Code de la première personne</label>
    <textarea id="code1" style="font-family:ui-monospace,monospace;font-size:.75rem">${esc(S.codeReponses || "")}</textarea>
    <label class="champ" for="code2">Code de la deuxième personne</label>
    <textarea id="code2" style="font-family:ui-monospace,monospace;font-size:.75rem"></textarea>
    <p id="msg" class="sous" role="alert"></p>
    <div class="actions"><button class="btn secondaire" data-act="accueil">← Accueil</button><button class="btn or" data-act="fusionner">Produire notre cartographie</button></div>
  </div>`, 4);
}

// ------------------------------------------------------------------ rapport
const EFFETS = [
  { id: "conversation", label: "Avoir LA conversation explicite sur nos attentes", e: { clarte: 30, vision: 12, confiance: 5 } },
  { id: "temps", label: "Plus de temps partagé", e: { complicite: 8, disponibilite: 14, attachement: 5 } },
  { id: "initiatives", label: "Équilibrer les initiatives", e: { reciprocite: 18, engagement: 8 } },
  { id: "desaccords", label: "Apprendre à traverser nos désaccords", e: { confiance: 10, profondeur: 10 } },
  { id: "projets", label: "Lancer un projet commun", e: { projection: 15, complicite: 6, vision: 6 } },
  { id: "limites", label: "Nommer nos limites", e: { confiance: 8, clarte: 10 } },
  { id: "implicites", label: "Retirer les attentes implicites", e: { clarte: 15, reciprocite: 6 } },
  { id: "vulnerabilite", label: "Oser plus de vulnérabilité", e: { profondeur: 14, attachement: 6 } },
];

function radarSVG(dims, proj = null) {
  const N = dims.length, cx = 210, cy = 200, R = 140;
  const pt = (i, val) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / N;
    const rr = (R * (val ?? 0)) / 100;
    return [cx + rr * Math.cos(ang), cy + rr * Math.sin(ang)];
  };
  const poly = (vals) => vals.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(",")).join(" ");
  let s = `<svg class="radar" viewBox="-55 0 530 400" role="img" aria-label="Carte radar des dimensions relationnelles">`;
  for (const k of [25, 50, 75, 100]) s += `<polygon points="${poly(dims.map(() => k))}" fill="none" stroke="#d9ccb4" stroke-width="${k === 100 ? 1.5 : 1}" ${k < 100 ? 'stroke-dasharray="3 4"' : ""}/>`;
  dims.forEach((d, i) => {
    const [x, y] = pt(i, 100), [lx, ly] = pt(i, 122);
    s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e6dcc8"/>`;
    s += `<text x="${lx}" y="${ly}" text-anchor="${Math.abs(lx - cx) < 10 ? "middle" : lx > cx ? "start" : "end"}" dominant-baseline="middle">${esc(d.label)}</text>`;
  });
  if (proj) s += `<polygon points="${poly(proj)}" fill="rgba(184,137,47,.18)" stroke="#b8892f" stroke-width="2" stroke-dasharray="6 4"/>`;
  s += `<polygon points="${poly(dims.map((d) => d.score))}" fill="rgba(29,43,58,.14)" stroke="#1d2b3a" stroke-width="2"/>`;
  dims.forEach((d, i) => { const [x, y] = pt(i, d.score); s += `<circle cx="${x}" cy="${y}" r="3.5" fill="#1d2b3a"/>`; });
  return s + "</svg>";
}

function historiser(rap) {
  try {
    const h = JSON.parse(localStorage.getItem("atlas:historique") || "[]");
    const cleNoms = [rap.noms.a, rap.noms.b].map((x) => x.toLowerCase()).sort().join("&");
    const precedent = h.filter((x) => x.noms === cleNoms && x.date < rap.genereLe.slice(0, 10)).pop();
    if (!h.some((x) => x.noms === cleNoms && x.date === rap.genereLe.slice(0, 10))) {
      h.push({ noms: cleNoms, date: rap.genereLe.slice(0, 10), dims: Object.fromEntries(rap.dimensions.map((d) => [d.id, d.score])) });
      localStorage.setItem("atlas:historique", JSON.stringify(h.slice(-30)));
    }
    return precedent || null;
  } catch { return null; }
}

function vueRapport(R, { demo = false } = {}) {
  const prec = demo ? null : historiser(R);
  const nA = `<span class="nom-a">${esc(R.noms.a)}</span>`, nB = `<span class="nom-b">${esc(R.noms.b)}</span>`;
  const conv = R.convergence, pot = R.potentiel;
  const date = new Date(R.genereLe).toLocaleDateString("fr-CA", { year: "numeric", month: "long", day: "numeric" });
  const quad = (k, titre) => {
    const l = R.leviers[k];
    const items = [...l.communs.map((x) => `<li class="commun">● ${esc(x)} <small>(vous deux)</small></li>`),
      ...l.seulA.map((x) => `<li class="seul-a">○ ${esc(x)} <small>(${esc(R.noms.a)})</small></li>`),
      ...l.seulB.map((x) => `<li class="seul-b">○ ${esc(x)} <small>(${esc(R.noms.b)})</small></li>`)];
    return `<div class="quadrant"><h4>${titre}</h4><ul>${items.join("") || "<li class='sous'>Rien de sélectionné</li>"}</ul></div>`;
  };
  const ouv = Object.entries({ ajouter: "Ajouter", retirer: "Retirer", preserver: "Préserver" })
    .filter(([k]) => R.ouvertes[k].a || R.ouvertes[k].b)
    .map(([k, l]) => `<tr><th>${l}</th><td>${R.ouvertes[k].a ? esc(R.ouvertes[k].a) : "<span class='sous'>—</span>"}</td><td>${R.ouvertes[k].b ? esc(R.ouvertes[k].b) : "<span class='sous'>—</span>"}</td></tr>`).join("");

  afficher(`
  ${demo ? `<div class="alerte info no-print"><strong>Exemple fictif</strong>Camille et Sacha n'existent pas. Ce rapport illustre ce que produit l'atlas.</div>` : ""}
  <div class="rapport-entete apparait">
    <div class="surtitre">Rapport relationnel · ${esc(date)}</div>
    <h1>Notre cartographie</h1>
    <div class="duo">${nA} <span aria-hidden="true">⟷</span> ${nB}</div>
  </div>

  <div class="carte apparait">
    <div class="section-num">1 · PORTRAIT DE LA RELATION ACTUELLE</div>
    <div class="portrait-titre">${esc(R.portrait.titre)}</div>
    <p class="sous">Famille relationnelle : ${esc(R.portrait.famille)}</p>
    <p>${esc(R.portrait.texte)}</p>
  </div>

  <div class="carte apparait">
    <div class="section-num">VÉCU · DÉSIRÉ · POSSIBLE</div>
    <p class="sous">La comparaison de ces trois réalités, pour chacun.</p>
    <div class="deux-col">
      <div><h3>${nA}</h3>${barresTriangle(R.triangles.a, "var(--a)")}</div>
      <div><h3>${nB}</h3>${barresTriangle(R.triangles.b, "var(--b)")}</div>
    </div>
  </div>

  <div class="carte apparait">
    <div class="section-num">2 · NIVEAU D'ENGAGEMENT</div>
    <div class="deux-col" style="margin-top:.8rem">
      <div><span class="badge-niveau">${esc(R.engagement.comportemental.niveau)}</span>Engagement comportemental <span class="sous">· ce que nous faisons</span>
        <p class="sous" style="margin-top:.3rem">${esc(R.noms.a)} ${R.engagement.comportemental.a ?? "–"} · ${esc(R.noms.b)} ${R.engagement.comportemental.b ?? "–"}</p></div>
      <div><span class="badge-niveau">${esc(R.engagement.intentionnel.niveau)}</span>Engagement intentionnel <span class="sous">· ce que nous sommes prêts à faire</span>
        <p class="sous" style="margin-top:.3rem">${esc(R.noms.a)} ${R.engagement.intentionnel.a ?? "–"} · ${esc(R.noms.b)} ${R.engagement.intentionnel.b ?? "–"}</p></div>
    </div>
  </div>

  <div class="carte apparait">
    <div class="section-num">3 · LES DIMENSIONS RELATIONNELLES</div>
    <div class="legende-ab"><span><i style="background:var(--encre)"></i>Ensemble</span><span><i style="background:var(--a)"></i>${esc(R.noms.a)}</span><span><i style="background:var(--b)"></i>${esc(R.noms.b)}</span></div>
    <div class="deux-col">
      <div>${radarSVG(R.dimensions)}</div>
      <div class="dims">${R.dimensions.map((d) => {
        const delta = prec && prec.dims[d.id] != null && d.score != null ? d.score - prec.dims[d.id] : null;
        return `<div class="dim"><span>${esc(d.label)}</span>
        <div class="barre"><div class="rempli" style="width:${d.score ?? 0}%"></div>${d.a != null ? `<div class="marque a" style="left:${d.a}%" title="${esc(R.noms.a)} : ${d.a}"></div>` : ""}${d.b != null ? `<div class="marque b" style="left:${d.b}%" title="${esc(R.noms.b)} : ${d.b}"></div>` : ""}</div>
        <span class="valeur">${d.score ?? "–"}${delta != null && delta !== 0 ? `<span class="delta">${delta > 0 ? "▲ +" : "▼ "}${delta}</span>` : ""}</span></div>`;
      }).join("")}</div>
    </div>
    ${prec ? `<p class="sous" style="margin-top:1rem">▲▼ Variation depuis votre atlas du ${esc(prec.date)}.</p>` : ""}
    <p class="sous" style="margin-top:.6rem">Ces scores résument vos réponses ; ils ne mesurent pas la valeur de votre lien.</p>
  </div>

  <div class="carte apparait">
    <div class="section-num">4 · LA CONVERGENCE DES INTENTIONS</div>
    <div class="intentions" style="margin-top:.8rem">
      <div class="intention a"><small>${esc(conv.a.nom)} · vit actuellement : ${esc(conv.a.actuelle.toLowerCase())}</small><div class="vers">${esc(conv.a.souhaitee)}</div><small>${esc(conv.a.dispoLabel)}</small></div>
      <div class="boussole-mini" aria-hidden="true">🧭</div>
      <div class="intention b"><small>${esc(conv.b.nom)} · vit actuellement : ${esc(conv.b.actuelle.toLowerCase())}</small><div class="vers">${esc(conv.b.souhaitee)}</div><small>${esc(conv.b.dispoLabel)}</small></div>
    </div>
    <p class="interpretation"><strong>Interprétation :</strong> ${esc(conv.interpretation)}</p>
    <h3 style="margin-top:1.3rem">Ce que chacun imaginait de l'autre</h3>
    <table class="miroir-table"><tr><th></th><th>Avait deviné</th><th>En réalité</th><th></th></tr>
      ${conv.perceptions.map((p) => `<tr><td><strong>${esc(p.qui)}</strong> sur ${esc(p.sur)}</td><td>${esc(p.devine)}</td><td>${esc(p.reel)}</td><td>${p.precision == null ? "" : p.precision >= 100 ? "🎯 Juste" : p.precision >= 70 ? "≈ Proche" : p.precision >= 40 ? "? Incertain" : "✗ Méprise"}</td></tr>`).join("")}
    </table>
    ${conv.conditionnelles.length ? `<h3 style="margin-top:1.3rem">Approfondissement</h3><table class="miroir-table"><tr><th>Question</th><th>${esc(R.noms.a)}</th><th>${esc(R.noms.b)}</th></tr>
      ${conv.conditionnelles.map((c) => `<tr><td>${esc(c.texte)}</td><td>${esc(c.a)}</td><td>${esc(c.b)}</td></tr>`).join("")}</table>` : ""}
  </div>

  <div class="carte sombre apparait">
    <div class="surtitre">La nuance centrale · Potentiel ≠ désir ≠ destination</div>
    <h2>${esc(pot.situation.titre)}</h2>
    <p>${esc(pot.situation.texte)}</p>
    <div class="metres">
      <div class="metre"><span class="val">${pot.relationnel ?? "–"}</span><small>Potentiel relationnel<br>(les fondations)</small></div>
      <div class="metre"><span class="val">${pot.amoureux ?? "–"}</span><small>Potentiel amoureux<br>(fondations × attirance mutuelle)</small></div>
      <div class="metre"><span class="val" style="font-size:1.25rem;padding:.45rem 0">${esc(pot.desirReciproque)}</span><small>Désir amoureux réciproque</small></div>
    </div>
    <p style="font-size:.9rem;opacity:.85">Un potentiel n'est pas une promesse, et un désir n'est pas une obligation. Ces trois mesures sont volontairement séparées.</p>
  </div>

  <div class="carte apparait">
    <div class="section-num">NOTRE MIROIR · CONVERGENCES, DIVERGENCES, ZONES INCONNUES</div>
    ${R.miroir.convergences.length ? `<h3 style="margin-top:.8rem">Vous le vivez pareil (et fort)</h3><ul class="liste-puces">${R.miroir.convergences.map((x) => `<li>${esc(x.texte)} <span class="pt a">${x.a}</span> <span class="pt b">${x.b}</span></li>`).join("")}</ul>` : ""}
    ${R.miroir.divergences.length ? `<h3 style="margin-top:1rem">Vous le vivez différemment</h3><ul class="liste-puces">${R.miroir.divergences.map((x) => `<li>${esc(x.texte)} <span class="pt a">${x.a}</span> <span class="pt b">${x.b}</span></li>`).join("")}</ul>` : `<p class="sous" style="margin-top:.8rem">Aucune divergence majeure dans votre perception du vécu commun.</p>`}
    ${R.miroir.inconnues.length ? `<h3 style="margin-top:1rem">Zones inconnues</h3><ul class="liste-puces">${R.miroir.inconnues.map((x) => `<li>${esc(x.texte)} <span class="sous">(« je ne sais pas » : ${esc(x.qui.join(", "))})</span></li>`).join("")}</ul>` : ""}
  </div>

  <div class="deux-col">
    <div class="carte apparait"><div class="section-num">FORCES</div><ul class="liste-puces" style="margin-top:.6rem">${R.forces.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>
    <div class="carte apparait"><div class="section-num">5 · DÉFIS ET POINTS DE TENSION</div><ul class="liste-puces" style="margin-top:.6rem">${(R.tensions.length ? R.tensions : ["Aucune tension majeure ne ressort de vos réponses."]).map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>
  </div>

  ${R.alertes.length ? `<div class="carte apparait"><div class="section-num">SIGNAUX À SURVEILLER</div><p class="sous">Des signaux, pas des verdicts. Ils indiquent où porter votre attention.</p>
    ${R.alertes.map((a) => `<div class="alerte ${a.niveau}"><strong>${a.niveau === "important" ? "⚠️ " : a.niveau === "info" ? "ℹ️ " : "◆ "}${esc(a.titre)}</strong>${esc(a.texte)}</div>`).join("")}</div>` : ""}

  <div class="carte apparait">
    <div class="section-num">6 · LES LEVIERS DE TRANSFORMATION</div>
    <ul class="liste-puces" style="margin:.8rem 0 1rem">${R.recommandations.map((x) => `<li><strong>${esc(x)}</strong></li>`).join("")}</ul>
    <div class="quadrants">${quad("ajouter", "➕ Ajouter")}${quad("retirer", "➖ Retirer")}${quad("modifier", "🔁 Modifier")}${quad("preserver", "🛡️ Préserver")}</div>
    ${ouv ? `<h3 style="margin-top:1.3rem">Dans vos mots</h3><table class="miroir-table"><tr><th></th><th>${esc(R.noms.a)}</th><th>${esc(R.noms.b)}</th></tr>${ouv}</table>` : ""}
  </div>

  <div class="carte apparait">
    <div class="section-num">7 · SCÉNARIOS D'ÉVOLUTION</div>
    <p class="sous">Des possibilités conditionnelles, jamais des prédictions de ce que l'autre finira par vouloir.</p>
    <div class="scenarios">${R.scenarios.map((s) => `<div class="scenario ${s.id}"><h3>${esc(s.titre)}</h3><p class="q">${esc(s.question)}</p><p>${esc(s.texte)}</p>${s.statut ? `<span class="statut-s">${esc(s.statut)}</span>` : ""}</div>`).join("")}</div>
  </div>

  <div class="carte apparait no-print">
    <div class="section-num">LE LABORATOIRE DE TRANSFORMATION</div>
    <h2>Et si nous changions certaines choses ?</h2>
    <p class="sous">Active des leviers et observe comment la carte pourrait se déplacer (pointillés dorés). L'effet est pondéré par la disponibilité la plus faible des deux : un lien ne se transforme qu'à deux.</p>
    <div class="labo">
      <div class="puces" style="flex-direction:column;align-items:stretch">${EFFETS.map((e) => `<button type="button" class="puce" data-act="labo" data-id="${e.id}" aria-pressed="false">${esc(e.label)}</button>`).join("")}</div>
      <div><div id="labo-radar">${radarSVG(R.dimensions)}</div><p id="labo-texte" class="sous"></p></div>
    </div>
  </div>

  <div class="carte apparait">
    <div class="section-num">CARTES DE CONVERSATION</div>
    <p class="sous">Retournez une carte à la fois. Une personne lit, l'autre répond, sans interrompre.</p>
    <div class="cartes-conv">${R.cartes.map((c, i) => `<button type="button" class="carte-conv" data-act="retourner"><div class="interieur"><div class="face">Carte ${i + 1}<small>toucher pour retourner</small></div><div class="dos">${esc(c)}</div></div></button>`).join("")}</div>
  </div>

  <div class="carte apparait no-print">
    <div class="section-num">ET MAINTENANT ?</div>
    <div class="actions">
      <button class="btn" data-act="imprimer">Exporter en PDF / imprimer</button>
      <button class="btn secondaire" data-act="copier-resume">Copier un résumé texte</button>
    </div>
    <p style="margin-top:1.2rem"><strong>Refaire l'atlas plus tard</strong> pour voir le lien bouger. Ajoute un rappel à ton agenda :</p>
    <div class="actions" style="margin-top:.4rem">
      ${[30, 60, 90].map((j) => `<button class="btn petit secondaire" data-act="ics" data-jours="${j}">📅 Dans ${j} jours</button>`).join("")}
    </div>
    ${!demo && S.session && !S.session.horsLigne ? `<p style="margin-top:1.2rem" class="sous">Votre atlas reste accessible avec vos liens de reprise. Vous pouvez l'effacer définitivement du serveur :</p>
      <div class="actions" style="margin-top:.4rem"><button class="btn danger petit" data-act="consentir" data-val="false">Retirer mon consentement</button><button class="btn danger petit" data-act="effacer">Effacer cet atlas du serveur</button></div>` : ""}
    <div class="actions"><button class="btn secondaire petit" data-act="accueil">← Accueil</button></div>
  </div>`, 5);
  S._rapportAffiche = R;
  S._labo = new Set();
}

function majLabo() {
  const R = S._rapportAffiche;
  const f = R.labo.facteur;
  const proj = R.dimensions.map((d) => {
    let gain = 0;
    for (const id of S._labo) gain += (EFFETS.find((e) => e.id === id).e[d.id] || 0);
    const base = d.score ?? 0;
    return Math.min(100, Math.round(base + gain * f * (1 - base / 130)));
  });
  document.getElementById("labo-radar").innerHTML = radarSVG(R.dimensions, S._labo.size ? proj : null);
  const t = document.getElementById("labo-texte");
  if (!S._labo.size) { t.textContent = ""; return; }
  if (f === 0) { t.textContent = "Une des deux personnes ne souhaite pas cette évolution : aucun levier ne peut produire d'effet sans elle. C'est la règle du consentement, appliquée à la carte."; return; }
  const gains = R.dimensions.map((d, i) => [d.label, proj[i] - (d.score ?? 0)]).filter(([, g]) => g > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  t.textContent = `Simulation conditionnelle : ${gains.map(([l, g]) => `${l} +${g}`).join(", ")}. ${f < 1 ? `L'effet est réduit (×${f.toFixed(2)}) parce que la disponibilité n'est pas maximale des deux côtés.` : ""}`;
}

function resumeTexte(R) {
  const L = [];
  L.push(`L'ATLAS DES RELATIONS — ${R.noms.a} & ${R.noms.b}`, new Date(R.genereLe).toLocaleDateString("fr-CA"), "");
  L.push(`1. Portrait : ${R.portrait.titre}`, R.portrait.texte, "");
  L.push(`2. Engagement : comportemental ${R.engagement.comportemental.niveau} · intentionnel ${R.engagement.intentionnel.niveau}`, "");
  L.push("3. Dimensions : " + R.dimensions.map((d) => `${d.label} ${d.score ?? "–"}`).join(" · "), "");
  L.push(`4. Intentions : ${R.noms.a} → ${R.convergence.a.souhaitee} | ${R.noms.b} → ${R.convergence.b.souhaitee}`, R.convergence.interpretation, "");
  L.push(`Potentiel ≠ désir : ${R.potentiel.situation.titre}`, "");
  L.push("5. Tensions :", ...R.tensions.map((x) => "- " + x), "");
  if (R.alertes.length) L.push("Signaux :", ...R.alertes.map((a) => "- " + a.titre), "");
  L.push("6. Leviers :", ...R.recommandations.map((x) => "- " + x), "");
  L.push("7. Scénarios :", ...R.scenarios.map((s) => `- ${s.titre} : ${s.texte}`), "");
  L.push("Cartes de conversation :", ...R.cartes.map((c) => "- " + c));
  return L.join("\n");
}

function telechargerICS(jours) {
  const d = new Date(Date.now() + jours * 864e5);
  const pad = (n) => String(n).padStart(2, "0");
  const jour = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Atlas des relations//FR", "BEGIN:VEVENT",
    `UID:atlas-${Date.now()}@atlas`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${jour}T190000`, `DTEND:${jour}T200000`,
    "SUMMARY:Refaire notre Atlas des relations",
    `DESCRIPTION:${jours} jours ont passé. Qu'est-ce qui a bougé dans notre lien ? ${location.origin}${location.pathname}`,
    `URL:${location.origin}${location.pathname}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = `atlas-rappel-${jours}j.ics`;
  a.click();
}

// ------------------------------------------------------------------ démo
function reponsesDemo(prenom, profilVecu, nature, extra = {}) {
  const items = {};
  for (let n = 1; n <= 32; n++) {
    const [v, i, e] = profilVecu(n);
    items["q" + n] = v === "?" ? { v: null, inconnu: true, i, e } : { v, i, e };
  }
  return { prenom, mode: "adulte", items, nature, cond: {}, leviers: { ajouter: [], retirer: [], modifier: [], preserver: [] }, ouvertes: {}, partage: {}, ...extra };
}
function demo() {
  const camille = reponsesDemo("Camille", (n) => {
    const base = { 1: 4, 2: 4, 3: 4, 4: 4, 5: 3, 6: 4, 7: 3, 8: 4, 9: 3, 10: 2, 11: 3, 12: 4, 13: 3, 14: 3, 15: 4, 16: 4, 17: 4, 18: 3, 19: 4, 20: 4, 21: 4, 22: 4, 23: 3, 24: 4, 25: 4, 26: 4, 27: 4, 28: 4, 29: 4, 30: 3, 31: 3, 32: 3 }[n];
    return [base, n === 10 ? 4 : 3, [10, 24, 28, 29].includes(n) ? 1 : 0];
  }, { actuelle: "amitie_proche", souhaitee: "explorer_amour", dispo: 4, perception: "explorer_amour", attirance: { intellectuelle: 4, emotionnelle: 4, romantique: 3, physique: 2 } }, {
    cond: { exclusivite: 1, intimite: 0, famille: 3 },
    leviers: { ajouter: ["temps", "conversations", "clarte"], retirer: ["non_dits", "ambiguite"], modifier: ["frequence"], preserver: ["complicite", "humour", "amitie"] },
    ouvertes: { ajouter: "Plus de temps à deux, juste nous, sans écran.", preserver: "Nos fous rires et notre liberté." }, partage: { ajouter: true, preserver: true },
  });
  const sacha = reponsesDemo("Sacha", (n) => {
    const base = { 1: 3, 2: 4, 3: 4, 4: 4, 5: 3, 6: 4, 7: 3, 8: 4, 9: 3, 10: 2, 11: 3, 12: 4, 13: 4, 14: 2, 15: 3, 16: 2, 17: 4, 18: 2, 19: 3, 20: 3, 21: 4, 22: 4, 23: 2, 24: 3, 25: 2, 26: 1, 27: 4, 28: 2, 29: 2, 30: 3, 31: 2, 32: 2 }[n];
    if (n === 9) return ["?", 3, 1];
    return [base, n === 12 ? 4 : 3, [4, 5, 30].includes(n) ? 1 : 0];
  }, { actuelle: "amitie_proche", souhaitee: "approfondir_amitie", dispo: 2, perception: "preserver", attirance: { intellectuelle: 4, emotionnelle: 3, romantique: 1, physique: 1 } }, {
    leviers: { ajouter: ["projets", "conversations", "jeu"], retirer: ["implicites"], modifier: ["communication"], preserver: ["complicite", "liberte", "amitie"] },
    ouvertes: { ajouter: "Un projet créatif ensemble, peut-être un voyage.", retirer: "Les attentes que je devine sans qu'on se les dise." }, partage: { ajouter: true, retirer: true },
  });
  vueRapport(analyser(camille, sacha), { demo: true });
}

// ------------------------------------------------------------------ événements
app.addEventListener("click", async (ev) => {
  const t = ev.target.closest("[data-act]");
  if (!t) return;
  const act = t.dataset.act;

  if (act === "accueil") return accueil();
  if (act === "vers-creer") return vueCreer();
  if (act === "vers-rejoindre") return vueRejoindre();
  if (act === "vers-horsligne") return vueHorsLigne();
  if (act === "vers-fusion") return vueFusion();
  if (act === "demo") return demo();
  if (act === "copier") return copier(t.dataset.texte);
  if (act === "imprimer") return window.print();
  if (act === "ics") return telechargerICS(+t.dataset.jours);
  if (act === "copier-resume") return copier(resumeTexte(S._rapportAffiche), "Résumé copié");
  if (act === "retourner") return t.classList.toggle("retournee");

  if (act === "creer") {
    const mode = app.querySelector("input[name=mode]:checked")?.value || "adulte";
    t.disabled = true;
    try {
      const r = await api("creer", { mode });
      S = { session: { code: r.code, jeton: r.jeton, role: r.role, mode: r.mode }, rep: { ...nouvellesReponses(), mode: r.mode }, etape: 0, soumis: false };
      sauver(); vueCodeCree();
    } catch (e) { t.disabled = false; toast(e.message); }
    return;
  }
  if (act === "commencer") return vueEtape();
  if (act === "rejoindre") {
    const code = document.getElementById("code").value.trim().toUpperCase();
    const msg = document.getElementById("msg");
    if (!/^[A-Z2-9]{6}$/.test(code)) { msg.textContent = "Le code compte six caractères (lettres et chiffres)."; return; }
    const existant = charger(code);
    if (existant?.session?.jeton) { S = existant; return S.soumis ? vueAttente() : vueEtape(); }
    try {
      const r = await api("rejoindre", { code });
      S = { session: { code, jeton: r.jeton, role: r.role, mode: r.mode }, rep: { ...nouvellesReponses(), mode: r.mode }, etape: 0, soumis: false };
      sauver();
      afficher(`<div class="carte apparait"><div class="surtitre">Bienvenue dans l'atlas ${esc(code)}</div><h2>Avant de commencer</h2>
        <p>Réponds seul·e, honnêtement, sans consulter l'autre personne. Rien ne sera partagé sans ton consentement.</p>
        <div class="carte prive"><div class="surtitre">🔒 Ton lien de reprise personnel</div><p>Garde-le pour revenir à tes réponses depuis un autre appareil. Ne le partage pas.</p>
        <div class="lien-copie"><code>${esc(lienReprise(code, r.jeton))}</code><button class="btn petit secondaire" data-act="copier" data-texte="${esc(lienReprise(code, r.jeton))}">Copier</button></div></div>
        <div class="actions"><button class="btn or" data-act="commencer">Commencer →</button></div></div>`);
    } catch (e) { msg.textContent = e.message; }
    return;
  }
  if (act === "reprendre") {
    const d = charger(t.dataset.code);
    if (d) { S = d; if (S.rapport && !S.session?.horsLigne) return vueAttente(); return S.soumis ? (S.session?.horsLigne ? vueHorsLigneCode() : vueAttente()) : vueEtape(); }
    return;
  }
  if (act === "horsligne-commencer") {
    const mode = app.querySelector("input[name=mode]:checked")?.value || "adulte";
    S = { session: { code: "LOCAL", horsLigne: true, mode }, rep: { ...nouvellesReponses(), mode }, etape: 0, soumis: false };
    sauver(); return vueEtape();
  }
  if (act === "fusionner") {
    const msg = document.getElementById("msg");
    try {
      const a = await decoder(document.getElementById("code1").value);
      const b = await decoder(document.getElementById("code2").value);
      const rap = analyser(a, b);
      S.rapport = rap; sauver();
      vueRapport(rap);
    } catch (e) { msg.textContent = e.message || "Code illisible."; }
    return;
  }
  if (act === "precedent") {
    if (S.etape === 0) return accueil();
    S.etape--; sauver(); return vueEtape();
  }
  if (act === "suivant") {
    if (!validerEtape()) return;
    S.etape = Math.min(ETAPES.length - 1, S.etape + 1); sauver(); return vueEtape();
  }
  if (act === "modifier") { S.etape = 0; S.soumis = false; sauver(); return vueEtape(); }
  if (act === "soumettre") return soumettre();
  if (act === "consentir") {
    try {
      await api("consentement", { code: S.session.code, jeton: S.session.jeton, valeur: t.dataset.val === "true" });
      S.consent = t.dataset.val === "true"; if (!S.consent) S.rapport = null; sauver();
      toast(S.consent ? "Consentement donné" : "Consentement retiré");
      return vueAttente();
    } catch (e) { return toast(e.message); }
  }
  if (act === "effacer") {
    if (!confirm("Effacer définitivement cet atlas du serveur, pour les deux personnes ? Cette action est irréversible.")) return;
    try {
      await api("effacer", { code: S.session.code, jeton: S.session.jeton });
      localStorage.removeItem(cle()); localStorage.removeItem("atlas:dernier");
      S = { session: null, rep: nouvellesReponses(), etape: 0, soumis: false };
      toast("Atlas effacé"); return accueil();
    } catch (e) { return toast(e.message); }
  }

  // --- réponses
  if (act === "val") {
    const { q, k } = t.dataset;
    const it = (S.rep.items[q] = S.rep.items[q] || {});
    if (t.dataset.val === "?") { it.v = null; it.inconnu = !it.inconnu; }
    else {
      const val = +t.dataset.val;
      it[k] = it[k] === val ? null : val;
      if (k === "v") it.inconnu = false;
    }
    t.closest(".segments").querySelectorAll(".seg").forEach((b) => {
      b.setAttribute("aria-pressed", b.dataset.val === "?" ? String(!!it.inconnu) : String(it[b.dataset.k] === +b.dataset.val));
    });
    const et = document.getElementById(`et-${q}-${k}`); if (et) et.textContent = etiquetteItem(q, k);
    document.getElementById("item-" + q)?.classList.remove("manquant");
    sauver(); return;
  }
  if (act === "attirance" || act === "securite") {
    const val = +t.dataset.val, id = t.dataset.id;
    const cible = act === "attirance" ? S.rep.nature.attirance : S.rep.securite;
    cible[id] = cible[id] === val ? undefined : val;
    t.parentElement.querySelectorAll(".seg").forEach((b) => b.setAttribute("aria-pressed", String(cible[id] === +b.dataset.val)));
    sauver(); return;
  }
  if (act === "levier") {
    const arr = S.rep.leviers[t.dataset.k];
    const i = arr.indexOf(t.dataset.id);
    i >= 0 ? arr.splice(i, 1) : arr.push(t.dataset.id);
    t.setAttribute("aria-pressed", String(i < 0)); sauver(); return;
  }
  if (act === "labo") {
    const id = t.dataset.id;
    S._labo.has(id) ? S._labo.delete(id) : S._labo.add(id);
    t.setAttribute("aria-pressed", String(S._labo.has(id)));
    return majLabo();
  }
});

app.addEventListener("input", (ev) => {
  const t = ev.target;
  if (t.dataset.champ) { S.rep[t.dataset.champ] = t.value; sauver(); }
  if (t.dataset.ouverte) { S.rep.ouvertes[t.dataset.ouverte] = t.value; sauver(); }
  if (t.id === "code") t.value = t.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
});

app.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.type === "radio") {
    t.closest(".options")?.querySelectorAll(".option").forEach((o) => o.classList.toggle("coche", o.querySelector("input").checked));
    const cible = t.dataset.cible;
    if (cible === "nature") {
      const val = t.name === "dispo" ? +t.value : t.value;
      S.rep.nature[t.name] = val;
      if (t.name === "souhaitee" || t.name === "actuelle") {
        const bloc = document.getElementById("bloc-cond");
        if (bloc) bloc.innerHTML = blocCond();
      }
    } else if (cible === "cond") {
      S.rep.cond[t.name.replace("cond-", "")] = +t.value;
    }
    sauver();
  }
  if (t.type === "checkbox" && t.dataset.partage) { S.rep.partage[t.dataset.partage] = t.checked; sauver(); }
  if (t.type === "checkbox" && t.id === "consent") t.closest(".option").classList.toggle("coche", t.checked);
});

// ------------------------------------------------------------------ démarrage
(async function demarrer() {
  const p = new URLSearchParams(location.search);
  const code = (p.get("code") || "").toUpperCase();
  const jeton = p.get("cle");
  if (code && jeton) {
    history.replaceState(null, "", location.pathname); // retirer la clé de la barre d'adresse
    const local = charger(code);
    try {
      const e = await api("etat", { code, jeton });
      S = local && local.session?.jeton === jeton ? local : { session: { code, jeton, role: e.role, mode: e.mode }, rep: { ...nouvellesReponses(), mode: e.mode }, etape: 0, soumis: e.moi.soumis };
      sauver();
      return S.soumis || e.moi.soumis ? vueAttente() : vueEtape();
    } catch (err) { toast(err.message); return accueil(); }
  }
  if (code) { history.replaceState(null, "", location.pathname); return vueRejoindre(code); }
  if (p.has("demo")) return demo();
  accueil();
})();
