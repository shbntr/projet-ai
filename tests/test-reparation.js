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
src += `\nglobalThis.__api={get etat(){return etat;},preparerMiniJeu,gererReparation,html:()=>overlay.innerHTML,dessiner,svgModelePC,MODELLES_PC,svgOutil};`;
vm.runInContext(src, context, { filename: "game.js" });
const api = context.__api;

function ok(condition, message) {
  assert.ok(condition, message);
  console.log("OK - " + message);
}

// Les six missions disposent de modèles de PC visuellement distincts.
const modeles = Object.keys(api.MODELLES_PC);
ok(modeles.length === 6, "six modèles de PC sont enregistrés");
const rendus = modeles.map((modele) => api.svgModelePC(modele));
ok(new Set(rendus).size === rendus.length, "chaque modèle produit un SVG unique");

const cmd = {
  id: 1,
  nom: "Test",
  piece: "RAM",
  mission: {
    id: "ram",
    label: "RAM",
    symptome: "erreurs mémoire",
    outils: ["tournevis", "tapis", "bracelet", "air", "pince", "pate", "piece"],
    etapes: [
      "diagnostic", "sauvegarde", "eteindre", "debrancher", "bracelet",
      "ouvrir", "nettoyer", "retirer", "pate", "installer", "fermer",
      "visser", "brancher", "allumer", "verifier",
    ],
  },
  ordinateur: "tour de bureau",
  modele: "tour-bureau",
  patience: 40000,
};

api.etat.stock.RAM = 1;
api.preparerMiniJeu({ commande: cmd, mission: cmd.mission, intervention: null });
const r = () => api.etat.reparation;
const step = () => r().etapes[r().index];
const doA = (action, donnees = {}) => api.gererReparation(action, donnees);
const etapeOutil = (outil) => {
  doA("outil", { outil });
  doA("cible", { cible: outil });
};

ok(api.html().includes("modele-tour-bureau"), "le boîtier affiche le modèle de la mission");
ok(api.html().includes('data-modele="loupe"'), "la loupe de diagnostic est un vrai outil SVG");
ok(!api.html().includes('data-action="action-simple"'), "les anciens choix abstraits ont disparu");

ok(step() === "diagnostic", "étape diagnostic");
etapeOutil("diagnostic");
ok(step() === "sauvegarde", "sauvegarde avec la clé USB");
etapeOutil("sauvegarde");
ok(step() === "eteindre", "extinction avec le bouton d'arrêt");
etapeOutil("eteindre");
ok(step() === "debrancher", "débranchement avec le câble d'alimentation");
etapeOutil("debrancher");
ok(step() === "bracelet", "bracelet antistatique appliqué au point de terre");
etapeOutil("bracelet");

ok(step() === "ouvrir", "ouverture");
for (const i of [0, 1, 2, 3]) {
  doA("outil", { outil: "tournevis" });
  doA("vis", { index: String(i) });
}
ok(r().visBoite === 4, "quatre vis rangées dans la boîte");
doA("capot");
ok(r().capotOuvert === true, "capot ouvert");

ok(step() === "nettoyer", "nettoyage");
doA("outil", { outil: "air" });
doA("poussiere"); doA("poussiere"); doA("poussiere");

ok(step() === "retirer", "retrait avec la pince");
doA("outil", { outil: "pince" });
doA("ancienne");

ok(step() === "pate", "pâte thermique");
doA("outil", { outil: "pate" });
doA("pate");

ok(step() === "installer", "installation de la pièce");
doA("outil", { outil: "piece" });
doA("slot");

ok(step() === "fermer", "fermeture");
doA("capot");

ok(step() === "visser", "revissage");
for (const i of [0, 1, 2, 3]) {
  doA("outil", { outil: "tournevis" });
  doA("prendre-vis", { index: String(i) });
  doA("vis", { index: String(i) });
}

ok(step() === "brancher", "rebranchement");
etapeOutil("brancher");
ok(step() === "allumer", "allumage");
doA("power");
ok(step() === "verifier", "vérification finale avec l'écran de test");
etapeOutil("verifier");

ok(api.etat.reparation === null, "réparation terminée");

// Le délégué de clic de l'overlay doit transmettre les actions « outil » et « cible ».
api.preparerMiniJeu({ commande: cmd, mission: cmd.mission, intervention: null });
const clicOverlay = handlers.get("overlay")?.get("click");
ok(typeof clicOverlay === "function", "le gestionnaire de clics de l'overlay est enregistré");
clicOverlay({
  target: { closest: () => ({ dataset: { action: "outil", outil: "diagnostic" } }) },
});
ok(r().outil === "diagnostic", "le clic délégué sélectionne la loupe");
clicOverlay({
  target: { closest: () => ({ dataset: { action: "cible", cible: "diagnostic" } }) },
});
ok(step() === "sauvegarde", "le clic délégué applique l'outil sur la zone du PC");

api.dessiner();
console.log("PASS");
