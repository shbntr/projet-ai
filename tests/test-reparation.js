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
src += `\nglobalThis.__api={get etat(){return etat;},nouvellePartie,preparerJour,finaliserAccueil,ouvrirReparation,ouvrirIntervention,preparerMiniJeu,gererReparation,html:()=>overlayContenu.innerHTML,dessiner,svgModelePC,svgOutil,MODELLES_PC,OUTILS_INFO,OUTILS_PAR_CATEGORIE};`;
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
ok(categories.length === 2 && clesOutils.length === 5, "la boîte contient 5 outils répartis en 2 compartiments");
ok(clesOutils.includes("tournevis"), "un tournevis unique est disponible");
ok(!clesOutils.includes("tournevis-ph1"), "les tournevis spécifiques ont été supprimés");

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
ok(api.html().includes('data-outil="tournevis"'), "la boîte à outils affiche le tournevis");
ok(!api.html().includes('data-action="cible"'), "les zones imposées par étape ont disparu");
ok(!api.html().includes('data-action="action-simple"'), "les boutons d'action abstraite ont disparu");
ok(r().composants.length > 0, "le boîtier contient des composants interactifs");
ok(api.html().includes("boitier"), "la vue PC est affichée");
ok(api.html().includes("poste-reparation"), "le poste de réparation est affiché");

// Le test final refuse de démarrer tant que la réparation est incomplète / pas rebranchée.
doA("geste", { geste: "test" });
ok(r() !== null && (r().info.includes("Rebranchez") || r().info.includes("Il manque")), "le test refuse tant que le PC n'est pas prêt");

// Sécurité électrique : le PC démarre déjà éteint et débranché.
ok(r().allume === false && r().branche === false, "le PC démarre éteint et débranché");
ok(r().arretFait === true && r().debranchementFait === true, "l'état de sécurité initial est cohérent");
doA("outil", { outil: "tournevis" });

// Vis apparentes : on les dévisse puis on ouvre le capot.
doA("outil", { outil: "tournevis" });
for (const i of [0, 1, 2, 3]) doA("vis", { index: String(i) });
ok(r().visRetirees.length === 4, "les 4 vis sont retirées");
doA("capot");
ok(r().capotOuvert === true, "le capot s'ouvre après retrait des vis");
ok(api.html().includes("chassis-interieur"), "le boîtier ouvert affiche une vue éclatée positionnée");
ok(api.html().includes("vis-groupe"), "les vis sont apparentes sur le boîtier");
ok(api.html().includes('data-piece="CPU"'), "le CPU est cliquable dans le châssis");
ok(api.html().includes("zone-pate"), "la pâte thermique possède sa zone dédiée");
ok(api.html().includes("zones-externes"), "les contrôles d'intervention sont disponibles");

// Diagnostic : cliquer la pièce défectueuse la confirme.
doA("composant", { piece: "SSD" });
ok(r().diagnosticFait === false, "inspecter une pièce saine ne valide pas le diagnostic");
doA("composant", { piece: "RAM" });
ok(r().diagnosticFait === true, "l'inspection révèle la pièce défectueuse");

// Nettoyage, retrait à la pince et installation de la pièce neuve.
doA("outil", { outil: "air" });
const zonesPoussiere = () => (r().poussiereZones || []).filter((z) => !z.nettoyee);
ok(zonesPoussiere().length >= 1, "de la poussière est placée aléatoirement dans le PC");
let garde = 20;
while (zonesPoussiere().length > 0 && garde-- > 0) doA("poussiere", { index: String((r().poussiereZones || []).findIndex((z) => !z.nettoyee)) });
ok(r().poussiere === 0, "l'intérieur est dépoussiéré après nettoyage de tous les dépôts");
ok((r().poussiereZones || []).length >= 3, "plusieurs dépôts de poussière sont générés");
doA("outil", { outil: "pince" });
doA("composant", { piece: "RAM" });
ok(r().ancienneRetiree === true, "l'ancienne RAM est retirée à la pince");
doA("outil", { outil: "piece" });
doA("composant", { piece: "RAM" });
ok(r().pieceInstallee === true, "la RAM neuve est installée");

// Fermeture, puis revissage manuel des 4 vis, rebranchement, allumage et test final.
doA("outil", { outil: "tournevis" });
doA("capot");
ok(r().fermetureFaite === true, "le capot est refermé");
for (const i of [0, 1, 2, 3]) doA("vis", { index: String(i) });
ok(r().visRemises.length === 4, "les 4 vis sont revissées après fermeture");
doA("geste", { geste: "cable" });
doA("geste", { geste: "power" });
doA("geste", { geste: "test" });
ok(api.etat.reparation === null, "la réparation se termine après un test complet");

// Le délégué de clic transmet les nouvelles actions.
api.preparerMiniJeu({ commande: cmd, mission: cmd.mission, intervention: null });
const clicOverlay = handlers.get("overlay")?.get("click");
ok(typeof clicOverlay === "function", "le gestionnaire de clics de l'overlay est enregistré");
clicOverlay({ target: { closest: () => ({ dataset: { action: "outil", outil: "pince" } }) } });
ok(r().outil === "pince", "le clic délégué sélectionne l'outil");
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
ok(api.html().includes("poste-reparation"), "l'atelier affiche le poste de réparation");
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
ok(api.html().includes("poste-reparation"), "l'intervention affiche le poste de réparation");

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
ok(r().cause === "Pâte thermique", "cette panne ne demande pas de remplacement de pièce");
ok(api.html().includes("boitier"), "la vue PC est affichée");
doA("geste", { geste: "power" });
doA("geste", { geste: "cable" });
doA("outil", { outil: "tournevis" });
for (const i of [0, 1, 2, 3]) doA("vis", { index: String(i) });
doA("capot");
doA("composant", { piece: "CPU" });
ok(r().diagnosticFait === true, "l'inspection confirme la surchauffe sur le CPU");
doA("outil", { outil: "pate" });
doA("composant", { piece: "CPU" });
ok(r().pateAppliquee === true, "la pâte thermique est appliquée sur le CPU");
ok(api.html().includes("Pâte OK"), "l'interface confirme l'application de la pâte");
doA("outil", { outil: "air" });
let g=30; while ((r().poussiereZones||[]).some(z=>!z.nettoyee) && g-- > 0) doA("poussiere", { index: String((r().poussiereZones||[]).findIndex(z=>!z.nettoyee)) });
ok(r().poussiere === 0, "poussière nettoyée avant remontage");
doA("outil", { outil: "tournevis" });
doA("capot");
for (const i of [0, 1, 2, 3]) doA("vis", { index: String(i) });
doA("geste", { geste: "cable" });
doA("geste", { geste: "power" });
doA("geste", { geste: "test" });
ok(api.etat.reparation === null, "la réparation pâte thermique se termine après le test");
ok(api.etat.stock["Pâte thermique"] === 0, "le tube de pâte thermique est consommé");

api.dessiner();
console.log("PASS");
