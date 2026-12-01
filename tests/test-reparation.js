"use strict";
const fs = require("fs");
const vm = require("vm");
const assert = require("assert");
const path = require("path");

const noop = () => {};
const ctxBase = { measureText: () => ({ width: 120 }) };
const ctx = new Proxy(ctxBase, {
  get(t, p) { return p in t ? t[p] : noop; },
  set(t, p, v) { t[p] = v; return true; },
});
const elements = new Map();
const handlers = new Map();
function el(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id, textContent: "", innerHTML: "", width: 960, height: 540,
      classList: { add: noop, remove: noop, contains: () => false },
      addEventListener(t, f) {
        if (!handlers.has(id)) handlers.set(id, new Map());
        handlers.get(id).set(t, f);
      },
      getContext: () => ctx,
    });
  }
  return elements.get(id);
}
const storage = new Map();
const context = {
  document: { getElementById: el },
  window: { addEventListener: noop },
  localStorage: {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
  },
  performance: { now: () => Date.now() },
  requestAnimationFrame: noop,
  console, Math, Date,
};
context.globalThis = context;
vm.createContext(context);

let src = fs.readFileSync(path.join(__dirname, "..", "game.js"), "utf8");
src += `\nglobalThis.__api={get etat(){return etat;},nouvellePartie,preparerJour,finaliserAccueil,ouvrirReparation,ouvrirIntervention,preparerMiniJeu,gererReparation,html:()=>overlay.innerHTML,dessiner,svgModelePC,svgOutil,MODELLES_PC,OUTILS_INFO,OUTILS_PAR_CATEGORIE};`;
vm.runInContext(src, context, { filename: "game.js" });
const api = context.__api;

function ok(condition, message) {
  assert.ok(condition, message);
  console.log("OK - " + message);
}

const modeles = Object.keys(api.MODELLES_PC);
ok(modeles.length === 6, "six modèles de PC sont enregistrés");
const rendus = modeles.map((modele) => api.svgModelePC(modele));
ok(new Set(rendus).size === rendus.length, "chaque modèle produit un SVG unique");

const categories = Object.values(api.OUTILS_PAR_CATEGORIE);
const clesOutils = categories.flat();
ok(categories.length === 5 && clesOutils.length === 16, "la boîte contient 16 outils répartis en 5 compartiments");
const tournevis = clesOutils.filter((cle) => cle.startsWith("tournevis-"));
ok(tournevis.length === 4, "quatre vrais tournevis sont disponibles");
ok(new Set(tournevis.map((cle) => api.svgOutil(cle))).size === 4, "chaque tournevis a un modèle SVG distinct");

const cmd = {
  id: 1,
  nom: "Test",
  piece: "RAM",
  mission: {
    id: "ram",
    label: "PC qui rame et se fige",
    symptome: "Le PC rame, se fige et affiche des erreurs mémoire.",
  },
  ordinateur: "tour de bureau",
  modele: "tour-bureau",
  patience: 40000,
};

api.etat.stock.RAM = 1;
api.preparerMiniJeu({ commande: cmd, mission: cmd.mission, intervention: null });
const r = () => api.etat.reparation;
const doA = (action, donnees = {}) => api.gererReparation(action, donnees);

ok(api.html().includes("modele-tour-bureau"), "le boîtier affiche le modèle de la mission");
ok(api.html().includes('data-outil="tournevis-torx"'), "la boîte à outils affiche le tournevis Torx");
ok(!api.html().includes('data-action="cible"'), "les zones imposées par étape ont disparu");
ok(!api.html().includes('data-action="action-simple"'), "les boutons d'action abstraite ont disparu");
ok(r().objectifs.length === 10, "la liste de contrôle contient les objectifs de la mission RAM");
ok(api.html().includes("PC qui rame et se fige"), "le client décrit un symptôme, pas la pièce à changer");
ok(api.html().includes('data-hypothese="ram"'), "le technicien doit choisir une hypothèse");

doA("hypothese", { hypothese: "ssd" });
ok(r().hypotheseFaite === false, "une hypothèse fausse est refusée");
doA("hypothese", { hypothese: "ram" });
ok(r().hypotheseFaite === true, "la bonne hypothèse est retenue après réflexion");

// Le test final refuse de démarrer tant que la réparation est incomplète.
doA("outil", { outil: "verifier" });
doA("geste", { geste: "test" });
ok(r() !== null && api.html().includes("Il reste"), "le test signale les opérations manquantes");

