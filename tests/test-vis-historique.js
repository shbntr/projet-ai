/* Harnais Node : valide le cycle complet du tournevis aimanté et de la boîte à vis. */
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
  get html() { return overlay.innerHTML; },
};
`;
vm.runInContext(source, contexte, { filename: "game.js" });
const api = contexte.__api;

const commande = {
  id: 999,
  nom: "Mme Test",
  piece: "RAM",
  mission: { id: "classique", label: "Réparation classique" },
  ordinateur: "portable",
  patience: 40000,
};
api.etat.stock.RAM = 1;
api.preparerMiniJeu({ commande, mission: commande.mission, intervention: null });

const etape = () => api.etat.reparation.etapes[api.etat.reparation.index];
const faire = (action, donnees = {}) => api.gererReparation(action, donnees);
const html = () => api.html;

function verifier(condition, message) {
  assert.ok(condition, message);
  console.log("OK - " + message);
}

verifier(etape() === "debrancher", "la réparation commence par le débranchement");
faire("action-simple", { valeur: "debrancher" });
verifier(etape() === "tournevis", "étape tournevis atteinte");
verifier(html().includes("<svg"), "les modèles 2D SVG sont rendus");
verifier(html().includes('data-action="capot"'), "le capot est cliquable");
verifier(!html().includes("data-action=\"aimanter\""), "aucun bouton d'aimantation n'est présent");
verifier(html().includes("Boîte à vis"), "la boîte à vis est affichée");

const r = () => api.etat.reparation;
faire("vis", { index: "0" });
verifier(r().visRetirees.length === 0 && r().info.includes("tournevis"), "sans tournevis, aucune vis n'est retirée");
faire("outil", { outil: "tournevis" });
faire("vis", { index: "0" });
verifier(r().visRetirees.length === 1, "le tournevis magnétique retire la première vis directement");

for (const i of [2, 3, 1]) {
  faire("vis", { index: String(i) });
}
verifier(r().visRetirees.length === 4, "les quatre vis ont été retirées une par une");
verifier(r().visBoite === 4, "les quatre vis sont conservées dans la boîte dédiée");
verifier(etape() === "ouvrir", "le dévissage ouvre l'étape suivante");

faire("capot");
verifier(r().capotOuvert === true && etape() === "nettoyer", "le capot s'ouvre");
faire("outil", { outil: "air" });
for (let i = 0; i < 3; i++) faire("poussiere", { index: String(i) });
verifier(r().poussiere === 0 && etape() === "retirer", "le nettoyage est terminé");
faire("ancienne");
verifier(etape() === "installer", "l'ancienne pièce est retirée");
faire("outil", { outil: "piece" });
faire("slot");
verifier(etape() === "fermer", "la nouvelle pièce est installée");
faire("capot");
verifier(r().capotOuvert === false && etape() === "visser", "le capot est refermé");

verifier(html().includes("data-action=\"prendre-vis\""), "les logements de la boîte sont cliquables au revissage");
faire("outil", { outil: "tournevis" });
faire("vis", { index: "0" });
verifier(r().visRemises.length === 0 && r().info.includes("boîte"), "sans vis en main, rien n'est revissé");
for (const i of [0, 1, 2, 3]) {
  faire("prendre-vis", { index: String(i) });
  verifier(r().visEnMain === true && r().visBoite === 3 - i, `vis ${i + 1} prise dans la boîte`);
  faire("vis", { index: String(i) });
  verifier(r().visRemises.length === i + 1, `vis ${i + 1} revissée`);
}
verifier(r().visBoite === 0 && etape() === "allumer", "la boîte est vide et le test peut démarrer");
faire("power");
verifier(api.etat.reparation === null, "la réparation se termine correctement");
verifier(api.etat.comptages.reparations === 1, "la réparation est comptée");

api.dessiner();
verifier(true, "le dessin 2D (canvas) ne lève aucune erreur");

const gestionnaireClic = gestionnaires.get("overlay")?.get("click");
verifier(typeof gestionnaireClic === "function", "le gestionnaire de clics de l'overlay est enregistré");
api.preparerMiniJeu({ commande, mission: commande.mission, intervention: null });
gestionnaireClic({
  target: {
    closest: (selecteur) => {
      verifier(selecteur === "[data-action]", "le clic délègue bien aux svg imbriqués");
      return { dataset: { action: "outil", outil: "tournevis" } };
    },
  },
});
verifier(api.etat.reparation.outil === "tournevis", "un clic sur un svg imbriqué sélectionne le tournevis");
console.log("\nTous les tests sont passés.");
