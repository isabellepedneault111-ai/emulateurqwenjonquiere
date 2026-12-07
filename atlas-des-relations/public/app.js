// L'Atlas des relations — application
import {
  SECTIONS, ECHELLES, NATURE_ACTUELLE, NATURE_SOUHAITEE, DISPONIBILITE, ATTIRANCES,
  CONDITIONNELLES, LEVIERS, SECURITE, RESSOURCES, FIL_QUESTIONS, BOUCLE, POULS,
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
const ECRANS = ["Découvrir le lien", "Mon expérience", "Ma vision", "Notre miroir", "Notre cartographie", "Notre fil"];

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
    <div class="actions" style="margin-top:.4rem"><button class="btn" data-act="reprendre" data-code="${esc(reprise.session.code)}">Reprendre où j'en étais</button>
    ${!reprise.session.horsLigne ? `<button class="btn or" data-act="reprendre-fil" data-code="${esc(reprise.session.code)}">✍️ Ouvrir notre fil</button>` : ""}</div></div>` : ""}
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
      <button class="btn or petit" data-act="vers-fil">✍️ Notre fil</button>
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
    ${!demo && S.session && !S.session.horsLigne ? `<p style="margin-top:.6rem"><strong>Continuer à deux, dans la durée.</strong> Des rendez-vous d'écriture protégés : lettres scellées, votre boucle, le pouls du lien, des petits mots.</p>
    <div class="actions" style="margin-top:.4rem"><button class="btn or" data-act="vers-fil">✍️ Ouvrir notre fil →</button></div>` : ""}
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

// ------------------------------------------------------------------ notre fil
const COULEUR = (role) => (role === "a" ? "var(--a)" : "var(--b)");
const ICONES = { question: "✉️", boucle: "🔄", pouls: "💓", mot: "🕊️" };
const NOMS_TYPE = { question: "Lettres scellées", boucle: "Notre boucle", pouls: "Le pouls", mot: "Petit mot" };
const FREQ = { semaine: "chaque semaine", deux_semaines: "aux deux semaines", mois: "chaque mois", libre: "au besoin" };
let FIL = null;

const nomMoi = () => FIL?.noms?.moi || S.rep?.prenom || "Moi";
const nomAutre = () => FIL?.noms?.autre || "L'autre";
const couleurMoi = () => COULEUR(S.session.role);
const couleurAutre = () => COULEUR(S.session.role === "a" ? "b" : "a");
const quand = (t) => new Date(t).toLocaleDateString("fr-CA", { day: "numeric", month: "long" });

async function chargerFil() {
  FIL = await api("fil", { code: S.session.code, jeton: S.session.jeton, prenom: S.rep?.prenom || "" });
  if (FIL.role && !S.session.role) { S.session.role = FIL.role; sauver(); }
  return FIL;
}

function statutRdv(r) {
  if (r.type === "mot") return r.parMoi ? (r.autre?.reflet ? "💬 Réponse reçue" : "Envoyé") : (r.moi?.reflet ? "Tu as répondu" : "✨ Nouveau mot pour toi");
  if (r.revele) {
    const refletAttendu = !r.moi?.reflet;
    return refletAttendu ? "🔓 Révélé · écris ton reflet" : "🔓 Révélé";
  }
  if (!r.moi?.contenu) return r.autre?.ecrit ? "✍️ L'autre a écrit, à toi" : "✍️ À toi d'écrire";
  return "🔒 Scellé · en attente de l'autre";
}

function graphePouls(rdvs) {
  const pts = rdvs.filter((r) => r.type === "pouls" && r.revele).sort((a, b) => a.cree - b.cree);
  if (!pts.length) return "";
  const W = 300, H = 90, pad = 12;
  const x = (i) => (pts.length === 1 ? W / 2 : pad + (i * (W - 2 * pad)) / (pts.length - 1));
  const y = (v) => H - pad - ((v ?? 0) * (H - 2 * pad)) / 10;
  const ligne = (cote, id, couleur) => {
    const p = pts.map((r, i) => (r[cote]?.contenu?.[id] != null ? `${x(i).toFixed(1)},${y(r[cote].contenu[id]).toFixed(1)}` : null)).filter(Boolean);
    return `<polyline points="${p.join(" ")}" fill="none" stroke="${couleur}" stroke-width="2.5" stroke-linejoin="round"/>` +
      p.map((q) => `<circle cx="${q.split(",")[0]}" cy="${q.split(",")[1]}" r="3.5" fill="${couleur}"/>`).join("");
  };
  return `<div class="carte apparait"><div class="section-num">LE POULS DE NOTRE LIEN</div>
    <div class="legende-ab"><span><i style="background:${couleurMoi()}"></i>${esc(nomMoi())}</span><span><i style="background:${couleurAutre()}"></i>${esc(nomAutre())}</span></div>
    <div class="pouls-grille">${POULS.map((p) => `<div><p class="pouls-titre">${esc(p.label)}</p>
      <svg viewBox="0 0 ${W} ${H}" class="pouls-svg" role="img" aria-label="${esc(p.label)}">
        <line x1="0" x2="${W}" y1="${y(5)}" y2="${y(5)}" stroke="#e6dcc8" stroke-dasharray="3 4"/>
        ${ligne("moi", p.id, couleurMoi())}${ligne("autre", p.id, couleurAutre())}</svg></div>`).join("")}</div>
    <p class="sous">${pts.length} mise${pts.length > 1 ? "s" : ""} à jour, du ${quand(pts[0].cree)} au ${quand(pts[pts.length - 1].cree)}. Échelle de 0 à 10.</p></div>`;
}

async function vueFil() {
  afficher(`<div class="carte"><p><span class="pulse"></span>Ouverture de votre fil…</p></div>`, 6);
  try { await chargerFil(); } catch (e) { return afficher(`<div class="carte"><p>${esc(e.message)}</p><button class="btn secondaire" data-act="accueil">← Accueil</button></div>`, 6); }
  rendreFil();
  sondage = setInterval(async () => {
    if (!document.getElementById("liste-fil") || document.activeElement?.matches("input,textarea,select")) return;
    try { const avant = JSON.stringify(FIL.rdvs); await chargerFil(); if (JSON.stringify(FIL.rdvs) !== avant) rendreFil(true); } catch { /* réseau */ }
  }, 15000);
}

function rendreFil(silencieux = false) {
  const r = FIL.rythme;
  const html = `
  <div class="rapport-entete apparait">
    <div class="surtitre">Rendez-vous d'écriture protégés · atlas ${esc(S.session.code)}</div>
    <h1>Notre fil</h1>
    <div class="duo"><span style="color:${couleurMoi()};font-weight:700">${esc(nomMoi())}</span> <span aria-hidden="true">⟷</span> <span style="color:${couleurAutre()};font-weight:700">${esc(nomAutre())}</span></div>
  </div>
  ${!FIL.noms?.moi ? `<div class="carte apparait"><label class="champ" for="prenom-fil">Ton prénom ou pseudonyme, pour signer tes écrits</label>
    <div class="rythme"><input type="text" id="prenom-fil" maxlength="40" style="flex:1"><button class="btn petit" data-act="fil-prenom">Enregistrer</button></div></div>` : ""}
  ${!FIL.autrePresent ? `<div class="alerte info"><strong>L'autre personne n'a pas encore rejoint l'atlas.</strong>Tu peux déjà proposer un rendez-vous : elle le trouvera en arrivant.
    <div class="lien-copie"><code>${esc(lienPartage(S.session.code))}</code><button class="btn petit" data-act="copier" data-texte="${esc(lienPartage(S.session.code))}">Copier le lien</button></div></div>` : ""}
  <details class="carte pacte apparait" ${FIL.rdvs.length ? "" : "open"}>
    <summary><strong>Notre pacte d'écriture</strong> <span class="sous">· à relire avant chaque rendez-vous</span></summary>
    <ol class="liste-puces" style="margin-top:.8rem">
      <li><strong>J'écris au « je »</strong> : ce que je vis, pas ce que l'autre est.</li>
      <li><strong>Les réponses sont scellées</strong> : personne ne lit avant que les deux aient écrit. Personne n'écrit en réaction à l'autre.</li>
      <li><strong>Après la révélation, je commence par un reflet</strong> : ce que j'ai compris, avant ce que j'en pense.</li>
      <li><strong>On a le droit de dire « pas maintenant ».</strong> Un rendez-vous ne s'impose pas.</li>
      <li><strong>Le fil prépare la conversation, il ne la remplace pas.</strong> Ce qui est lourd se reprend de vive voix.</li>
    </ol>
    <p class="sous">Si tu as peur de la réaction de l'autre, ces exercices ne sont pas adaptés. Parles-en à quelqu'un : SOS violence conjugale 1 800 363-9010 · Tel-jeunes 1 800 263-2266 · Info-Social 811.</p>
  </details>

  <div class="carte apparait">
    <div class="section-num">PROPOSER UN RENDEZ-VOUS</div>
    <div class="grille" style="margin-top:.8rem">
      <button class="choix" data-act="fil-nouveau" data-type="question"><span class="ico">✉️</span><h3>Lettres scellées</h3><p>Choisissez 1 à 3 questions. Chacun écrit, puis tout se révèle en même temps.</p></button>
      <button class="choix" data-act="fil-nouveau" data-type="boucle"><span class="ico">🔄</span><h3>Notre boucle</h3><p>Chacun écrit sa moitié du cercle qui tourne entre vous. L'adversaire, c'est la boucle, pas l'autre.</p></button>
      <button class="choix" data-act="fil-nouveau" data-type="pouls"><span class="ico">💓</span><h3>Le pouls</h3><p>Une mise à jour en deux minutes : sécurité, engagement perçu, crainte, liberté.</p></button>
      <button class="choix" data-act="fil-nouveau" data-type="mot"><span class="ico">🕊️</span><h3>Petit mot</h3><p>Un message direct, sans sceau. Pour remercier, rassurer, nommer.</p></button>
    </div>
  </div>

  <div class="carte apparait">
    <div class="section-num">NOTRE RYTHME</div>
    <p style="margin-top:.5rem">${r?.prochain ? `Prochain rendez-vous : <strong>${esc(new Date(r.prochain).toLocaleString("fr-CA", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</strong>, puis ${esc(FREQ[r.frequence] || "au besoin")}.` : "Aucun rendez-vous fixé. Un rythme régulier, même court, protège mieux le lien qu'une grande conversation en temps de crise."}</p>
    <div class="rythme">
      <input type="datetime-local" id="rdv-date" value="${esc(r?.prochain || "")}" aria-label="Date du prochain rendez-vous">
      <select id="rdv-freq" aria-label="Fréquence">${Object.entries(FREQ).map(([k, l]) => `<option value="${k}" ${r?.frequence === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <button class="btn petit" data-act="fil-rythme">Fixer</button>
      ${r?.prochain ? `<button class="btn petit secondaire" data-act="fil-ics">📅 Ajouter à mon agenda</button>` : ""}
    </div>
  </div>

  ${graphePouls(FIL.rdvs)}

  <div class="carte apparait" id="liste-fil">
    <div class="section-num">NOTRE HISTOIRE ÉCRITE</div>
    ${FIL.rdvs.length ? `<div class="liste-rdv">${FIL.rdvs.map((x) => `
      <button class="rdv-ligne ${/À toi|à toi|Nouveau|reflet/.test(statutRdv(x)) ? "a-faire" : ""}" data-act="fil-ouvrir" data-id="${esc(x.id)}">
        <span class="rdv-ico">${ICONES[x.type]}</span>
        <span class="rdv-corps"><strong>${esc(NOMS_TYPE[x.type])}</strong>${x.type === "question" ? `<span class="sous"> · ${esc(x.questions[0])}${x.questions.length > 1 ? ` (+${x.questions.length - 1})` : ""}</span>` : ""}
          <small>${esc(quand(x.cree))} · proposé par ${x.parMoi ? "toi" : esc(nomAutre())}</small></span>
        <span class="rdv-statut">${statutRdv(x)}</span>
      </button>`).join("")}</div>` : `<p class="sous" style="margin-top:.6rem">Votre fil est vide. Le premier rendez-vous est souvent le plus difficile à proposer… et le plus précieux.</p>`}
  </div>
  <div class="actions no-print">
    <button class="btn secondaire petit" data-act="accueil">← Accueil</button>
    ${S.rapport ? `<button class="btn secondaire petit" data-act="vers-rapport">Revoir notre cartographie</button>` : ""}
  </div>`;
  if (silencieux) { const y = scrollY; app.innerHTML = html; scrollTo(0, y); majFil(6); }
  else { const s = sondage; sondage = null; afficher(html, 6); sondage = s; }
}

function vueNouveau(type) {
  if (type === "question") {
    const suggestions = (S.rapport?.cartes || []).slice(0, 4);
    return afficher(`
    <div class="carte apparait">
      <div class="surtitre">✉️ Lettres scellées</div>
      <h2>Choisissez vos questions</h2>
      <p class="sous">Jusqu'à trois. Vous y répondrez tous les deux, chacun de votre côté, et tout sera révélé en même temps.</p>
      ${suggestions.length ? `<h3 style="margin-top:1rem">Suggérées par votre cartographie</h3><div class="puces">${suggestions.map((q) => `<button type="button" class="puce" data-act="fil-q" data-q="${esc(q)}" aria-pressed="false">${esc(q)}</button>`).join("")}</div>` : ""}
      ${FIL_QUESTIONS.map((c) => `<h3 style="margin-top:1.2rem">${esc(c.cat)}</h3><div class="puces">${c.items.map((q) => `<button type="button" class="puce" data-act="fil-q" data-q="${esc(q)}" aria-pressed="false">${esc(q)}</button>`).join("")}</div>`).join("")}
      <label class="champ" for="q-perso">Ou écris ta propre question</label>
      <input type="text" id="q-perso" maxlength="300" placeholder="Ce que je n'ose pas te demander de vive voix…">
      <p id="msg" class="sous" role="alert"></p>
      <div class="actions fin"><button class="btn secondaire" data-act="vers-fil">← Notre fil</button><button class="btn or" data-act="fil-creer" data-type="question">Proposer ce rendez-vous</button></div>
    </div>`, 6);
  }
  if (type === "mot") {
    return afficher(`
    <div class="carte apparait">
      <div class="surtitre">🕊️ Petit mot</div>
      <h2>Un mot pour ${esc(nomAutre())}</h2>
      <p class="sous">Il sera visible tout de suite, sans sceau. Remercier, rassurer, nommer ce qui va bien, dire « je pense à toi ».</p>
      <textarea id="mot-texte" maxlength="3000" style="min-height:150px" placeholder="J'ai remarqué que…"></textarea>
      <p id="msg" class="sous" role="alert"></p>
      <div class="actions fin"><button class="btn secondaire" data-act="vers-fil">← Notre fil</button><button class="btn or" data-act="fil-creer" data-type="mot">Envoyer</button></div>
    </div>`, 6);
  }
  // boucle et pouls : on crée puis on ouvre pour écrire
  return creerRdv(type);
}

async function creerRdv(type, extra = {}) {
  try {
    const { id } = await api("fil_creer", { code: S.session.code, jeton: S.session.jeton, type, ...extra });
    await chargerFil();
    if (type === "mot") { toast("Mot envoyé 🕊️"); return rendreFil(); }
    return vueRdvDetail(id);
  } catch (e) {
    const m = document.getElementById("msg"); if (m) m.textContent = e.message; else toast(e.message);
  }
}

function formulaire(r) {
  const c = r.moi?.contenu || {};
  if (r.type === "question") return r.questions.map((q, i) => `<label class="champ" for="rep-${i}">${esc(q)}</label><textarea id="rep-${i}" data-rep="${i}" maxlength="3000" style="min-height:130px">${esc(c.reponses?.[i] || "")}</textarea>`).join("");
  if (r.type === "boucle") return `<p class="sous">Écris seulement <strong>ta moitié</strong> du cercle, au « je ». Pas ce que l'autre devrait changer : ce qui se passe en toi quand la boucle démarre.</p>` +
    BOUCLE.map((b) => `<label class="champ" for="bo-${b.id}">${esc(b.label)}</label><textarea id="bo-${b.id}" data-boucle="${b.id}" maxlength="1500" placeholder="${esc(b.ex)}">${esc(c[b.id] || "")}</textarea>`).join("");
  if (r.type === "pouls") return POULS.map((p) => `<div class="pouls-ligne"><label for="po-${p.id}">${esc(p.label)}</label>
      <input type="range" min="0" max="10" step="1" id="po-${p.id}" data-pouls="${p.id}" value="${c[p.id] ?? 5}"><output id="out-${p.id}">${c[p.id] ?? 5}</output></div>`).join("") +
    `<label class="champ" for="po-mot">Un mot pour décrire notre lien en ce moment</label><input type="text" id="po-mot" maxlength="60" value="${esc(c.mot || "")}" placeholder="brouillard, tendresse, attente…">`;
  return "";
}

function affichageContenu(type, c, r, cote) {
  if (!c) return "<p class='sous'>—</p>";
  if (type === "question") return r.questions.map((q, i) => `<p class="q-rappel">${esc(q)}</p><p class="texte-ecrit">${esc(c.reponses?.[i] || "—")}</p>`).join("");
  if (type === "pouls") return POULS.map((p) => `<div class="triangle-ligne"><span style="font-size:.75rem;line-height:1.2">${esc(p.label)}</span><div class="barre"><div style="width:${(c[p.id] ?? 0) * 10}%;background:${cote === "moi" ? couleurMoi() : couleurAutre()}"></div></div><strong>${c[p.id] ?? "–"}</strong></div>`).join("") + (c.mot ? `<p style="margin-top:.6rem">« <em>${esc(c.mot)}</em> »</p>` : "");
  if (type === "mot") return `<p class="texte-ecrit">${esc(c.texte)}</p>`;
  return "";
}

function cercleBoucle(r) {
  const m = r.moi.contenu, a = r.autre.contenu;
  const etape = (qui, couleur, label, texte) => `<li style="--c:${couleur}"><span class="qui">${esc(qui)} · ${esc(label)}</span>${esc(texte || "…")}</li>`;
  return `<ol class="cercle">
    ${etape(nomMoi(), couleurMoi(), "perçoit", m.percois)}
    ${etape(nomMoi(), couleurMoi(), "ressent", m.ressens)}
    ${etape(nomMoi(), couleurMoi(), "fait", m.fais)}
    ${etape(nomAutre(), couleurAutre(), "perçoit", a.percois)}
    ${etape(nomAutre(), couleurAutre(), "ressent", a.ressens)}
    ${etape(nomAutre(), couleurAutre(), "fait", a.fais)}
  </ol>
  <p class="retour-boucle">↺ … et ${esc(nomMoi())} perçoit à nouveau. La boucle recommence.</p>
  <div class="interpretation" style="margin:1rem 0">Personne n'est coupable de la boucle : chacun réagit à la peur de l'autre en essayant de se protéger. <strong>C'est elle, votre adversaire commun.</strong></div>
  <h3>Au fond, vous avez besoin de…</h3>
  <div class="deux-col"><div class="intention" style="background:var(--papier-2);border-left:5px solid ${couleurMoi()}"><small>${esc(nomMoi())}</small><p class="texte-ecrit">${esc(m.besoin || "—")}</p></div>
  <div class="intention" style="background:var(--papier-2);border-left:5px solid ${couleurAutre()}"><small>${esc(nomAutre())}</small><p class="texte-ecrit">${esc(a.besoin || "—")}</p></div></div>`;
}

function lectureCroiseePouls(r) {
  const m = r.moi.contenu, a = r.autre.contenu, msgs = [];
  if ((m.crainte ?? 0) >= 6 && (a.securite ?? 10) <= 5) msgs.push(`${nomMoi()} craint de perdre le lien (${m.crainte}/10) pendant que ${nomAutre()} se sent peu en sécurité (${a.securite}/10).`);
  if ((a.crainte ?? 0) >= 6 && (m.securite ?? 10) <= 5) msgs.push(`${nomAutre()} craint de perdre le lien (${a.crainte}/10) pendant que ${nomMoi()} se sent peu en sécurité (${m.securite}/10).`);
  if ((m.engagement ?? 10) <= 4 && (a.crainte ?? 0) >= 6) msgs.push(`${nomMoi()} perçoit peu d'engagement, alors que ${nomAutre()} a peur de perdre le lien : la crainte se voit peut-être comme du recul.`);
  if ((a.engagement ?? 10) <= 4 && (m.crainte ?? 0) >= 6) msgs.push(`${nomAutre()} perçoit peu d'engagement, alors que ${nomMoi()} a peur de perdre le lien : la crainte se voit peut-être comme du recul.`);
  if (!msgs.length) return "";
  return `<div class="alerte"><strong>Vos peurs se répondent peut-être</strong>${msgs.map(esc).join(" ")} Ce n'est pas un verdict : c'est souvent le moteur d'une boucle. Et si vous la nommiez ensemble ?
    <div class="actions" style="margin-top:.6rem"><button class="btn petit" data-act="fil-nouveau" data-type="boucle">🔄 Proposer « Notre boucle »</button></div></div>`;
}

const LIB_REFLET = {
  question: ["Mon reflet", "Ce que je comprends de ce que tu as écrit… (avant ce que j'en pense)"],
  boucle: ["Mon point de sortie", "La prochaine fois que je sentirai la boucle partir, je pourrais…"],
  pouls: ["Ce que je retiens", "En lisant tes chiffres, je comprends que…"],
  mot: ["Répondre", "Merci pour…"],
};

function vueRdvDetail(id) {
  const r = FIL.rdvs.find((x) => x.id === id);
  if (!r) { toast("Ce rendez-vous n'existe plus."); return rendreFil(); }
  const [titreReflet, phReflet] = LIB_REFLET[r.type];
  let corps = "";
  if (r.type === "mot") {
    const auteur = r.parMoi ? r.moi : r.autre;
    const repondant = r.parMoi ? r.autre : r.moi;
    corps = `<div class="lettre" style="border-left-color:${r.parMoi ? couleurMoi() : couleurAutre()}"><small>${esc(r.parMoi ? nomMoi() : nomAutre())} · ${esc(quand(r.cree))}</small>${affichageContenu("mot", auteur?.contenu, r)}</div>
      ${repondant?.reflet ? `<div class="lettre" style="border-left-color:${r.parMoi ? couleurAutre() : couleurMoi()}"><small>${esc(r.parMoi ? nomAutre() : nomMoi())} répond</small><p class="texte-ecrit">${esc(repondant.reflet)}</p></div>` : ""}
      ${!r.parMoi && !r.moi?.reflet ? blocReflet(r, titreReflet, phReflet) : ""}`;
  } else if (!r.revele) {
    const ecrit = !!r.moi?.contenu;
    corps = `
      <div class="sceau-etat">
        <div><span class="pastille ${ecrit ? "ok" : ""}"></span>${esc(nomMoi())} : ${ecrit ? "écrit et scellé 🔒" : "pas encore écrit"}</div>
        <div><span class="pastille ${r.autre?.ecrit ? "ok" : ""}"></span>${esc(nomAutre())} : ${r.autre?.ecrit ? "écrit et scellé 🔒" : "pas encore écrit"}</div>
      </div>
      ${formulaire(r)}
      <p id="msg" class="sous" role="alert"></p>
      <div class="actions"><button class="btn or" data-act="fil-sceller" data-id="${esc(r.id)}">${ecrit ? "Mettre à jour ma réponse scellée" : "Sceller ma réponse 🔒"}</button>
      ${r.parMoi && !r.autre?.ecrit ? `<button class="btn danger petit" data-act="fil-supprimer" data-id="${esc(r.id)}">Retirer ce rendez-vous</button>` : ""}</div>
      <p class="sous">Tant que ${esc(nomAutre())} n'a pas écrit, tu peux modifier ta réponse. Dès que vous avez écrit tous les deux, tout se révèle et se fige.</p>`;
  } else {
    const ligneReflets = `
      ${r.moi?.reflet ? `<div class="lettre" style="border-left-color:${couleurMoi()}"><small>${esc(titreReflet)} · ${esc(nomMoi())}</small><p class="texte-ecrit">${esc(r.moi.reflet)}</p></div>` : blocReflet(r, titreReflet, phReflet)}
      ${r.autre?.reflet ? `<div class="lettre" style="border-left-color:${couleurAutre()}"><small>${esc(titreReflet)} · ${esc(nomAutre())}</small><p class="texte-ecrit">${esc(r.autre.reflet)}</p></div>` : `<p class="sous">${esc(nomAutre())} n'a pas encore écrit son ${esc(titreReflet.toLowerCase().replace("mon ", ""))}.</p>`}`;
    if (r.type === "boucle") corps = cercleBoucle(r) + `<h3 style="margin-top:1.4rem">Points de sortie</h3>` + ligneReflets;
    else corps = (r.type === "pouls" ? lectureCroiseePouls(r) : "") + `<div class="deux-col">
        <div class="lettre" style="border-left-color:${couleurMoi()}"><small>${esc(nomMoi())}</small>${affichageContenu(r.type, r.moi.contenu, r, "moi")}</div>
        <div class="lettre" style="border-left-color:${couleurAutre()}"><small>${esc(nomAutre())}</small>${affichageContenu(r.type, r.autre.contenu, r, "autre")}</div>
      </div><h3 style="margin-top:1.4rem">Reflets</h3>` + ligneReflets;
  }
  afficher(`
  <div class="carte apparait">
    <div class="surtitre">${ICONES[r.type]} ${esc(NOMS_TYPE[r.type])} · ${esc(quand(r.cree))}</div>
    <h2>${r.type === "boucle" ? "Le cercle qui tourne entre nous" : r.type === "pouls" ? "Où en sommes-nous ?" : r.type === "mot" ? "Un petit mot" : "Nos lettres"}</h2>
    ${corps}
    <div class="actions"><button class="btn secondaire" data-act="vers-fil">← Notre fil</button></div>
  </div>`, 6);
  app.querySelectorAll("input[type=range]").forEach((el) => el.addEventListener("input", () => { document.getElementById("out-" + el.dataset.pouls).textContent = el.value; }));
}

function blocReflet(r, titre, ph) {
  return `<div class="bloc-reflet"><label class="champ" for="reflet">${esc(titre)}</label>
    <textarea id="reflet" maxlength="2000" placeholder="${esc(ph)}"></textarea>
    <div class="actions" style="margin-top:.5rem"><button class="btn petit" data-act="fil-reflet" data-id="${esc(r.id)}">Partager</button></div></div>`;
}

function lireFormulaire(r) {
  if (r.type === "question") return { reponses: r.questions.map((_, i) => document.getElementById("rep-" + i).value) };
  if (r.type === "boucle") return Object.fromEntries(BOUCLE.map((b) => [b.id, document.getElementById("bo-" + b.id).value]));
  if (r.type === "pouls") return { ...Object.fromEntries(POULS.map((p) => [p.id, +document.getElementById("po-" + p.id).value])), mot: document.getElementById("po-mot").value };
  return {};
}

async function actionFil(act, t) {
  const base = { code: S.session.code, jeton: S.session.jeton };
  try {
    if (act === "vers-fil") return vueFil();
    if (act === "vers-rapport") return vueRapport(S.rapport);
    if (act === "fil-nouveau") return vueNouveau(t.dataset.type);
    if (act === "fil-ouvrir") return vueRdvDetail(t.dataset.id);
    if (act === "fil-q") {
      const choisis = app.querySelectorAll(".puce[data-act=fil-q][aria-pressed=true]").length;
      if (t.getAttribute("aria-pressed") !== "true" && choisis >= 3) return toast("Trois questions au maximum : la profondeur avant la quantité.");
      return t.setAttribute("aria-pressed", String(t.getAttribute("aria-pressed") !== "true"));
    }
    if (act === "fil-creer") {
      if (t.dataset.type === "question") {
        const qs = [...app.querySelectorAll(".puce[data-act=fil-q][aria-pressed=true]")].map((b) => b.dataset.q);
        const perso = document.getElementById("q-perso").value.trim();
        if (perso) qs.push(perso);
        if (!qs.length) return (document.getElementById("msg").textContent = "Choisis au moins une question.");
        if (qs.length > 3) return (document.getElementById("msg").textContent = "Trois questions au maximum.");
        return creerRdv("question", { questions: qs });
      }
      const texte = document.getElementById("mot-texte").value.trim();
      if (!texte) return (document.getElementById("msg").textContent = "Le mot est vide.");
      return creerRdv("mot", { contenu: { texte } });
    }
    if (act === "fil-sceller") {
      const r = FIL.rdvs.find((x) => x.id === t.dataset.id);
      const contenu = lireFormulaire(r);
      const vide = r.type === "pouls" ? false : Object.values(r.type === "question" ? contenu.reponses : contenu).every((v) => !String(v).trim());
      if (vide) return (document.getElementById("msg").textContent = "Écris au moins quelques mots avant de sceller.");
      t.disabled = true;
      await api("fil_repondre", { ...base, id: r.id, contenu });
      await chargerFil();
      const maj = FIL.rdvs.find((x) => x.id === r.id);
      toast(maj?.revele ? "Révélé ! Vous avez écrit tous les deux 🔓" : "Réponse scellée 🔒");
      return vueRdvDetail(r.id);
    }
    if (act === "fil-reflet") {
      const reflet = document.getElementById("reflet").value.trim();
      if (!reflet) return toast("Le reflet est vide.");
      await api("fil_reflet", { ...base, id: t.dataset.id, reflet });
      await chargerFil(); toast("Partagé"); return vueRdvDetail(t.dataset.id);
    }
    if (act === "fil-supprimer") {
      if (!confirm("Retirer ce rendez-vous ?")) return;
      await api("fil_supprimer", { ...base, id: t.dataset.id });
      await chargerFil(); return rendreFil();
    }
    if (act === "fil-prenom") {
      const v = document.getElementById("prenom-fil").value.trim();
      if (!v) return toast("Écris un prénom ou un pseudonyme.");
      S.rep.prenom = v; sauver(); await chargerFil(); return rendreFil();
    }
    if (act === "fil-rythme") {
      const prochain = document.getElementById("rdv-date").value;
      await api("fil_rythme", { ...base, prochain: prochain || null, frequence: document.getElementById("rdv-freq").value });
      await chargerFil(); toast("Rythme fixé"); return rendreFil();
    }
    if (act === "fil-ics") {
      const r = FIL.rythme;
      const rrule = { semaine: "RRULE:FREQ=WEEKLY", deux_semaines: "RRULE:FREQ=WEEKLY;INTERVAL=2", mois: "RRULE:FREQ=MONTHLY" }[r.frequence];
      return telechargerICSDate(new Date(r.prochain), "Rendez-vous d'écriture : notre fil", "Un moment protégé pour écrire, sceller, puis se lire.", rrule);
    }
  } catch (e) {
    t.disabled = false;
    const m = document.getElementById("msg"); if (m) m.textContent = e.message; else toast(e.message);
  }
}

function telechargerICSDate(d, titre, desc, rrule) {
  const pad = (n) => String(n).padStart(2, "0");
  const loc = (x) => `${x.getFullYear()}${pad(x.getMonth() + 1)}${pad(x.getDate())}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
  const fin = new Date(d.getTime() + 45 * 60000);
  const lien = `${location.origin}${location.pathname}`;
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Atlas des relations//FR", "BEGIN:VEVENT",
    `UID:atlas-fil-${Date.now()}@atlas`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${loc(d)}`, `DTEND:${loc(fin)}`, ...(rrule ? [rrule] : []),
    `SUMMARY:${titre}`, `DESCRIPTION:${desc} ${lien}`, `URL:${lien}`,
    "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", `DESCRIPTION:${titre}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "notre-fil-rendez-vous.ics"; a.click();
}

// ------------------------------------------------------------------ événements
app.addEventListener("click", async (ev) => {
  const t = ev.target.closest("[data-act]");
  if (!t) return;
  const act = t.dataset.act;
  if (act.startsWith("fil-") || act === "vers-fil" || act === "vers-rapport") return actionFil(act, t);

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
  if (act === "reprendre-fil") { const d = charger(t.dataset.code); if (d) { S = d; return vueFil(); } return; }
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
