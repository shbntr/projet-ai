/* Harnais Node : valide le cycle libre du tournevis, du capot et du remplacement. */
"use strict";

const fs = require("fs");
const vm = require("vm");
const assert = require("assert");

const noop = () => {};
const ctxBase = { measureText: () => ({ width: 120 }) };
const ctx = new Proxy(ctxBase, {
  get(cible, propriete) {
    if (propriete in cible) return cible[propriete];
    return noop;
  },
  set(cible, propriete, valeur) {
    cible[propriete] = valeur;
    return true;
  },
});

const elements = new Map();
const gestionnaires = new Map();

function element(id) {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      textContent: "",
      innerHTML: "",
      width: 960,
      height: 540,
      classList: { add: noop, remove: noop, contains: () => false },
      addEventListener(type, fn) {
        if (!gestionnaires.has(id)) gestionnaires.set(id, new Map());
        gestionnaires.get(id).set(type, fn);
      },
      getContext: () => ctx,
    });
  }
  return elements.get(id);
}

const stockage = new Map();
const contexte = {
  document: { getElementById: element },
  window: { addEventListener: noop },
  localStorage: {
    getItem: (cle) => (stockage.has(cle) ? stockage.get(cle) : null),
    setItem: (cle, valeur) => stockage.set(cle, String(valeur)),
  },
  performance: { now: () => Date.now() },
  requestAnimationFrame: noop,
  console,
  Math,
  Date,
};
contexte.globalThis = contexte;
vm.createContext(contexte);

const source = fs.readFileSync("/home/visiteur/workspace/projet-ai/game.js", "utf8")
  + `
globalThis.__api = {
  get etat() { return etat; },
  preparerMiniJeu,
  gererReparation,
  rendreReparation,
  dessiner,
  get html() { return overlayContenu.innerHTML; },
};
`;
vm.runInContext(source, contexte, { filename: "game.js" });
const api = contexte.__api;

const commande = {
  id: 999,
  nom: "Mme Test",
  piece: "RAM",
  mission: {
    id: "ram",
    label: "Ralentissements et écrans bleus",
    symptome: "Écrans bleus MEMORY_MANAGEMENT et ralentissements.",
  },
  ordinateur: "Dell OptiPlex 7010",
  modele: "tour-bureau",
  patience: 40000,
};
api.etat.stock.RAM = 1;
api.preparerMiniJeu({ commande, mission: commande.mission, intervention: null });

const r = () => api.etat.reparation;
const faire = (action, donnees = {}) => api.gererReparation(action, donnees);
const html = () => api.html;

function verifier(condition, message) {
  assert.ok(condition, message);
  console.log("OK - " + message);
}

verifier(r() !== null, "la réparation démarre en mode libre");
verifier(html().includes("Dell OptiPlex 7010"), "le modèle réel du PC est affiché");
verifier(html().includes("MEMORY_MANAGEMENT"), "le symptôme du client reste visible dans l'atelier");
verifier(html().includes("data-outil=\"tournevis\""), "le tournevis est posé sur le bureau");
verifier(html().includes("data-outil=\"pince\"") && html().includes("data-outil=\"air\""),
  "la pince et la bombe à air sont disponibles");
verifier(html().includes("data-outil=\"pate\"") && html().includes("data-outil=\"piece\""),
  "la pâte thermique et la pièce neuve sont disponibles");
verifier(html().includes("etiquette-objet") && html().includes("--pose:"),
  "les outils sont posés comme de vrais objets sur le bureau");
verifier(html().includes("data-aide-survol"), "le bandeau peut décrire la pièce survolée");

faire("vis", { index: "0" });
verifier(r().visRetirees.length === 0 && r().info.includes("tournevis"),
  "sans tournevis, aucune vis n'est retirée");
verifier(html().includes("Prenez le tournevis"), "le message d'erreur est réellement affiché");

faire("outil", { outil: "tournevis" });
verifier(r().outil === "tournevis", "le tournevis est saisi");
verifier(html().includes("outil-tournevis"), "les cibles du tournevis sont mises en évidence");

faire("outil", { outil: "pince" });
verifier(html().includes("outil-pince"), "la mise en évidence suit l'outil en main");
faire("outil", { outil: "tournevis" });

// Le PC démarre déjà éteint et débranché (on le rebranchera seulement avant le test).
verifier(r().allume === false && r().branche === false, "le PC démarre éteint et débranché");
faire("capot");
verifier(r().capotOuvert === false && (r().info.includes("Retirez d'abord les 4 vis") || r().erreur.includes("vis")),
  "le capot reste fermé tant que les vis ne sont pas retirées");

faire("vis", { index: "0" });
verifier(r().visRetirees.length === 1, "la première vis est retirée");
verifier(html().includes("Vis retirée"), "le retour de l'atelier est affiché");