// Sécurité électrique : le joueur agit dans l'ordre de son choix.
doA("outil", { outil: "tournevis-ph2" });
doA("geste", { geste: "power" });
ok(r().arretFait === true, "le PC peut être éteint sans outil");
doA("outil", { outil: "cable" });
doA("geste", { geste: "cable" });
ok(r().debranchementFait === true, "le câble secteur est retiré avec le bon outil");
doA("outil", { outil: "tapis" });
doA("geste", { geste: "tapis" });
doA("outil", { outil: "bracelet" });
doA("geste", { geste: "esd" });
ok(r().tapisFait && r().esdFait, "tapis et bracelet sont en place");

// Ouverture avec un des quatre tournevis, vis une par une.
doA("outil", { outil: "tournevis-ph2" });
for (const i of [0, 1, 2, 3]) doA("vis", { index: String(i) });
ok(r().visBoite === 4, "quatre vis sont rangées dans la boîte");
doA("capot");
ok(r().capotOuvert === true, "le capot s'ouvre après dévissage et mise à la terre");
ok(api.html().includes("chassis-interieur"), "le boîtier ouvert affiche une vue éclatée positionnée");
ok(api.html().includes("barre-progression"), "la progression des objectifs est visible");
ok(api.html().includes('data-piece="CPU"'), "le CPU est cliquable dans le châssis");
ok(api.html().includes("zone-pate"), "la pâte thermique possède sa zone dédiée");
ok(api.html().includes("Journal de l'atelier"), "les actions sont consignées dans un journal");

// Diagnostic : la loupe doit être appliquée à la pièce défectueuse.
doA("outil", { outil: "diagnostic" });
doA("composant", { piece: "SSD" });
ok(r().diagnosticFait === false, "inspecter une pièce saine ne valide pas le diagnostic");
doA("composant", { piece: "RAM" });
ok(r().diagnosticFait === true, "la loupe révèle la pièce défectueuse");

// Nettoyage, retrait à la pince et installation de la pièce neuve.
doA("outil", { outil: "air" });
for (const i of [0, 1, 2]) doA("poussiere", { index: String(i) });
ok(r().poussiere === 0, "les trois zones sont dépoussiérées");
doA("outil", { outil: "pince" });
doA("composant", { piece: "RAM" });
ok(r().ancienneRetiree === true, "l'ancienne RAM est retirée à la pince");
doA("outil", { outil: "piece" });
doA("composant", { piece: "RAM" });
ok(r().pieceInstallee === true, "la RAM neuve est installée");

// Fermeture, rebranchement, allumage puis test final.
for (const i of [0, 1, 2, 3]) {
  doA("outil", { outil: "tournevis-ph1" });
  doA("prendre-vis", { index: String(i) });
  doA("vis", { index: String(i) });
}
ok(r().visRemises.length === 4, "les quatre vis sont revissées");
doA("capot");
ok(r().fermetureFaite === true, "le capot est refermé");
doA("outil", { outil: "cable" });
doA("geste", { geste: "cable" });
doA("geste", { geste: "power" });
doA("outil", { outil: "verifier" });
doA("geste", { geste: "test" });
ok(api.etat.reparation === null, "la réparation se termine après un test complet");

// Le délégué de clic transmet les nouvelles actions.
api.preparerMiniJeu({ commande: cmd, mission: cmd.mission, intervention: null });
const clicOverlay = handlers.get("overlay")?.get("click");
ok(typeof clicOverlay === "function", "le gestionnaire de clics de l'overlay est enregistré");
clicOverlay({ target: { closest: () => ({ dataset: { action: "outil", outil: "diagnostic" } }) } });
ok(r().outil === "diagnostic", "le clic délégué prend la loupe");
clicOverlay({ target: { closest: () => ({ dataset: { action: "composant", piece: "RAM" } }) } });
ok(r().info.includes("capot"), "cliquer une pièce avant ouverture est refusé sans casser la réparation");