for (const i of [1, 2, 3]) faire("vis", { index: String(i) });
verifier(r().visRetirees.length === 4, "les quatre vis sont retirées une par une");

faire("capot");
verifier(r().capotOuvert === true, "le capot s'ouvre après retrait des quatre vis");
faire("vis", { index: "0" });
verifier(r().visRemises.length === 0 && r().info.includes("Refermez"),
  "impossible de revisser une vis tant que le capot est ouvert");

verifier(html().includes("data-action=\"composant\""), "les composants internes sont cliquables");
verifier(html().includes("data-piece=\"RAM\""), "la barrette RAM est présente dans le châssis");

// On peut retirer n'importe quelle pièce, mais la panne n'est révélée qu'à l'inspection.
faire("outil", { outil: "pince" });
faire("composant", { piece: "Câbles" });
verifier(r().composants.find((c) => c.nom === "Câbles").retire === true,
  "une pièce saine peut aussi être retirée librement");
faire("composant", { piece: "Câbles" });
verifier(r().composants.find((c) => c.nom === "Câbles").retire === false,
  "la pièce saine est remise en place");

faire("composant", { piece: "RAM" });
const ram = () => r().composants.find((c) => c.nom === "RAM");
verifier(r().diagnosticFait === true && ram().retire === true,
  "l'inspection révèle et retire la RAM défectueuse");

faire("outil", { outil: "piece" });
faire("composant", { piece: "RAM" });
verifier(ram().remplace === true && ram().retire === false && r().pieceInstallee === true,
  "la RAM neuve est installée");

// Dépoussiérage : plusieurs dépôts aléatoires à nettoyer avec la bombe à air.
faire("outil", { outil: "air" });
const zonesPoussiere = () => (r().poussiereZones || []).filter((z) => !z.nettoyee);
verifier(zonesPoussiere().length >= 3, "des dépôts de poussière aléatoires sont présents dans le PC");
let garde = 30;
while (zonesPoussiere().length > 0 && garde-- > 0) {
  const idx = (r().poussiereZones || []).findIndex((z) => !z.nettoyee);
  faire("poussiere", { index: String(idx) });
}
verifier(r().poussiere === 0, "tous les dépôts de poussière sont nettoyés");

// Le capot se referme ; les vis doivent être revissées manuellement avant le test.
faire("capot");
verifier(r().capotOuvert === false && r().fermetureFaite === true, "le capot est refermé");
verifier(r().visRemises.length === 0, "les vis ne sont pas revissées automatiquement");

faire("outil", { outil: "tournevis" });
for (const i of [0, 1, 2, 3]) faire("vis", { index: String(i) });
verifier(r().visRemises.length === 4, "les 4 vis sont revissées manuellement");

faire("geste", { geste: "cable" });
verifier(r().branche === true && r().rebranchementFait === true, "l'alimentation est rebranchée");
faire("geste", { geste: "power" });
verifier(r().allume === true, "le PC est rallumé pour le test");
faire("geste", { geste: "test" });

verifier(api.etat.reparation === null, "la réparation se termine après le test final");
verifier(api.etat.comptages.reparations === 1, "la réparation est comptée");
verifier(api.etat.stock.RAM === 0, "la pièce neuve est déduite du stock");

api.dessiner();
verifier(true, "le dessin 2D (canvas) ne lève aucune erreur");

const gestionnaireClic = gestionnaires.get("overlay")?.get("click");
verifier(typeof gestionnaireClic === "function", "le gestionnaire de clics de l'overlay est enregistré");
api.preparerMiniJeu({ commande, mission: commande.mission, intervention: null });
gestionnaireClic({
  clientX: 10,
  clientY: 10,
  target: {
    closest: (selecteur) => {
      verifier(selecteur === "[data-action]:not(.bureau)", "le clic délègue bien aux svg imbriqués");
      return { dataset: { action: "outil", outil: "tournevis" } };
    },
  },
});
verifier(api.etat.reparation.outil === "tournevis", "un clic sur un svg imbriqué saisit le tournevis");

// Cliquer sur le bureau (hors objet) repose l'outil à l'endroit cliqué.
faire("outil", { outil: "pince" });
const bureauFactice = {
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 100 }),
};
gestionnaireClic({
  clientX: 50,
  clientY: 40,
  target: {
    closest: (selecteur) => (selecteur === ".bureau-surface" ? bureauFactice : null),
  },
});
verifier(api.etat.reparation.outil === null, "cliquer sur le bureau repose l'outil en main");
const posPince = api.etat.reparation.positionsOutils?.pince;
verifier(Math.round(posPince?.x) === 25 && Math.round(posPince?.y) === 40,
  "l'outil est reposé exactement à l'endroit cliqué");

console.log("\nTous les tests sont passés.");