// Parcours réel : accueillir un client, puis ouvrir l'atelier depuis le monde.
api.nouvellePartie(true);
const premierClient = api.etat.clientEnAttente;
ok(Boolean(premierClient), "une partie démarre avec un client en attente");
api.ouvrirReparation();
ok(api.etat.mode === "jeu" && api.etat.reparation === null, "l'atelier refuse de s'ouvrir sans commande acceptée");
api.finaliserAccueil(premierClient);
ok(api.etat.commandes.length === 1, "le client accepté devient une commande");
api.etat.stock[premierClient.piece] = 0;
api.ouvrirReparation();
ok(api.etat.reparation === null, "l'atelier refuse d'ouvrir sans la pièce en stock");
api.etat.stock[premierClient.piece] = 1;
api.ouvrirReparation();
ok(api.etat.mode === "reparation" && api.etat.reparation !== null, "l'atelier s'ouvre avec une commande et le stock");
ok(api.html().includes("modele-" + premierClient.modele), "l'atelier affiche le modèle PC de la commande");
ok(api.html().includes("Votre diagnostic"), "l'atelier affiche le choix d'hypothèse");
ok(api.html().includes('data-action="quitter-reparation"'), "l'atelier propose de revenir au garage");
clicOverlay({ target: { closest: () => ({ dataset: { action: "quitter-reparation" } }) } });
ok(api.etat.mode === "jeu" && api.etat.reparation === null, "on peut quitter l'atelier sans terminer la réparation");

// Intervention à domicile : le parcours doit également s'ouvrir.
api.nouvellePartie(true);
api.preparerJour(3);
if (!api.etat.interventions.length) {
  api.etat.interventions = [{ maison: { nom: "Mme Bernard", type: "RAM", x: 900, y: 200, couleur: "#fff" }, faite: false }];
}
api.ouvrirIntervention(api.etat.interventions[0].maison);
ok(api.etat.mode === "reparation", "une intervention à domicile ouvre aussi le poste de réparation");
ok(api.html().includes("Panne à domicile"), "l'intervention utilise son propre diagnostic");

// Nouvelle panne réaliste : pâte thermique desséchée, sans pièce à remplacer.
const cmdPate = {
  id: 77,
  nom: "Mme Test",
  piece: "Pâte thermique",
  mission: {
    id: "pate",
    label: "PC qui chauffe sans bruit",
    piece: "Pâte thermique",
    ordinateur: "tour de bureau",
    modele: "tour-bureau",
    symptome: "Le PC chauffe beaucoup mais le ventilateur reste silencieux.",
    patience: 40000,
  },
  ordinateur: "tour de bureau",
  modele: "tour-bureau",
  patience: 40000,
};
api.etat.stock["Pâte thermique"] = 1;
api.preparerMiniJeu({ commande: cmdPate, mission: cmdPate.mission, intervention: null });
ok(r().cible === "CPU", "la surchauffe silencieuse cible le CPU, pas une pièce à remplacer");
ok(!r().objectifs.some((o) => o.id === "remplacer"), "cette panne ne demande pas de remplacement de pièce");
ok(api.html().includes("Surchauffe silencieuse"), "le diagnostic de la nouvelle panne est affiché");
doA("hypothese", { hypothese: "pate" });
ok(r().hypotheseFaite === true, "l'hypothèse pâte thermique est retenue");
doA("geste", { geste: "power" });
doA("outil", { outil: "cable" });
doA("geste", { geste: "cable" });
doA("outil", { outil: "tapis" });
doA("geste", { geste: "tapis" });
doA("outil", { outil: "bracelet" });
doA("geste", { geste: "esd" });
doA("outil", { outil: "tournevis-ph2" });
for (const i of [0, 1, 2, 3]) doA("vis", { index: String(i) });
doA("capot");
doA("outil", { outil: "diagnostic" });
doA("composant", { piece: "CPU" });
ok(r().diagnosticFait === true, "la loupe confirme la surchauffe sur le CPU");
doA("outil", { outil: "pate" });
doA("composant", { piece: "CPU" });
ok(r().pateAppliquee === true, "la pâte thermique est appliquée sur le CPU");
ok(api.html().includes("Pâte appliquée"), "l'interface confirme l'application de la pâte");
doA("outil", { outil: "air" });
for (const i of [0, 1, 2]) doA("poussiere", { index: String(i) });
for (const i of [0, 1, 2, 3]) {
  doA("outil", { outil: "tournevis-ph1" });
  doA("prendre-vis", { index: String(i) });
  doA("vis", { index: String(i) });
}
doA("capot");
doA("outil", { outil: "cable" });
doA("geste", { geste: "cable" });
doA("geste", { geste: "power" });
doA("outil", { outil: "verifier" });
doA("geste", { geste: "test" });
ok(api.etat.reparation === null, "la réparation pâte thermique se termine après le test");
ok(api.etat.stock["Pâte thermique"] === 0, "le tube de pâte thermique est consommé");

api.dessiner();
console.log("PASS");
