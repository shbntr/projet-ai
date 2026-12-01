"use strict";

// Jeu 2D : un stagiaire enchaîne accueil, dons des habitants, rangement, dialogue et réparations.
const canvas = document.getElementById("monde");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");

const JOURS = 7;
const DUREE_JOUR_MS = 180000;      // 3 minutes par journée
const PATIENCE_CLIENT_MS = 60000;  // temps d'attente au comptoir
const PATIENCE_DON_MS = 90000;     // temps d'attente au point de dons
const BONUS_CAFE_MS = 15000;
const LARGEUR_MONDE = 1600;
const HAUTEUR_MONDE = 900;
const VITESSE_JOUEUR = 210;
const TYPES_PIECES = [
  "RAM", "SSD", "Ventilateur", "Alimentation", "Carte graphique", "Câbles", "Pâte thermique",
];

const OBJECTIFS_JOURS = [
  { clients: 1, pieces: 1, reparations: 1 },
  { clients: 2, pieces: 2, reparations: 2 },
  { clients: 2, pieces: 2, reparations: 2 },
  { clients: 3, pieces: 3, reparations: 3 },
  { clients: 3, pieces: 3, reparations: 3 },
  { clients: 4, pieces: 4, reparations: 4 },
  { clients: 4, pieces: 4, reparations: 4 },
];

const NOMS_CLIENTS = [
  "Mme Bernard", "M. Caron", "Mme Diallo", "M. Fabre", "Mme Garnier",
  "M. Haddad", "Mme Ibarra", "M. Joly", "Mme Kowalski", "M. Lambert",
  "Mme Moreau", "M. Novak", "Mme Ollivier", "M. Perrin", "Mme Rahmani",
  "M. Silva", "Mme Traoré", "M. Vasseur", "Mme Weber", "M. Xavier",
];

const ORDINATEURS = ["portable", "tour", "tablette", "PC tout-en-un", "netbook"];

// Chaque mission utilise un modèle de PC distinct, avec une silhouette, des couleurs
// et un agencement interne reconnaissables. Les modèles sont dessinés en SVG dans
// l'overlay et en canvas dans le monde.
const MODELLES_PC = {
  "tour-bureau": { label: "Tour de bureau", famille: "tour", couleur: "#526477", accent: "#7ee787" },
  "portable-pro": { label: "Portable professionnel", famille: "portable", couleur: "#33465a", accent: "#4aa3df" },
  "aio-famille": { label: "PC tout-en-un", famille: "aio", couleur: "#3a4a5a", accent: "#74b9ff" },
  "tour-gamer": { label: "Tour gamer RGB", famille: "tour", couleur: "#2b3745", accent: "#ff6b9d" },
  "station-travail": { label: "Station de travail", famille: "tour", couleur: "#5b6570", accent: "#ffd166" },
  "mini-pc": { label: "Mini-PC", famille: "mini", couleur: "#3f4d5c", accent: "#9b8cff" },
};

const MODELLES_PAR_TYPE = {
  portable: "portable-pro",
  netbook: "portable-pro",
  tablette: "portable-pro",
  tour: "tour-bureau",
  "PC tout-en-un": "aio-famille",
};

function identifiantModele(commande) {
  return commande?.modele || MODELLES_PAR_TYPE[commande?.ordinateur] || "tour-bureau";
}

const MISSIONS = [
  {
    id: "ram",
    label: "PC qui rame et se fige",
    piece: "RAM",
    ordinateur: "tour de bureau",
    modele: "tour-bureau",
    symptome: "Le PC rame, se fige et affiche des erreurs mémoire.",
  },
  {
    id: "ssd",
    label: "Système très lent",
    piece: "SSD",
    ordinateur: "portable professionnel",
    modele: "portable-pro",
    symptome: "Le système est très lent et le disque signale des erreurs.",
  },
  {
    id: "ventilateur",
    label: "PC qui chauffe et s'éteint",
    piece: "Ventilateur",
    ordinateur: "PC tout-en-un",
    modele: "aio-famille",
    symptome: "L'ordinateur chauffe, fait du bruit et s'éteint.",
  },
  {
    id: "alimentation",
    label: "PC qui ne démarre plus",
    piece: "Alimentation",
    ordinateur: "tour gamer",
    modele: "tour-gamer",
    symptome: "Le PC ne démarre plus du tout.",
  },
  {
    id: "gpu",
    label: "Affichage instable",
    piece: "Carte graphique",
    ordinateur: "station de travail",
    modele: "station-travail",
    symptome: "Artefacts à l'écran, plantages en jeu ou pas d'affichage.",
  },
  {
    id: "cables",
    label: "Coupures aléatoires",
    piece: "Câbles",
    ordinateur: "mini-PC",
    modele: "mini-pc",
    symptome: "Coupures aléatoires, périphériques non détectés.",
  },
  {
    id: "pate",
    label: "PC qui chauffe sans bruit",
    piece: "Pâte thermique",
    ordinateur: "tour de bureau",
    modele: "tour-bureau",
    symptome: "Le PC chauffe beaucoup mais le ventilateur reste silencieux.",
  },
];

// Le client décrit seulement un symptôme. C'est au technicien de formuler une
// hypothèse, puis de la confirmer à la loupe dans le boîtier ouvert.
const DIAGNOSTICS = {
  ram: {
    titre: "Mémoire instable",
    cause: "RAM",
    travail: "Remplacer la barrette RAM défectueuse",
    explication: "Des erreurs mémoire et des gelures répétés désignent la barrette RAM.",
    indiceSupplementaire: "Les plantages surviennent même après réinstallation du système.",
    bonneHypothese: "ram",
    hypotheses: [
      { id: "ram", label: "Barrette RAM défectueuse" },
      { id: "ssd", label: "Disque SSD en fin de vie" },
      { id: "alimentation", label: "Alimentation instable" },
    ],
  },
  ssd: {
    titre: "Stockage défaillant",
    cause: "SSD",
    travail: "Sauvegarder les données puis remplacer le SSD",
    explication: "Un système très lent avec des erreurs de disque indique un SSD en fin de vie.",
    indiceSupplementaire: "Le disque clicotte et les lectures sont très lentes.",
    bonneHypothese: "ssd",
    hypotheses: [
      { id: "ssd", label: "SSD en fin de vie" },
      { id: "ram", label: "Manque de mémoire vive" },
      { id: "cables", label: "Câble de disque desserré" },
    ],
  },
  ventilateur: {
    titre: "Surchauffe",
    cause: "Ventilateur",
    travail: "Renouveler la pâte thermique sur le CPU et contrôler le ventilateur",
    explication: "Un PC qui chauffe, fait du bruit et s'éteint a un ventilateur défectueux : le remplacer et renouveler la pâte thermique du CPU.",
    indiceSupplementaire: "Le ventilateur fait un bruit de raclement et tourne au ralenti : il faut le remplacer.",
    bonneHypothese: "ventilateur",
    hypotheses: [
      { id: "ventilateur", label: "Ventilateur défectueux" },
      { id: "pate", label: "Pâte thermique desséchée" },
      { id: "alimentation", label: "Alimentation qui chauffe" },
    ],
  },
  alimentation: {
    titre: "Démarrage impossible",
    cause: "Alimentation",
    travail: "Mesurer la tension puis remplacer l'alimentation",
    explication: "Aucun voyant, aucun ventilateur : l'alimentation ne fournit plus de tension.",
    indiceSupplementaire: "Le voyant d'alimentation reste éteint, même après changement de câble.",
    bonneHypothese: "alimentation",
    hypotheses: [
      { id: "alimentation", label: "Alimentation défectueuse" },
      { id: "cables", label: "Câble secteur coupé" },
      { id: "carte-mere", label: "Carte mère hors service" },
    ],
  },
  gpu: {
    titre: "Affichage instable",
    cause: "Carte graphique",
    travail: "Remplacer la carte graphique défectueuse",
    explication: "Des artefacts et des plantages graphiques signalent la carte graphique.",
    indiceSupplementaire: "Les artefacts apparaissent dès l'affichage du bureau.",
    bonneHypothese: "gpu",
    hypotheses: [
      { id: "gpu", label: "Carte graphique défectueuse" },
      { id: "ram", label: "Erreur mémoire vidéo" },
      { id: "ecran", label: "Écran à remplacer" },
    ],
  },
  cables: {
    titre: "Coupures intermittentes",
    cause: "Câbles",
    travail: "Remplacer les câbles et reconnecter les périphériques",
    explication: "Les coupures aléatoires et les périphériques non détectés viennent des câbles.",
    indiceSupplementaire: "En bougeant le câble, le périphérique se reconnecte par moments.",
    bonneHypothese: "cables",
    hypotheses: [
      { id: "cables", label: "Câbles desserrés ou coupés" },
      { id: "alimentation", label: "Alimentation instable" },
      { id: "ssd", label: "Disque qui se déconnecte" },
    ],
  },
  pate: {
    titre: "Surchauffe silencieuse",
    cause: "Pâte thermique",
    travail: "Renouveler la pâte thermique sur le CPU",
    explication: "Le ventilateur tourne normalement mais la pâte thermique est desséchée : la chaleur ne passe plus du CPU vers le radiateur.",
    indiceSupplementaire: "Le ventilateur reste silencieux, pourtant le CPU affiche 95 °C au bout de deux minutes.",
    bonneHypothese: "pate",
    hypotheses: [
      { id: "pate", label: "Pâte thermique desséchée" },
      { id: "ventilateur", label: "Ventilateur défectueux" },
      { id: "alimentation", label: "Alimentation qui chauffe" },
    ],
  },
  intervention: {
    titre: "Panne à domicile",
    cause: "Câbles",
    travail: "Contrôler et remplacer le câblage du PC",
    explication: "Le PC de l'habitant coupe sans raison : un câble interne est desserré.",
    indiceSupplementaire: "Le PC redémarre quand on appuie sur le câble d'alimentation interne.",
    bonneHypothese: "cables",
    hypotheses: [
      { id: "cables", label: "Câbles desserrés ou coupés" },
      { id: "alimentation", label: "Alimentation défectueuse" },
      { id: "ram", label: "Barrette RAM mal clipsée" },
    ],
  },
};

function diagnosticMission(mission) {
  return DIAGNOSTICS[mission?.id] || DIAGNOSTICS.ram;
}

const MAISONS = [
  { type: "RAM", x: 860, y: 150, nom: "Mme Martin", couleur: "#e76f51" },
  { type: "SSD", x: 1120, y: 150, nom: "M. Dubois", couleur: "#2a9d8f" },
  { type: "Ventilateur", x: 1380, y: 150, nom: "Mme Leroy", couleur: "#e9c46a" },
  { type: "Alimentation", x: 860, y: 690, nom: "M. Petit", couleur: "#8ab17d" },
  { type: "Carte graphique", x: 1120, y: 690, nom: "Mme Laurent", couleur: "#6c7bd6" },
  { type: "Câbles", x: 1380, y: 690, nom: "M. Morel", couleur: "#c08497" },
];

const ARBRES = [[790, 250], [1280, 300], [790, 560], [1280, 820], [1500, 450]];
const POINT_DONS = { x: 600, y: 150, w: 100, h: 30 };

// Zones infranchissables (mobilier, maisons, arbres et murs avec ouverture).
const OBSTACLES = [
  { x: 710, y: -20, w: 14, h: 400 },
  { x: 710, y: 520, w: 14, h: 400 },
  { x: 120, y: 300, w: 180, h: 30 },
  { x: 380, y: 248, w: 220, h: 82 },
  { x: 380, y: 640, w: 220, h: 40 },
  { x: 50, y: 720, w: 60, h: 50 },
  { x: 120, y: 600, w: 180, h: 60 },
  { x: 40, y: 40, w: 260, h: 40 },
  { x: POINT_DONS.x, y: POINT_DONS.y, w: POINT_DONS.w, h: POINT_DONS.h },
  ...MAISONS.map((maison) => ({ x: maison.x - 55, y: maison.y - 40, w: 110, h: 80 })),
  ...ARBRES.map(([x, y]) => ({ x: x - 22, y: y - 28, w: 44, h: 62 })),
];

// Vraie boîte à outils : chaque outil est un modèle 2D distinct, rangé par
// compartiment. Le joueur prend un outil, puis agit librement sur le PC.
const OUTILS_INFO = {
  "tournevis-ph1": { label: "Tournevis Philips PH1", categorie: "Tournevis" },
  "tournevis-ph2": { label: "Tournevis Philips PH2", categorie: "Tournevis" },
  "tournevis-plat": { label: "Tournevis plat 3 mm", categorie: "Tournevis" },
  "tournevis-torx": { label: "Tournevis Torx T10", categorie: "Tournevis" },
  pince: { label: "Pince à épiler", categorie: "Précision et nettoyage" },
  pinceau: { label: "Pinceau antistatique", categorie: "Précision et nettoyage" },
  air: { label: "Bombe à air", categorie: "Précision et nettoyage" },
  pate: { label: "Pâte thermique", categorie: "Précision et nettoyage" },
  tapis: { label: "Tapis antistatique", categorie: "Sécurité" },
  bracelet: { label: "Bracelet antistatique", categorie: "Sécurité" },
  cable: { label: "Câble d'alimentation", categorie: "Sécurité" },
  multimetre: { label: "Multimètre", categorie: "Mesure et test" },
  sauvegarde_usb: { label: "Clé USB", categorie: "Mesure et test" },
  diagnostic: { label: "Loupe d'inspection", categorie: "Mesure et test" },
  verifier: { label: "Écran de test", categorie: "Mesure et test" },
  piece: { label: "Pièce de remplacement", categorie: "Pièces" },
};

const OUTILS_PAR_CATEGORIE = {
  Tournevis: ["tournevis-ph1", "tournevis-ph2", "tournevis-plat", "tournevis-torx"],
  "Précision et nettoyage": ["pince", "pinceau", "air", "pate"],
  Sécurité: ["tapis", "bracelet", "cable"],
  "Mesure et test": ["multimetre", "sauvegarde_usb", "diagnostic", "verifier"],
  Pièces: ["piece"],
};

// Toutes les pièces présentes dans un PC, selon sa famille. La pièce en panne
// est mise en évidence dans le boîtier ouvert.
const COMPOSANTS_PAR_FAMILLE = {
  tour: ["Carte mère", "CPU", "RAM", "SSD", "Carte graphique", "Alimentation", "Ventilateur", "Câbles"],
  portable: ["Carte mère", "CPU", "RAM", "SSD", "Batterie", "Ventilateur", "Écran", "Câbles"],
  aio: ["Carte mère", "CPU", "RAM", "SSD", "Alimentation", "Ventilateur", "Écran", "Câbles"],
  mini: ["Carte mère", "CPU", "RAM", "SSD", "Alimentation", "Ventilateur", "Câbles"],
};

// Liste de contrôle indicative : l'ordre des gestes est libre, seules les
// précautions électriques et la fermeture du boîtier sont vérifiées.
function objectifsReparation(mission) {
  const diagnostic = diagnosticMission(mission);
  const liste = [
    { id: "hypothese", label: "Formuler une hypothèse d'après le symptôme" },
    { id: "diagnostic", label: "Confirmer la panne avec la loupe" },
    { id: "securite", label: "Éteindre le PC et retirer le câble secteur" },
    { id: "esd", label: "Poser le tapis et attacher le bracelet à la terre" },
    { id: "ouvrir", label: "Retirer les 4 vis et ouvrir le boîtier" },
    { id: "nettoyer", label: "Dépoussiérer les 3 zones intérieures" },
  ];
  if (mission?.id === "ssd") liste.push({ id: "sauvegarde", label: "Sauvegarder les données sur clé USB" });
  if (["ventilateur", "pate"].includes(mission?.id)) liste.push({ id: "pate", label: "Renouveler la pâte thermique sur le CPU" });
  if (["alimentation", "cables"].includes(mission?.id)) liste.push({ id: "multimetre", label: "Mesurer la tension au multimètre" });
  if (diagnostic.cause !== "Pâte thermique") {
    liste.push({ id: "remplacer", label: `Retirer l'ancienne pièce et installer ${mission?.piece || "la neuve"}` });
  }
  liste.push(
    { id: "fermer", label: "Refermer le boîtier et remettre les 4 vis" },
    { id: "brancher", label: "Rebrancher le câble secteur" },
    { id: "tester", label: "Allumer et lancer le test final" }
  );
  return liste;
}

function objectifFait(r, id) {
  switch (id) {
    case "hypothese": return r.hypotheseFaite;
    case "diagnostic": return r.diagnosticFait;
    case "securite": return r.arretFait && r.debranchementFait;
    case "esd": return r.tapisFait && r.esdFait;
    case "ouvrir": return r.ouvertureFaite;
    case "nettoyer": return r.poussiere <= 0;
    case "sauvegarde": return r.sauvegardeFaite;
    case "pate": return r.pateAppliquee;
    case "multimetre": return r.mesureFaite;
    case "remplacer": return r.ancienneRetiree && r.pieceInstallee;
    case "fermer": return r.fermetureFaite;
    case "brancher": return r.rebranchementFait;
    case "tester": return r.verifFaite;
    default: return false;
  }
}

function objectifsManquants(r) {
  return r.objectifs.filter((o) => o.id !== "tester" && !objectifFait(r, o.id)).map((o) => o.label);
}

function composantsPourModele(modele, piece) {
  const famille = MODELLES_PC[modele]?.famille || "tour";
  const noms = [...(COMPOSANTS_PAR_FAMILLE[famille] || COMPOSANTS_PAR_FAMILLE.tour)];
  // La pâte thermique n'est pas une pièce du boîtier : c'est le CPU qui reçoit l'application.
  if (piece && piece !== "Pâte thermique" && !noms.includes(piece)) noms.push(piece);
  return noms.map((nom) => ({ nom, etat: nom === piece ? "defectueux" : "ok" }));
}

function estTournevis(cle) {
  return typeof cle === "string" && cle.startsWith("tournevis");
}

function outilPourPiece(piece) {
  if (piece === "Pâte thermique") return "pate";
  if (piece === "RAM" || piece === "Câbles") return "pince";
  if (piece === "SSD") return "tournevis-ph1";
  if (piece === "Alimentation" || piece === "Carte graphique" || piece === "Ventilateur") return "tournevis-ph2";
  return "pince";
}

// Gestes possibles sur le poste, utilisables dans n'importe quel ordre.
const GESTES_REPARATION = {
  power: { label: "Bouton marche / arrêt", outil: null, icone: "interrupteur" },
  cable: { label: "Prise secteur", outil: "cable", icone: "cable" },
  tapis: { label: "Plan de travail antistatique", outil: "tapis", icone: "tapis" },
  esd: { label: "Point de mise à la terre", outil: "bracelet", icone: "bracelet" },
  sauvegarde: { label: "Port USB", outil: "sauvegarde_usb", icone: "sauvegarde_usb" },
  mesure: { label: "Point de test de la carte", outil: "multimetre", icone: "multimetre" },
  test: { label: "Écran de contrôle — test final", outil: "verifier", icone: "verifier" },
};

const touches = new Set();
let identifiantSuivant = 0;
let identifiantDonSuivant = 0;
let contexteAudio = null;
let etat = null;

/* ---------- Utilitaires, stockage et audio ---------- */

function lireStockage(cle, defaut) {
  try {
    return localStorage.getItem(cle) ?? defaut;
  } catch (_) {
    return defaut;
  }
}

function ecrireStockage(cle, valeur) {
  try {
    localStorage.setItem(cle, String(valeur));
  } catch (_) {
    // Stockage indisponible : le jeu continue sans sauvegarde.
  }
}

function melanger(liste) {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

/* ---------- Modèles 2D en SVG : outils, pièces et ordinateurs ---------- */

function modele2d(formes, classe = "") {
  return `<svg class="modele-2d ${classe}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${formes}</svg>`;
}

// Quatre vrais tournevis : manche, tige et embout diffèrent (PH1, PH2, plat, Torx).
function formeTournevis(cle, manche, clair, pointe) {
  const id = cle.replace(/[^a-z0-9-]/g, "");
  return `
    <defs>
      <linearGradient id="${id}-manche" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${clair}"/><stop offset="1" stop-color="${manche}"/>
      </linearGradient>
      <linearGradient id="${id}-tige" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#eef3f8"/><stop offset="0.5" stop-color="#aebdcb"/><stop offset="1" stop-color="#7f93a6"/>
      </linearGradient>
    </defs>
    <rect x="2" y="18" width="20" height="12" rx="6" fill="url(#${id}-manche)" stroke="${manche}"/>
    <rect x="4" y="20" width="16" height="2" rx="1" fill="rgba(255,255,255,0.3)"/>
    <path d="M7 18v12M11 18v12M15 18v12" stroke="${manche}" stroke-width="1.2" opacity="0.45"/>
    <rect x="20" y="20" width="18" height="8" rx="2" fill="url(#${id}-tige)"/>
    <rect x="21" y="22" width="16" height="1.5" fill="rgba(255,255,255,0.35)"/>
    <rect x="36" y="21.5" width="4" height="5" rx="1" fill="#7ee787" opacity="0.9"/>
    ${pointe}
  `;
}

const POINTES_TOURNEVIS = {
  ph1: `<path d="M39 20h6v8h-6z" fill="#dfe8f1" stroke="#8d9bab" stroke-width="0.8"/>
        <path d="M41.5 22h1.5v4h-1.5zM40 23.6h4v1.2h-4z" fill="#6f8296"/>`,
  ph2: `<path d="M40 19 L47 23 L47 25 L40 29 Z" fill="#dfe8f1" stroke="#8d9bab" stroke-width="0.8"/>
        <path d="M43 21.5 L46 23.5 L46 24.5 L43 26.5 Z" fill="#6f8296"/>`,
  plat: `<path d="M38 19h9v10h-9z" fill="#dfe8f1" stroke="#8d9bab" stroke-width="0.8"/>
         <path d="M38 22h9M38 26h9" stroke="#8d9bab" stroke-width="0.8"/>`,
  torx: `<polygon points="41,19 44,19 44,21 47,21 47,24 44,24 44,27 41,27 41,24 38,24 38,21 41,21"
           fill="#dfe8f1" stroke="#8d9bab" stroke-width="0.8"/>`,
};

function svgOutil(cle) {
  const formes = {
    "tournevis-ph1": formeTournevis("tournevis-ph1", "#c94b3a", "#ff7b66", POINTES_TOURNEVIS.ph1),
    "tournevis-ph2": formeTournevis("tournevis-ph2", "#2f6ea5", "#4aa3df", POINTES_TOURNEVIS.ph2),
    "tournevis-plat": formeTournevis("tournevis-plat", "#8a5a2b", "#d59a5c", POINTES_TOURNEVIS.plat),
    "tournevis-torx": formeTournevis("tournevis-torx", "#a8891f", "#ffd166", POINTES_TOURNEVIS.torx),
    tournevis: formeTournevis("tournevis", "#c94b3a", "#ff7b66", POINTES_TOURNEVIS.ph2),
    air: `
      <rect x="12" y="14" width="24" height="28" rx="4" fill="#4aa3df"/>
      <rect x="12" y="14" width="24" height="6" fill="#7ee787"/>
      <rect x="20" y="9" width="8" height="6" fill="#c9d3df"/>
      <path d="M28 10 L40 5 L40 15 Z" fill="#e8eef5"/>
      <path d="M41 5 L47 2 M43 11 L48 11 M41 17 L47 20" stroke="#9db4cc" stroke-width="2" fill="none"/>
    `,
    sauvegarde: `
      <rect x="8" y="8" width="32" height="32" rx="3" fill="#34495e"/>
      <rect x="14" y="8" width="14" height="13" fill="#c9d3df"/>
      <rect x="17" y="11" width="8" height="8" fill="#263744"/>
      <rect x="12" y="27" width="24" height="13" fill="#e8eef5"/>
      <path d="M16 32h16M16 36h12" stroke="#8d9bab" stroke-width="2"/>
    `,
    debrancher: `
      <path d="M5 34 C14 42 22 15 32 24" stroke="#e76f51" stroke-width="5" fill="none"/>
      <rect x="30" y="17" width="12" height="15" rx="2" fill="#c9d3df"/>
      <rect x="33" y="11" width="2" height="7" fill="#8d9bab"/>
      <rect x="38" y="11" width="2" height="7" fill="#8d9bab"/>
    `,
    multimetre: `
      <rect x="10" y="5" width="28" height="38" rx="5" fill="#ffd166"/>
      <rect x="14" y="9" width="20" height="13" fill="#263744"/>
      <path d="M18 18h12" stroke="#7ee787" stroke-width="2"/>
      <circle cx="24" cy="32" r="6" fill="#34495e"/>
      <path d="M24 26v12M18 32h12" stroke="#e8eef5" stroke-width="2"/>
    `,
    cable: `
      <circle cx="20" cy="20" r="12" fill="rgba(126,231,135,0.15)" stroke="#7ee787" stroke-width="4"/>
      <path d="M29 29 L43 43" stroke="#7ee787" stroke-width="5"/>
      <path d="M13 20h14" stroke="#e8eef5" stroke-width="2"/>
    `,
    pinceau: `
      <defs><linearGradient id="tool-bois" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d59a5c"/><stop offset="1" stop-color="#8a5a2b"/></linearGradient></defs>
      <path d="M19 6h10l-1 20h-8z" fill="url(#tool-bois)" stroke="#6b4423"/>
      <rect x="18" y="25" width="12" height="6" rx="1" fill="#b8c7d9" stroke="#7f93a6"/>
      <path d="M18 31h12l-3 12h-6z" fill="#e2d3b6" stroke="#a89880"/>
      <path d="M21 32v10M24 32v11M27 32v10" stroke="#bfae90" stroke-width="0.8"/>
      <path d="M21 9h6M21 14h6" stroke="#f0c08a" stroke-width="1" opacity="0.6"/>
    `,
    pince: `
      <defs><linearGradient id="tool-pince" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8eef5"/><stop offset="1" stop-color="#8d9bab"/></linearGradient></defs>
      <path d="M15 6 C13 18 20 30 23 43 L25 43 C22 28 17 17 19 6 Z" fill="url(#tool-pince)" stroke="#5c6773"/>
      <path d="M33 6 C35 18 28 30 25 43 L23 43 C26 28 31 17 29 6 Z" fill="url(#tool-pince)" stroke="#5c6773"/>
      <rect x="17" y="7" width="5" height="9" rx="2" fill="#ffd166"/>
      <rect x="26" y="7" width="5" height="9" rx="2" fill="#ffd166"/>
      <circle cx="24" cy="20" r="2.2" fill="#4aa3df"/>
    `,
    pate: `
      <defs><linearGradient id="tool-tube" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f4f7fa"/><stop offset="1" stop-color="#b8c7d9"/></linearGradient></defs>
      <rect x="15" y="5" width="18" height="28" rx="3" fill="url(#tool-tube)" stroke="#7f93a6"/>
      <rect x="16" y="21" width="16" height="10" rx="1" fill="#e76f51"/>
      <text x="19" y="29" font-size="5" fill="#fff" font-family="sans-serif">TC</text>
      <path d="M19 33h10l-2 6h-6z" fill="#dfe8f1" stroke="#7f93a6"/>
      <path d="M21 39h6" stroke="#8d9bab" stroke-width="2"/>
      <rect x="20" y="9" width="8" height="2" fill="#9db4cc"/>
      <rect x="20" y="13" width="8" height="2" fill="#9db4cc"/>
    `,
    tapis: `
      <defs><pattern id="tool-grille" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0h6M0 0v6" stroke="#3d5568" stroke-width="0.6"/></pattern></defs>
      <rect x="3" y="11" width="42" height="26" rx="3" fill="#2f4a5e" stroke="#7ee787" stroke-width="1.5"/>
      <rect x="5" y="13" width="38" height="22" rx="2" fill="url(#tool-grille)"/>
      <circle cx="40" cy="33" r="2.5" fill="#ffd166" stroke="#8d9bab"/>
      <path d="M42 33h5" stroke="#ffd166" stroke-width="1.5"/>
    `,
    bracelet: `
      <defs><linearGradient id="tool-bracelet" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4aa3df"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <path d="M9 19 C9 9 39 9 39 19 C39 29 9 29 9 19 Z" fill="url(#tool-bracelet)" stroke="#1b2530"/>
      <path d="M13 19 C13 13 35 13 35 19 C35 25 13 25 13 19 Z" fill="#1b2530" opacity="0.65"/>
      <rect x="31" y="24" width="9" height="8" rx="2" fill="#34495e" stroke="#c9d3df"/>
      <path d="M40 28 C44 28 43 36 47 38" stroke="#ffd166" stroke-width="1.8" fill="none" stroke-dasharray="2 2"/>
      <circle cx="47" cy="39" r="2" fill="#c9d3df"/>
    `,
    sauvegarde_usb: `
      <defs><linearGradient id="tool-usb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8eef5"/><stop offset="1" stop-color="#9db4cc"/></linearGradient></defs>
      <rect x="13" y="15" width="23" height="18" rx="3" fill="#263744" stroke="#7f93a6"/>
      <rect x="16" y="18" width="17" height="12" rx="1" fill="#4aa3df"/>
      <path d="M11 18h3v12h-3z" fill="url(#tool-usb)" stroke="#7f93a6"/>
      <rect x="12" y="21" width="2" height="2" fill="#1b2530"/><rect x="12" y="26" width="2" height="2" fill="#1b2530"/>
      <circle cx="33" cy="24" r="1.6" fill="#7ee787"/>
      <rect x="36" y="20" width="7" height="8" rx="2" fill="#34495e"/>
    `,
    loupe: `
      <circle cx="20" cy="19" r="12" fill="rgba(116,185,255,0.25)" stroke="#c9d3df" stroke-width="3"/>
      <circle cx="20" cy="19" r="9" fill="none" stroke="#fff" stroke-width="1" opacity="0.6"/>
      <path d="M29 28 L43 43" stroke="#8a5a2b" stroke-width="6" stroke-linecap="round"/>
      <path d="M31 30 L42 41" stroke="#d59a5c" stroke-width="2" stroke-linecap="round"/>
      <path d="M16 14l5-3M14 20h4" stroke="#fff" stroke-width="1.2" opacity="0.7"/>
    `,
    interrupteur: `
      <circle cx="24" cy="24" r="16" fill="#3a4a5a" stroke="#c9d3df" stroke-width="2"/>
      <circle cx="24" cy="24" r="11" fill="#263744" stroke="#7ee787" stroke-width="2"/>
      <path d="M24 14v10" stroke="#7ee787" stroke-width="3" stroke-linecap="round"/>
      <path d="M17 19a9 9 0 1 0 14 0" fill="none" stroke="#7ee787" stroke-width="3" stroke-linecap="round"/>
    `,
    brancher: `
      <path d="M6 40 C12 30 18 38 24 24" stroke="#e76f51" stroke-width="5" fill="none" stroke-linecap="round"/>
      <rect x="24" y="15" width="14" height="18" rx="3" fill="#c9d3df" stroke="#7f93a6"/>
      <rect x="27" y="9" width="2.5" height="7" fill="#8d9bab"/><rect x="33" y="9" width="2.5" height="7" fill="#8d9bab"/>
      <path d="M40 18h5v10h-5z" fill="#34495e"/>
      <path d="M43 16v14" stroke="#7ee787" stroke-width="2"/>
    `,
    verifier: `
      <rect x="5" y="8" width="38" height="27" rx="3" fill="#2f3e50" stroke="#8d9bab"/>
      <rect x="8" y="11" width="32" height="20" rx="1" fill="#1e5a37"/>
      <path d="M15 21l6 6 13-14" stroke="#7ee787" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="21" y="35" width="6" height="5" fill="#8d9bab"/>
      <rect x="14" y="40" width="20" height="3" rx="1.5" fill="#aebdcb"/>
    `,
  };
  formes.cable = formes.brancher;
  formes.diagnostic = formes.loupe;
  const svg = modele2d(formes[cle] || formes.tournevis, "outil-modele");
  return svg.replace("<svg ", `<svg data-modele="${cle}" `);
}

function svgPiece(type) {
  const formes = {
    RAM: `
      <defs><linearGradient id="ram-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f7a63"/><stop offset="1" stop-color="#145246"/></linearGradient></defs>
      <rect x="3" y="14" width="42" height="18" rx="2" fill="url(#ram-pcb)" stroke="#0f3d33" stroke-width="1"/>
      <rect x="6" y="10" width="8" height="5" rx="1" fill="#1b2430"/><rect x="16" y="10" width="8" height="5" rx="1" fill="#1b2430"/>
      <rect x="26" y="10" width="8" height="5" rx="1" fill="#1b2430"/><rect x="36" y="10" width="6" height="5" rx="1" fill="#1b2430"/>
      <rect x="7" y="11" width="6" height="3" fill="#dfe8f1"/><rect x="17" y="11" width="6" height="3" fill="#dfe8f1"/>
      <rect x="27" y="11" width="6" height="3" fill="#dfe8f1"/><rect x="37" y="11" width="4" height="3" fill="#dfe8f1"/>
      <rect x="22" y="14" width="4" height="18" fill="#0f3d33"/>
      <rect x="4" y="16" width="14" height="14" rx="1" fill="#145246" stroke="#0f3d33"/>
      <text x="6" y="26" font-size="6" fill="#7ee787" font-family="sans-serif">DDR4</text>
      <g fill="#d4af37">${[5,8,11,14,17,27,30,33,36,39].map(x=>`<rect x="${x}" y="32" width="2" height="4"/>`).join("")}</g>
      <path d="M4 17h14M4 29h14" stroke="#7ee787" stroke-width="0.8" opacity="0.8"/>
      <rect x="6" y="21" width="12" height="2" fill="#7ee787" opacity="0.7"/>
    `,
    SSD: `
      <defs><linearGradient id="ssd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#55657a"/><stop offset="1" stop-color="#2f3e50"/></linearGradient></defs>
      <rect x="4" y="10" width="40" height="28" rx="3" fill="url(#ssd)" stroke="#1b2530" stroke-width="1"/>
      <rect x="7" y="13" width="24" height="22" rx="2" fill="#263744"/>
      <rect x="9" y="15" width="8" height="6" rx="1" fill="#1b2430"/><rect x="19" y="15" width="10" height="6" rx="1" fill="#1b2430"/>
      <rect x="9" y="24" width="20" height="8" rx="1" fill="#1b2430"/>
      <text x="13" y="30" font-size="5" fill="#9db4cc" font-family="sans-serif">SSD</text>
      <rect x="33" y="14" width="8" height="20" rx="1" fill="#c9d3df"/>
      <g fill="#8d9bab">${[16,20,24,28,32].map(y=>`<rect x="34.5" y="${y}" width="5" height="1.2"/>`).join("")}</g>
    `,
    Ventilateur: `
      <defs><radialGradient id="fan"><stop offset="0" stop-color="#5c6773"/><stop offset="1" stop-color="#1f2933"/></radialGradient></defs>
      <rect x="5" y="5" width="38" height="38" rx="5" fill="#2b3745" stroke="#5c6773" stroke-width="1.5"/>
      <circle cx="24" cy="24" r="15" fill="url(#fan)" stroke="#8d9bab" stroke-width="1"/>
      <g fill="#b8c7d9" opacity="0.95">
        <path d="M24 11c3 0 5 4 2 9-1 2-1 3 1 4 5 3 9 1 9-2 4 6-2 14-10 10-2-1-3-1-4 1-3 5-1 9 2 9-6 4-14-2-10-10 1-2 1-3-1-4-5-3-9-1-9 2-4-6 2-14 10-10 2 1 3 1 4-1 3-5 1-9 2-9z"/>
      </g>
      <circle cx="24" cy="24" r="4.5" fill="#dfe8f1" stroke="#8d9bab"/>
      <circle cx="24" cy="24" r="1.5" fill="#5c6773"/>
      ${[[9,9],[39,9],[9,39],[39,39]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8" fill="#c9d3df"/>`).join("")}
    `,
    Alimentation: `
      <defs><linearGradient id="psu" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a8794"/><stop offset="1" stop-color="#4e5966"/></linearGradient></defs>
      <rect x="4" y="8" width="40" height="32" rx="3" fill="url(#psu)" stroke="#2b3745" stroke-width="1"/>
      <rect x="7" y="11" width="22" height="22" rx="2" fill="#263744"/>
      <circle cx="18" cy="22" r="8" fill="#1b2530" stroke="#5c6773"/>
      <path d="M18 14v16M10 22h16" stroke="#4a5563" stroke-width="1.5"/>
      <g stroke="#7ee787" stroke-width="1.5"><path d="M14 18l8 8M22 18l-8 8"/></g>
      <rect x="31" y="12" width="10" height="8" rx="1" fill="#1b2430"/>
      <rect x="33" y="14" width="6" height="4" fill="#10151c"/>
      <path d="M34 25h6M34 28h6M34 31h6" stroke="#ffd166" stroke-width="2"/>
      <circle cx="41" cy="36" r="1.5" fill="#7ee787"/>
    `,
    "Carte graphique": `
      <defs><linearGradient id="gpu" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f3e50"/><stop offset="1" stop-color="#4b5f73"/></linearGradient></defs>
      <rect x="2" y="13" width="38" height="20" rx="2" fill="url(#gpu)" stroke="#1b2530" stroke-width="1"/>
      <rect x="40" y="11" width="6" height="24" rx="1" fill="#9db4cc"/>
      <rect x="42" y="14" width="2" height="4" fill="#5c6773"/><rect x="42" y="20" width="2" height="4" fill="#5c6773"/><rect x="42" y="26" width="2" height="4" fill="#5c6773"/>
      <circle cx="14" cy="23" r="7" fill="#1b2430" stroke="#5c6773"/>
      <path d="M14 16v14M7 23h14M9 18l10 10M19 18l-10 10" stroke="#7ee787" stroke-width="1.3"/>
      <circle cx="28" cy="23" r="5" fill="#1b2430" stroke="#5c6773"/>
      <path d="M28 18v10M23 23h10" stroke="#7ee787" stroke-width="1.2"/>
      <g fill="#d4af37">${[6,10,14,18,22,26,30,34].map(x=>`<rect x="${x}" y="33" width="2" height="4"/>`).join("")}</g>
    `,
    Câbles: `
      <path d="M6 36 C10 8 18 42 26 14 C30 0 38 8 42 10" stroke="#d94f3d" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <path d="M7 38 C14 18 22 44 30 22 C34 12 38 16 43 18" stroke="#111" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M5 30 C12 20 20 34 28 24 C33 18 37 20 41 26" stroke="#f0c04a" stroke-width="3" fill="none" stroke-linecap="round"/>
      <rect x="39" y="6" width="7" height="8" rx="1.5" fill="#dfe8f1" stroke="#8d9bab"/>
      <rect x="40.5" y="3.5" width="1.5" height="3" fill="#8d9bab"/><rect x="43.5" y="3.5" width="1.5" height="3" fill="#8d9bab"/>
    `,
    "Carte mère": `
      <rect x="3" y="5" width="42" height="38" rx="2" fill="#1f6b52" stroke="#0f3d33" stroke-width="1"/>
      <rect x="7" y="9" width="14" height="14" rx="1" fill="#263744" stroke="#8d9bab"/>
      <path d="M9 12h10M9 16h10M9 20h10" stroke="#5c6773" stroke-width="1"/>
      <rect x="25" y="9" width="15" height="5" rx="1" fill="#145246" stroke="#7ee787"/>
      <rect x="25" y="17" width="15" height="5" rx="1" fill="#145246" stroke="#7ee787"/>
      <rect x="25" y="25" width="15" height="5" rx="1" fill="#145246" stroke="#7ee787"/>
      <circle cx="12" cy="32" r="4" fill="#263744" stroke="#ffd166"/>
      <path d="M8 39h32M12 36v6M20 36v6M28 36v6M36 36v6" stroke="#d4af37" stroke-width="1.4"/>
    `,
    CPU: `
      <rect x="8" y="8" width="32" height="32" rx="3" fill="#b8c7d9" stroke="#7f93a6" stroke-width="1.5"/>
      <rect x="13" y="13" width="22" height="22" rx="2" fill="#dfe8f1" stroke="#8d9bab"/>
      <text x="17" y="28" font-size="7" fill="#34495e" font-family="sans-serif">CPU</text>
      <g fill="#d4af37">${Array.from({ length: 8 }, (_, i) => `<rect x="${12 + i * 3}" y="40" width="1.6" height="4"/><rect x="${12 + i * 3}" y="4" width="1.6" height="4"/>`).join("")}</g>
    `,
    Batterie: `
      <rect x="5" y="11" width="38" height="26" rx="3" fill="#2f3e50" stroke="#8d9bab" stroke-width="1.5"/>
      <rect x="8" y="14" width="24" height="20" rx="2" fill="#263744"/>
      <text x="12" y="27" font-size="6" fill="#ffd166" font-family="sans-serif">LI-ION</text>
      <rect x="35" y="18" width="5" height="12" rx="1" fill="#c9d3df"/>
      <path d="M14 18h12M14 22h12M14 26h8" stroke="#4aa3df" stroke-width="1.5"/>
    `,
    "Pâte thermique": `
      <defs><linearGradient id="tube-pate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8eef5"/><stop offset="1" stop-color="#9db4cc"/></linearGradient></defs>
      <rect x="15" y="6" width="18" height="7" rx="2" fill="#34495e" stroke="#8d9bab"/>
      <rect x="17" y="12" width="14" height="4" fill="#5c6773"/>
      <path d="M15 16h18l-2 24H17z" fill="url(#tube-pate)" stroke="#7f93a6" stroke-width="1"/>
      <rect x="18" y="22" width="12" height="13" rx="1" fill="#2f3e50"/>
      <text x="20" y="30" font-size="4.5" fill="#ffd166" font-family="sans-serif">THERMAL</text>
      <circle cx="24" cy="34" r="1.6" fill="#c9d3df"/>
      <path d="M20 40h8l-1 4h-6z" fill="#b8c7d9"/>
    `,
    Écran: `
      <rect x="4" y="6" width="40" height="30" rx="2" fill="#263744" stroke="#8d9bab" stroke-width="1.5"/>
      <rect x="7" y="9" width="34" height="24" rx="1" fill="#4f9ed6"/>
      <path d="M10 30l8-10 7 7 5-6 8 9z" fill="#2f6ea5" opacity="0.75"/>
      <rect x="21" y="36" width="6" height="5" fill="#8d9bab"/>
      <rect x="14" y="41" width="20" height="3" rx="1.5" fill="#c9d3df"/>
    `,
  };
  return modele2d(formes[type] || formes["Carte mère"], "piece-modele");
}

// Modèles spécifiques aux missions : chaque boîtier a sa silhouette, ses grilles
// et sa couleur d'accentuation, tout en restant dans un viewBox 48 x 48.
function svgModelePC(modele) {
  const info = MODELLES_PC[modele] || MODELLES_PC["tour-bureau"];
  const id = modele.replace(/[^a-z0-9-]/g, "");
  const couleur = info.couleur;
  const accent = info.accent;
  let formes;

  if (info.famille === "portable") {
    formes = `
      <defs><linearGradient id="pc-${id}-ecran" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74b9ff"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="5" y="4" width="38" height="26" rx="2" fill="${couleur}" stroke="#10151c"/>
      <rect x="8" y="7" width="32" height="19" rx="1" fill="url(#pc-${id}-ecran)"/>
      <rect x="8" y="22" width="32" height="4" fill="rgba(255,255,255,0.12)"/>
      <circle cx="24" cy="5.8" r="0.7" fill="#9db4cc"/>
      <path d="M2 31h44l-3 8H5z" fill="#b8c7d9" stroke="#7f93a6"/>
      <rect x="7" y="33" width="23" height="4" rx="0.6" fill="#cfd9e3"/>
      <rect x="33" y="33" width="8" height="3" rx="0.5" fill="#cfd9e3"/>
      <rect x="18" y="38" width="12" height="2" rx="1" fill="${accent}" opacity="0.85"/>
    `;
  } else if (info.famille === "aio") {
    formes = `
      <defs><linearGradient id="pc-${id}-ecran" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74b9ff"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="3" y="5" width="42" height="29" rx="3" fill="${couleur}" stroke="#10151c"/>
      <rect x="6" y="8" width="36" height="22" rx="1" fill="url(#pc-${id}-ecran)"/>
      <rect x="6" y="26" width="36" height="4" fill="rgba(255,255,255,0.12)"/>
      <circle cx="24" cy="6.5" r="0.8" fill="#9db4cc"/>
      <rect x="20" y="10" width="8" height="1.5" fill="${accent}"/>
      <rect x="22" y="34" width="4" height="7" fill="#8d9bab"/>
      <path d="M15 41h18l2 3H13z" fill="#aebdcb"/>
    `;
  } else if (info.famille === "mini") {
    formes = `
      <rect x="7" y="13" width="34" height="22" rx="4" fill="${couleur}" stroke="#10151c"/>
      <path d="M11 17h26M11 21h26M11 25h26" stroke="#1b2530" stroke-width="2"/>
      <rect x="11" y="30" width="12" height="2" rx="1" fill="#8d9bab"/>
      <circle cx="35" cy="30" r="2" fill="${accent}"/>
      <path d="M14 9v4M34 9v4" stroke="#8d9bab" stroke-width="1.5"/>
      <rect x="9" y="35" width="30" height="3" rx="1.5" fill="#263744"/>
    `;
  } else if (modele === "tour-gamer") {
    formes = `
      <rect x="11" y="3" width="26" height="43" rx="3" fill="${couleur}" stroke="#10151c"/>
      <path d="M11 8 L18 3 H37 V46 H11 Z" fill="#111922" opacity="0.55"/>
      <rect x="14" y="6" width="20" height="7" rx="1" fill="#111922" stroke="${accent}"/>
      <rect x="14" y="15" width="20" height="3" fill="${accent}" opacity="0.85"/>
      <rect x="14" y="20" width="20" height="20" rx="2" fill="#1b2530" stroke="#5c6773"/>
      <circle cx="24" cy="30" r="8" fill="#263744" stroke="${accent}" stroke-width="1.5"/>
      <path d="M24 22v16M16 30h16M18.5 24.5l11 11M29.5 24.5l-11 11" stroke="${accent}" stroke-width="1" opacity="0.85"/>
      <rect x="16" y="41" width="16" height="2" rx="1" fill="${accent}"/>
      <path d="M33 10h2M33 14h2" stroke="#7ee787" stroke-width="1.5"/>
    `;
  } else if (modele === "station-travail") {
    formes = `
      <rect x="9" y="5" width="30" height="40" rx="3" fill="${couleur}" stroke="#10151c"/>
      <rect x="14" y="2" width="20" height="3" rx="1.5" fill="#8d9bab"/>
      <rect x="12" y="8" width="24" height="4" rx="1" fill="#1b2430"/>
      <rect x="13" y="9.5" width="22" height="1.5" fill="${accent}"/>
      ${[14, 19, 24].map((y) => `<rect x="12" y="${y}" width="24" height="4" rx="0.8" fill="#263744" stroke="#5c6773"/>`).join("")}
      <text x="14" y="29" font-size="3.5" fill="#c9d3df" font-family="sans-serif">WORKSTATION</text>
      <rect x="12" y="30" width="24" height="12" rx="1" fill="#1b2430"/>
      <circle cx="24" cy="36" r="4" fill="#263744" stroke="${accent}"/>
      <path d="M24 32v8M20 36h8" stroke="${accent}" stroke-width="1"/>
    `;
  } else {
    formes = `
      <defs><linearGradient id="pc-${id}-case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${couleur}"/><stop offset="1" stop-color="#263744"/></linearGradient></defs>
      <rect x="12" y="3" width="24" height="43" rx="3" fill="url(#pc-${id}-case)" stroke="#10151c"/>
      <rect x="14.5" y="6" width="19" height="9" rx="1" fill="#1b2430"/>
      <rect x="16" y="7.5" width="16" height="6" rx="0.5" fill="#111922"/>
      <rect x="14.5" y="17" width="19" height="2" fill="#8d9bab"/><rect x="14.5" y="21" width="19" height="2" fill="#8d9bab"/>
      <rect x="14.5" y="25" width="19" height="12" rx="1" fill="#263744"/>
      <circle cx="24" cy="31" r="3.5" fill="#1b2430" stroke="#5c6773"/>
      <path d="M24 27.5v7M20.5 31h7" stroke="${accent}" stroke-width="1.2"/>
      <circle cx="31" cy="40" r="1.8" fill="${accent}"/>
      <rect x="16" y="41" width="10" height="2" fill="#1b2430"/>
    `;
  }

  return modele2d(formes, `ordinateur-modele modele-${modele}`);
}

function svgOrdinateur(type) {
  if (MODELLES_PC[type]) return svgModelePC(type);
  const formes = {
    portable: `
      <defs><linearGradient id="lcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74b9ff"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="6" y="5" width="36" height="25" rx="2" fill="#2f3e50" stroke="#1b2530"/>
      <rect x="8.5" y="7.5" width="31" height="19" rx="1" fill="url(#lcd)"/>
      <circle cx="24" cy="6.3" r="0.7" fill="#9db4cc"/>
      <path d="M2 31h44l-3 8H5z" fill="#aebdcb" stroke="#7f93a6"/>
      <rect x="7" y="33" width="24" height="4" rx="0.8" fill="#cfd9e3"/>
      <rect x="33" y="33.5" width="7" height="3" rx="0.5" fill="#cfd9e3"/>
    `,
    tour: `
      <defs><linearGradient id="case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f6072"/><stop offset="1" stop-color="#2b3745"/></linearGradient></defs>
      <rect x="13" y="4" width="22" height="40" rx="3" fill="url(#case)" stroke="#1b2530"/>
      <rect x="15.5" y="7" width="17" height="10" rx="1" fill="#1b2430"/>
      <rect x="17" y="8.5" width="14" height="7" rx="0.5" fill="#111922"/>
      <rect x="17" y="19" width="14" height="2" fill="#8d9bab"/><rect x="17" y="23" width="14" height="2" fill="#8d9bab"/>
      <rect x="17" y="27" width="14" height="9" rx="1" fill="#263744"/>
      <circle cx="24" cy="31.5" r="3.2" fill="#1b2430" stroke="#5c6773"/>
      <circle cx="24" cy="39.5" r="2.2" fill="#7ee787" stroke="#dfe8f1" stroke-width="0.8"/>
      <circle cx="31" cy="9" r="0.8" fill="#7ee787"/>
    `,
    tablette: `
      <defs><linearGradient id="tab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74b9ff"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="10" y="4" width="28" height="40" rx="4" fill="#2f3e50" stroke="#1b2530"/>
      <rect x="12.5" y="7.5" width="23" height="31" rx="2" fill="url(#tab)"/>
      <circle cx="24" cy="41" r="1.6" fill="#c9d3df"/>
      <rect x="21" y="5.5" width="6" height="1" rx="0.5" fill="#8d9bab"/>
    `,
    "PC tout-en-un": `
      <defs><linearGradient id="aio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74b9ff"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="4" y="6" width="40" height="26" rx="3" fill="#2f3e50" stroke="#1b2530"/>
      <rect x="7" y="9" width="34" height="20" rx="1.5" fill="url(#aio)"/>
      <rect x="22" y="32" width="4" height="7" fill="#8d9bab"/>
      <rect x="14" y="39" width="20" height="3" rx="1.5" fill="#aebdcb"/>
    `,
    netbook: `
      <defs><linearGradient id="nblcd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74b9ff"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="8" y="8" width="32" height="21" rx="2" fill="#2f3e50" stroke="#1b2530"/>
      <rect x="10.5" y="10.5" width="27" height="15" rx="1" fill="url(#nblcd)"/>
      <path d="M4 30h40l-3 7H7z" fill="#aebdcb" stroke="#7f93a6"/>
      <rect x="9" y="32" width="21" height="3.5" rx="0.6" fill="#cfd9e3"/>
    `,
  };
  return modele2d(formes[type] || formes.tour, "ordinateur-modele");
}

function svgVis(enlevee) {
  return enlevee
    ? modele2d(`<circle cx="24" cy="24" r="16" fill="#10151c" stroke="#5c6773" stroke-width="3"/><circle cx="24" cy="24" r="8" fill="#263744"/>`, "vis-modele")
    : modele2d(`<circle cx="24" cy="24" r="16" fill="#c9d3df" stroke="#e8eef5" stroke-width="3"/><path d="M13 24h22M24 13v22" stroke="#5c6773" stroke-width="3"/>`, "vis-modele");
}

function svgPoussiere() {
  return modele2d(`
    <path d="M6 36 C10 22 16 34 22 20 C27 9 34 16 42 8" stroke="#d94f3d" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <path d="M6 40 C13 26 21 40 28 26 C33 16 38 22 43 18" stroke="#111922" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M5 31 C12 21 20 35 28 24 C33 17 37 20 42 27" stroke="#f0c04a" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="38" y="4" width="8" height="9" rx="1.5" fill="#dfe8f1" stroke="#8d9bab"/>
    <rect x="39.5" y="2" width="1.6" height="3" fill="#8d9bab"/><rect x="43" y="2" width="1.6" height="3" fill="#8d9bab"/>
    <circle cx="14" cy="29" r="5" fill="#a89880" opacity="0.55"/>
    <circle cx="25" cy="22" r="7" fill="#c4b49b" opacity="0.5"/>
  `, "poussiere-modele");
}

function svgEmplacement() {
  return modele2d(`
    <rect x="7" y="16" width="34" height="16" rx="2" fill="#1b2530" stroke="#7ee787" stroke-width="2" stroke-dasharray="4 3"/>
    <rect x="12" y="20" width="24" height="8" rx="1" fill="#233b30"/>
  `, "piece-modele");
}

function svgPower() {
  return modele2d(`
    <circle cx="24" cy="26" r="13" fill="none" stroke="#10151c" stroke-width="4"/>
    <path d="M24 8v15" stroke="#10151c" stroke-width="4"/>
  `, "power-modele");
}

function message(texte, duree = 4000) {
  etat.message = { texte, jusqu: performance.now() + duree };
  majCarnet();
}

function objectifsAtteints() {
  const o = etat.objectifs;
  const c = etat.comptages;
  return c.clients >= o.clients && c.pieces >= o.pieces && c.reparations >= o.reparations;
}

// Petits « effets » synthétisés : aucune dépendance, aucun fichier audio.
// Chaque son est une courte partition d'oscillateurs, parfois doublée d'un
// souffle de bruit blanc pour le métal, l'air comprimé ou le plastique.
const SONS_ATELIER = {
  accueil: { notes: [[523, 0, 0.1], [659, 0.09, 0.11]] },
  piece: { notes: [[440, 0, 0.08], [880, 0.06, 0.07]] },
  erreur: { notes: [[160, 0, 0.18], [120, 0.09, 0.16]], type: "square" },
  reparation: { notes: [[392, 0, 0.09], [523, 0.08, 0.09], [659, 0.16, 0.09], [784, 0.24, 0.14]] },
  fin: { notes: [[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1046, 0.3, 0.25]] },
  cafe: { notes: [[330, 0, 0.08], [494, 0.08, 0.12]] },
  dialogue: { notes: [[660, 0, 0.04]] },
  pas: { notes: [[110, 0, 0.03]], volume: 0.015 },
  vis: { notes: [[180, 0, 0.04], [260, 0.05, 0.03], [150, 0.1, 0.05]], type: "square", volume: 0.035, bruit: 0.05 },
  capot: { notes: [[90, 0, 0.12], [70, 0.1, 0.14]], type: "triangle", volume: 0.07, bruit: 0.12 },
  air: { notes: [[1200, 0, 0.16]], type: "sine", volume: 0.02, bruit: 0.22, filtre: "highpass" },
  clip: { notes: [[900, 0, 0.03], [1300, 0.04, 0.04]], type: "square", volume: 0.045 },
  pate: { notes: [[240, 0, 0.09], [200, 0.08, 0.1]], type: "sine", volume: 0.04 },
  mesure: { notes: [[880, 0, 0.06], [880, 0.12, 0.06], [880, 0.24, 0.08]], type: "square", volume: 0.03 },
  power: { notes: [[180, 0, 0.05], [360, 0.06, 0.06], [520, 0.13, 0.1]], type: "triangle", volume: 0.06 },
  loupe: { notes: [[700, 0, 0.05], [1050, 0.06, 0.07]], volume: 0.035 },
  outil: { notes: [[520, 0, 0.035]], type: "triangle", volume: 0.03 },
};

function jouerSon(nom) {
  if (!etat || !etat.audioActif) return;
  try {
    const Constructeur = window.AudioContext || window.webkitAudioContext;
    if (!Constructeur) return;
    if (!contexteAudio) contexteAudio = new Constructeur();
    if (contexteAudio.state === "suspended") contexteAudio.resume();

    const son = SONS_ATELIER[nom] || { notes: [] };
    const volume = son.volume ?? 0.07;
    for (const [frequence, delai, duree] of son.notes) {
      const oscillateur = contexteAudio.createOscillator();
      const gainNode = contexteAudio.createGain();
      const debut = contexteAudio.currentTime + delai;
      oscillateur.type = son.type || "sine";
      oscillateur.frequency.setValueAtTime(frequence, debut);
      gainNode.gain.setValueAtTime(0.0001, debut);
      gainNode.gain.exponentialRampToValueAtTime(volume, debut + 0.008);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, debut + duree);
      oscillateur.connect(gainNode);
      gainNode.connect(contexteAudio.destination);
      oscillateur.start(debut);
      oscillateur.stop(debut + duree + 0.02);
    }
    if (son.bruit) {
      const longueur = Math.floor(contexteAudio.sampleRate * son.bruit);
      const tampon = contexteAudio.createBuffer(1, longueur, contexteAudio.sampleRate);
      const donnees = tampon.getChannelData(0);
      for (let i = 0; i < longueur; i++) donnees[i] = (Math.random() * 2 - 1) * (1 - i / longueur);
      const source = contexteAudio.createBufferSource();
      source.buffer = tampon;
      const gainBruit = contexteAudio.createGain();
      gainBruit.gain.value = volume * 0.8;
      if (son.filtre === "highpass") {
        const filtre = contexteAudio.createBiquadFilter();
        filtre.type = "highpass";
        filtre.frequency.value = 2400;
        source.connect(filtre);
        filtre.connect(gainBruit);
      } else {
        source.connect(gainBruit);
      }
      gainBruit.connect(contexteAudio.destination);
      source.start();
    }
  } catch (_) {
    // Audio non disponible : le jeu reste jouable.
  }
}

function basculerAudio() {
  etat.audioActif = !etat.audioActif;
  ecrireStockage("garage_audio", etat.audioActif ? "1" : "0");
  majHud();
  if (etat.audioActif) jouerSon("piece");
}

/* ---------- Particules ---------- */

function ajouterParticules(x, y, couleur, texte = "", nombre = 12) {
  for (let i = 0; i < nombre; i++) {
    const angle = Math.random() * Math.PI * 2;
    const vitesse = 30 + Math.random() * 70;
    const vie = 0.8 + Math.random() * 0.5;
    etat.particules.push({
      x, y,
      vx: Math.cos(angle) * vitesse,
      vy: Math.sin(angle) * vitesse - 30,
      vie,
      maxVie: vie,
      couleur,
      texte: i === 0 ? texte : "",
      rayon: 2 + Math.random() * 2,
    });
  }
}

function majParticules(dt) {
  etat.particules = etat.particules.filter((particule) => {
    particule.vie -= dt;
    particule.x += particule.vx * dt;
    particule.y += particule.vy * dt;
    particule.vy += 120 * dt;
    return particule.vie > 0;
  });
}

/* ---------- Dialogues ---------- */

function ouvrirDialogue(nom, lignes, options = null, apres = null) {
  etat.dialogue = { nom, lignes, index: 0, options, apres };
  etat.mode = "dialogue";
  rendreDialogue();
}

function rendreDialogue() {
  const d = etat.dialogue;
  let boutons = "";
  if (d.index < d.lignes.length - 1) {
    boutons = `<button data-action="dialogue-suivant">Continuer ↵</button>`;
  } else if (d.options && d.options.length) {
    boutons = d.options.map((option, i) =>
      `<button data-action="dialogue-option" data-option="${i}">${i + 1}. ${option.label}</button>`
    ).join("");
  } else {
    boutons = `<button data-action="dialogue-fin">Terminer ↵</button>`;
  }
  afficherOverlay(`
    <h2>💬 ${d.nom}</h2>
    <p class="dialogue">${d.lignes[d.index]}</p>
    <div class="dialogue-boutons">${boutons}</div>
  `);
}

function avancerDialogue() {
  const d = etat.dialogue;
  if (!d) return;
  if (d.index < d.lignes.length - 1) {
    d.index++;
    jouerSon("dialogue");
    rendreDialogue();
  } else {
    fermerDialogue(d.apres);
  }
}

function choisirOption(index) {
  const d = etat.dialogue;
  if (!d || !d.options || !d.options[index]) return;
  const option = d.options[index];
  jouerSon("dialogue");
  if (option.lignes) {
    d.lignes = option.lignes;
    d.index = 0;
    d.options = null;
    if (option.apres) d.apres = option.apres;
    rendreDialogue();
  } else {
    fermerDialogue(option.apres || d.apres);
  }
}

function fermerDialogue(apres) {
  etat.dialogue = null;
  etat.mode = "jeu";
  cacherOverlay();
  if (apres) apres();
}

/* ---------- Cycle de jeu ---------- */

function nouveauClient() {
  const id = ++identifiantSuivant;
  const mission = MISSIONS[(id - 1) % MISSIONS.length];
  const piece = mission.piece || TYPES_PIECES[(id - 1) % TYPES_PIECES.length];
  return {
    id,
    nom: NOMS_CLIENTS[(id - 1) % NOMS_CLIENTS.length],
    ordinateur: mission.ordinateur || ORDINATEURS[(id - 1) % ORDINATEURS.length],
    modele: mission.modele || MODELLES_PAR_TYPE[mission.ordinateur] || "tour-bureau",
    mission,
    piece,
    indice: diagnosticMission(mission).indiceSupplementaire || mission.symptome,
    patience: PATIENCE_CLIENT_MS,
  };
}

function nouveauDonateur(pieceForcee = null) {
  const id = ++identifiantDonSuivant;
  const type = pieceForcee || TYPES_PIECES[(id - 1) % TYPES_PIECES.length];
  const maison = MAISONS.find((m) => m.type === type) || MAISONS[0];
  return {
    id,
    nom: maison.nom,
    piece: type,
    couleur: maison.couleur,
    patience: PATIENCE_DON_MS,
  };
}

function nouvellePartie(demarrerDirect = false) {
  identifiantSuivant = 0;
  identifiantDonSuivant = 0;
  etat = {
    jour: 1,
    mode: "intro",
    tempsRestant: DUREE_JOUR_MS,
    joueur: { x: 120, y: 430 },
    camera: { x: 0, y: 0 },
    objectifs: { ...OBJECTIFS_JOURS[0] },
    fileClients: [],
    clientEnAttente: null,
    fileDons: [],
    donateurEnAttente: null,
    prochainDon: 0,
    commandes: [],
    commandeActiveId: null,
    aRanger: {},
    stock: {},
    comptages: { clients: 0, pieces: 0, reparations: 0 },
    reparation: null,
    dialogue: null,
    message: null,
    dernierTemps: 0,
    score: 0,
    scoreJour: 0,
    totalServis: 0,
    totalInterventions: 0,
    reputation: 70,
    record: Number(lireStockage("garage_record", "0")) || 0,
    audioActif: lireStockage("garage_audio", "1") !== "0",
    tempsAnimation: 0,
    enMouvement: false,
    face: "bas",
    prochainPas: 0,
    particules: [],
    cafeUtilise: false,
    interventions: [],
  };
  preparerJour(1);

  if (demarrerDirect) {
    etat.mode = "jeu";
    cacherOverlay();
  } else {
    afficherIntro();
  }
  majCarnet();
}

function preparerJour(jour) {
  etat.jour = jour;
  etat.objectifs = { ...OBJECTIFS_JOURS[jour - 1] };
  etat.tempsRestant = DUREE_JOUR_MS;
  etat.joueur.x = 120;
  etat.joueur.y = 430;
  etat.commandes = [];
  etat.commandeActiveId = null;
  etat.reparation = null;
  etat.dialogue = null;
  etat.scoreJour = 0;
  etat.cafeUtilise = false;
  etat.particules = [];
  etat.enMouvement = false;
  etat.aRanger = Object.fromEntries(TYPES_PIECES.map((t) => [t, 0]));
  etat.stock = Object.fromEntries(TYPES_PIECES.map((t) => [t, 0]));
  etat.comptages = { clients: 0, pieces: 0, reparations: 0 };
  etat.fileClients = [];
  etat.fileDons = [];

  const clientsDuJour = [];
  for (let i = 0; i < etat.objectifs.clients; i++) {
    clientsDuJour.push(nouveauClient());
  }
  etat.clientEnAttente = clientsDuJour.shift() || null;
  etat.fileClients = clientsDuJour;

  // Les habitants se déplacent jusqu'au garage avec la pièce dont les clients ont besoin.
  etat.fileDons = clientsDuJour.concat(etat.clientEnAttente).filter(Boolean)
    .map((client) => nouveauDonateur(client.piece));
  etat.donateurEnAttente = etat.fileDons.shift() || null;
  etat.prochainDon = performance.now() + 1800;

  // Missions bonus à domicile à partir du jour 3.
  etat.interventions = [];
  if (jour >= 3) {
    const maisons = melanger(MAISONS);
    const nombre = jour >= 6 ? 2 : 1;
    for (let i = 0; i < nombre; i++) {
      etat.interventions.push({ maison: maisons[i], faite: false });
    }
  }
  message(`Jour ${jour} : ${etat.objectifs.clients} client(s), ${etat.objectifs.pieces} don(s) à recevoir puis ranger, ${etat.interventions.length} intervention(s) bonus.`, 5000);
}

function demarrerJour(jour) {
  preparerJour(jour);
  etat.mode = "jeu";
  cacherOverlay();
  majCarnet();
}

function enregistrerRecord() {
  if (etat.score > etat.record) {
    etat.record = etat.score;
    ecrireStockage("garage_record", etat.record);
  }
}

function finDeJour() {
  const bonus = Math.max(0, Math.round(etat.tempsRestant / 1000) * 2);
  etat.score += bonus;
  etat.scoreJour += bonus;
  enregistrerRecord();
  jouerSon("fin");
  etat.mode = etat.jour === JOURS ? "victoire" : "finJour";

  const interventionsFaites = etat.interventions.filter((i) => i.faite).length;
  if (etat.mode === "victoire") {
    afficherOverlay(`
      <h2>🏆 Stage terminé !</h2>
      <p>Tu as survécu aux ${JOURS} jours au Garage Numérique : accueil des clients,
      dons apportés par les habitants, pièces rangées dans le stock, réparations réalistes
      et interventions à domicile.</p>
      <p><strong>Score final :</strong> ${etat.score} · <strong>Clients servis :</strong> ${etat.totalServis}
      · <strong>Interventions :</strong> ${etat.totalInterventions} · <strong>Réputation :</strong> ${etat.reputation}%</p>
      <p>Meilleur score enregistré : ${etat.record}</p>
      <button data-action="rejouer-partie">Rejouer une nouvelle semaine</button>
    `);
  } else {
    afficherOverlay(`
      <h2>✅ Journée ${etat.jour} terminée</h2>
      <p>Objectifs : ${etat.objectifs.clients} client(s), ${etat.objectifs.pieces} pièce(s),
      ${etat.objectifs.reparations} réparation(s). Interventions bonus : ${interventionsFaites}/${etat.interventions.length}.</p>
      <p>Score du jour : <strong>${etat.scoreJour}</strong> (dont ${bonus} points de bonus temps)</p>
      <p>Réputation : ${etat.reputation}% · Record : ${etat.record}</p>
      <button data-action="jour-suivant">Passer au jour ${etat.jour + 1}</button>
    `);
  }
}

function echecJour() {
  etat.mode = "echec";
  afficherOverlay(`
    <h2>⏰ 18:00 — La journée est finie</h2>
    <ul>
      <li>Clients : ${etat.comptages.clients}/${etat.objectifs.clients}</li>
      <li>Pièces : ${etat.comptages.pieces}/${etat.objectifs.pieces}</li>
      <li>Réparations : ${etat.comptages.reparations}/${etat.objectifs.reparations}</li>
    </ul>
    <p>Score du jour : ${etat.scoreJour} · Réputation : ${etat.reputation}%</p>
    <button data-action="rejouer-jour">Rejouer le jour ${etat.jour}</button>
  `);
}

function afficherIntro() {
  afficherOverlay(`
    <h2>Le Stagiaire du Garage Numérique</h2>
    <p>Tu es le stagiaire du Garage Numérique pendant <strong>7 jours</strong>. Le garage possède
    un accueil, un point de dons, un atelier et une réserve ; le quartier s'étend à l'extérieur.</p>
    <ol>
      <li><strong>Accueille les clients</strong> au comptoir et dialogue avec eux pour connaître leur mission.</li>
      <li><strong>Reçois les dons</strong> : les habitants viennent jusqu'au garage avec la pièce nécessaire.</li>
      <li><strong>Range les pièces reçues</strong> dans le stock de l'entreprise via la réserve.</li>
      <li><strong>Répare à l'atelier</strong> : dévisse, ouvre, nettoie, remplace la pièce, revisse et teste.</li>
      <li><strong>Aide les habitants à domicile</strong> (missions bonus à partir du jour 3).</li>
    </ol>
    <p>Chaque journée dure 3 minutes. Une erreur de réparation coûte 8 secondes,
    15 points et 10 points de réputation. Un café rend 15 secondes une fois par jour.</p>
    <p><strong>Commandes :</strong> flèches ou <kbd>ZQSD</kbd>, <kbd>E</kbd> pour interagir,
    <kbd>Entrée</kbd> pour continuer un dialogue, <kbd>1</kbd>–<kbd>7</kbd> pour choisir une réponse,
    <kbd>P</kbd> pour pause.</p>
    <button data-action="demarrer">Commencer le jour 1</button>
  `);
}

function basculerPause() {
  if (etat.mode === "jeu") {
    etat.mode = "pause";
    afficherOverlay(`
      <h2>⏸️ Pause</h2>
      <p>Le temps est arrêté. Jour ${etat.jour}/7 · Score ${etat.score}.</p>
      <button data-action="reprendre">Reprendre</button>
      <button data-action="recommencer">Recommencer la semaine</button>
    `);
  } else if (etat.mode === "pause") {
    etat.mode = "jeu";
    cacherOverlay();
  }
}

/* ---------- Interface ---------- */

function afficherOverlay(html, classe = "") {
  overlay.innerHTML = `<div class="carte ${classe}">${html}</div>`;
  overlay.classList.remove("cache");
}

function cacherOverlay() {
  overlay.classList.add("cache");
  overlay.innerHTML = "";
}

function majHud() {
  const restant = Math.max(0, etat.tempsRestant);
  const minutes = 9 * 60 + Math.round((1 - restant / DUREE_JOUR_MS) * 9 * 60);
  document.getElementById("jour").textContent = etat.jour;
  document.getElementById("horloge").textContent =
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  document.getElementById("cClients").textContent = `${etat.comptages.clients}/${etat.objectifs.clients}`;
  document.getElementById("cPieces").textContent = `${etat.comptages.pieces}/${etat.objectifs.pieces}`;
  document.getElementById("cReparations").textContent = `${etat.comptages.reparations}/${etat.objectifs.reparations}`;
  document.getElementById("score").textContent = etat.score;
  document.getElementById("reputation").textContent = `${etat.reputation}%`;
  document.getElementById("record").textContent = etat.record;
  document.getElementById("audio").textContent = etat.audioActif ? "🔊" : "🔇";
}

function conseil() {
  if (etat.clientEnAttente) return "Conseil : accueillez le client au comptoir (touche E).";
  if (etat.donateurEnAttente) {
    return `Conseil : ${etat.donateurEnAttente.nom} attend avec une pièce ${etat.donateurEnAttente.piece} au point de dons (E).`;
  }
  const aRanger = TYPES_PIECES.filter((t) => etat.aRanger[t] > 0);
  if (aRanger.length) {
    return `Conseil : rangez ${aRanger.join(", ")} dans le stock de l'entreprise (réserve, touche E).`;
  }
  if (!etat.commandes.length) return "Conseil : accueillez un client au comptoir (touche E).";
  const commande = etat.commandes.find((c) => c.id === etat.commandeActiveId) || etat.commandes[0];
  if (etat.stock[commande.piece] <= 0) {
    return `Conseil : il manque ${commande.piece} en stock. Attendez un don ou achetez-la en réserve.`;
  }
  return `Conseil : ${commande.piece} en stock, allez à l'atelier pour ${commande.mission.label.toLowerCase()}.`;
}

function majCarnet() {
  const o = etat.objectifs;
  const c = etat.comptages;
  document.getElementById("objectifs").innerHTML = [
    ["Clients accueillis", c.clients, o.clients],
    ["Pièces reçues et rangées", c.pieces, o.pieces],
    ["PC réparés", c.reparations, o.reparations],
  ].map(([label, fait, total]) => `
    <div class="objectif ${fait >= total ? "termine" : ""}">
      <span>${label}</span><span>${fait}/${total}</span>
    </div>
  `).join("");

  document.getElementById("commandes-list").innerHTML = etat.commandes.length
    ? etat.commandes.map((cmd) => `
        <li data-cmd="${cmd.id}" class="${cmd.id === etat.commandeActiveId ? "active" : ""}">
          <strong>${cmd.nom}</strong><br>
          ${cmd.mission.label} · ${cmd.mission.symptome || "panne à diagnostiquer"}
        </li>
      `).join("")
    : `<li class="vide">Aucune commande. Accueillez un client au comptoir.</li>`;

  document.getElementById("bonus").innerHTML = etat.interventions.length
    ? etat.interventions.map((i) => `
        <div class="objectif ${i.faite ? "termine" : ""}">
          <span>${i.faite ? "✔" : "◇"} ${i.maison.nom}</span>
          <span>${i.faite ? "fait" : "à domicile"}</span>
        </div>
      `).join("")
    : `<div class="objectif">Aucune intervention bonus aujourd'hui.</div>`;

  document.getElementById("inventaire").innerHTML = `
    <p class="sous-titre">Stock de l'entreprise</p>
    ${TYPES_PIECES.map((t) => `<span class="piece">${t} × ${etat.stock[t]}</span>`).join("")}
    <p class="sous-titre">À ranger</p>
    ${TYPES_PIECES.filter((t) => etat.aRanger[t] > 0).map(
      (t) => `<span class="piece a-ranger">${t} × ${etat.aRanger[t]}</span>`
    ).join("") || `<span class="piece">Rien à ranger</span>`}
  `;

  document.getElementById("statut").textContent =
    etat.message && performance.now() < etat.message.jusqu
      ? etat.message.texte
      : "Accueillez les dons au point de dons, rangez-les, puis réparez à l'atelier.";
  document.getElementById("conseil").textContent = conseil();
}

/* ---------- Zones et interactions ---------- */

function zonesActives() {
  const zones = [];
  if (etat.clientEnAttente) {
    zones.push({ type: "accueil", x: 120, y: 330, w: 180, h: 60, label: "Parler au client" });
  }
  if (etat.donateurEnAttente) {
    zones.push({
      type: "dons",
      x: 560,
      y: 180,
      w: 180,
      h: 70,
      label: `Recevoir le don de ${etat.donateurEnAttente.nom}`,
    });
  }
  zones.push({ type: "atelier", x: 380, y: 330, w: 220, h: 70, label: "Réparer à l'atelier" });
  zones.push({ type: "reserve", x: 380, y: 680, w: 220, h: 60, label: "Ranger / acheter en réserve" });
  zones.push({
    type: "cafe",
    x: 50,
    y: 770,
    w: 80,
    h: 60,
    label: etat.cafeUtilise ? "Café déjà pris" : "Boire un café (+15 s)",
  });
  for (const maison of MAISONS) {
    zones.push({
      type: "habitant",
      maison,
      x: maison.x - 55,
      y: maison.y + 50,
      w: 110,
      h: 60,
      label: `Parler à ${maison.nom}`,
    });
  }
  return zones;
}

function zoneProche() {
  const { x, y } = etat.joueur;
  return zonesActives().find(
    (z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h
  ) || null;
}

function interagir() {
  if (etat.mode !== "jeu") return;
  const zone = zoneProche();
  if (!zone) {
    message("Rapprochez-vous d'une personne ou d'un poste (comptoir, dons, atelier, réserve, café).");
    return;
  }
  if (zone.type === "accueil") parlerClient();
  else if (zone.type === "dons") parlerDonateur();
  else if (zone.type === "atelier") ouvrirReparation();
  else if (zone.type === "reserve") parlerReserve();
  else if (zone.type === "cafe") parlerCafe();
  else parlerHabitant(zone.maison);
}

function parlerClient() {
  const client = etat.clientEnAttente;
  if (!client) return;
  ouvrirDialogue(
    client.nom,
    [
      `Bonjour ! J'apporte mon ${client.ordinateur}, il ne fonctionne plus correctement.`,
      `${client.indice}`,
      "Pouvez-vous vous en occuper aujourd'hui ?",
    ],
    [
      { label: "J'accepte la mission", lignes: ["Super ! Je vous attends à l'atelier, bon courage."] },
      {
        label: "Je vais regarder de plus près",
        lignes: [
          `Regardez surtout le voyant d'alimentation. ${client.indice}`,
          "D'accord, ça me rassure. Je vous laisse le PC.",
        ],
      },
    ],
    () => finaliserAccueil(client)
  );
}

function finaliserAccueil(client) {
  if (!etat.clientEnAttente || etat.clientEnAttente.id !== client.id) return;
  const bonusPatience = Math.round((client.patience / PATIENCE_CLIENT_MS) * 5);
  etat.commandes.push(client);
  if (etat.commandeActiveId === null) etat.commandeActiveId = client.id;
  etat.comptages.clients++;
  etat.score += 10 + bonusPatience;
  etat.scoreJour += 10 + bonusPatience;
  etat.reputation = Math.min(100, etat.reputation + 2);
  etat.clientEnAttente = etat.fileClients.shift() || null;
  message(`${client.nom} : mission ${client.mission.label} acceptée. +${10 + bonusPatience} points`);
  jouerSon("accueil");
  ajouterParticules(210, 300, "#ffd166", `+${10 + bonusPatience}`, 10);
  verifierObjectifs();
}

function clientPart() {
  const client = etat.clientEnAttente;
  if (!client) return;
  etat.reputation = Math.max(0, etat.reputation - 5);
  const remplacement = nouveauClient();
  etat.fileClients.push(remplacement);
  etat.fileDons.push(nouveauDonateur(remplacement.piece));
  etat.clientEnAttente = etat.fileClients.shift() || null;
  jouerSon("erreur");
  ajouterParticules(210, 300, "#ff8a8a", "-5 réput.", 8);
  ouvrirDialogue(
    client.nom,
    ["Je ne peux pas attendre plus longtemps, je reviendrai demain.",
      "Désolé, j'avais un rendez-vous urgent."],
    null,
    () => message(`${client.nom} est parti. Réputation -5.`)
  );
}

function parlerHabitant(maison) {
  const intervention = etat.interventions.find((i) => i.maison === maison && !i.faite);
  const options = [];
  if (intervention) {
    options.push({
      label: "Dépanner son PC ici (bonus)",
      lignes: [
        "Justement... mon PC fait des siennes depuis ce matin.",
        "Si vous pouvez le regarder maintenant, je vous serais très reconnaissant.",
      ],
      apres: () => ouvrirIntervention(maison),
    });
  }
  options.push({
    label: "Prendre des nouvelles",
    lignes: ["Tout va bien, merci ! Passez nous voir au garage."],
  });
  options.push({ label: "Je reviendrai plus tard", lignes: ["À bientôt, stagiaire !"] });

  ouvrirDialogue(
    maison.nom,
    [
      `Bonjour ! Habituellement, c'est moi qui fournis la pièce ${maison.type} au garage.`,
      intervention
        ? "J'ai un petit problème d'ordinateur, si vous avez deux minutes..."
        : "Aujourd'hui, c'est moi qui vais apporter mon don directement au garage !",
    ],
    options
  );
}

function parlerDonateur() {
  const donateur = etat.donateurEnAttente;
  if (!donateur) return;
  ouvrirDialogue(
    donateur.nom,
    [
      `Bonjour stagiaire ! J'ai marché jusqu'au garage pour vous faire un don : une pièce ${donateur.piece}.`,
      "Je ne peux pas attendre très longtemps. Prenez-la, vous la rangerez dans le stock ensuite.",
    ],
    [
      {
        label: "Recevoir la pièce et la porter au stock",
        lignes: ["Tant mieux si elle sert ! Je retourne chez moi maintenant."],
        apres: () => finaliserDon(donateur),
      },
      {
        label: "Je reviens tout de suite",
        lignes: ["D'accord, mais je n'attendrai pas indéfiniment."],
      },
    ]
  );
}

function finaliserDon(donateur) {
  if (!etat.donateurEnAttente || etat.donateurEnAttente.id !== donateur.id) return;
  etat.aRanger[donateur.piece]++;
  etat.donateurEnAttente = null;
  etat.prochainDon = performance.now() + 1800;
  etat.score += 3;
  etat.scoreJour += 3;
  etat.reputation = Math.min(100, etat.reputation + 1);
  message(`${donateur.nom} vous a confié ${donateur.piece}. À ranger dans le stock (+3 points).`);
  jouerSon("piece");
  ajouterParticules(650, 205, "#7ee787", "+3", 10);
  majCarnet();
}

function donateurPart() {
  const donateur = etat.donateurEnAttente;
  if (!donateur) return;
  etat.donateurEnAttente = null;
  etat.prochainDon = performance.now() + 1500;
  etat.fileDons.push(nouveauDonateur(donateur.piece));
  etat.reputation = Math.max(0, etat.reputation - 2);
  message(`${donateur.nom} n'a pas attendu et reviendra plus tard avec son don ${donateur.piece}. Réputation -2.`);
  jouerSon("erreur");
  ajouterParticules(650, 205, "#ff8a8a", "-2 réput.", 8);
  majCarnet();
}

function parlerReserve() {
  const enAttente = TYPES_PIECES.filter((type) => etat.aRanger[type] > 0);
  ouvrirDialogue(
    "Réserve du garage",
    [
      "Rangez les dons reçus sur nos étagères avant de les utiliser pour les réparations.",
      enAttente.length
        ? `À ranger : ${enAttente.map((t) => `${t} ×${etat.aRanger[t]}`).join(", ")}.`
        : "Rien à ranger pour le moment. Les pièces achetées coûtent 10 points et ne comptent pas dans les dons.",
    ],
    [
      ...enAttente.map((type) => ({
        label: `Ranger ${type} ×${etat.aRanger[type]} (+5 points/pièce)`,
        apres: () => rangerPieces(type),
      })),
      ...TYPES_PIECES.map((type) => ({
        label: `Acheter ${type} (−10 points, sans comptage)`,
        lignes: ["Voilà, faites-en bon usage."],
        apres: () => prendreReserve(type),
      })),
      { label: "Fermer la réserve", lignes: ["D'accord, bonne journée !"] },
    ]
  );
}

function rangerPieces(type) {
  const quantite = etat.aRanger[type] || 0;
  if (quantite <= 0) {
    message(`Il n'y a pas de ${type} à ranger.`);
    return;
  }
  etat.aRanger[type] = 0;
  etat.stock[type] += quantite;
  etat.comptages.pieces += quantite;
  const points = 5 * quantite;
  etat.score += points;
  etat.scoreJour += points;
  message(`${quantite} × ${type} rangé(s) dans le stock de l'entreprise. +${points} points`);
  jouerSon("piece");
  ajouterParticules(490, 700, "#7ee787", `+${points}`, 12);
  majCarnet();
  verifierObjectifs();
}

function prendreReserve(type) {
  if (etat.score < 10) {
    message("Pas assez de points pour acheter une pièce en réserve.");
    return;
  }
  etat.score -= 10;
  etat.stock[type]++;
  message(`${type} achetée et placée dans le stock (−10 points).`);
  jouerSon("piece");
  ajouterParticules(490, 700, "#9db4cc", type, 8);
  majCarnet();
}

function parlerCafe() {
  if (etat.cafeUtilise) {
    ouvrirDialogue("Machine à café", ["Le café est déjà consommé aujourd'hui.", "On reprend son souffle !"]);
    return;
  }
  ouvrirDialogue(
    "Machine à café",
    ["Un café bien serré, ça repart !", "Vous gagnez 15 secondes avant la fermeture."],
    null,
    () => {
      etat.cafeUtilise = true;
      etat.tempsRestant += BONUS_CAFE_MS;
      message("Café avalé : +15 secondes.");
      jouerSon("cafe");
      ajouterParticules(80, 800, "#c9a227", "+15 s", 12);
    }
  );
}

/* ---------- Réparations et missions ---------- */

function libelleOutil(cle, commande, cause) {
  if (cle === "piece") return cause === "Pâte thermique" ? "Pièce neuve" : `${cause || commande?.piece || "Pièce"} neuve`;
  return OUTILS_INFO[cle]?.label || cle;
}

function iconeOutil(cle, commande, cause) {
  if (cle === "piece") return svgPiece(cause || commande?.piece || "RAM");
  return svgOutil(cle);
}

// La boîte à outils est complète sur toutes les missions : c'est au joueur de
// choisir le bon outil et la bonne zone, sans suite d'étapes imposée.
function outilsPourMission(commande) {
  return Object.entries(OUTILS_PAR_CATEGORIE).flatMap(([categorie, cles]) =>
    cles.map((cle) => ({
      cle,
      categorie,
      label: libelleOutil(cle, commande, diagnosticMission(commande?.mission).cause),
      icone: iconeOutil(cle, commande, diagnosticMission(commande?.mission).cause),
    }))
  );
}

function ouvrirReparation() {
  const commande = etat.commandes.find((c) => c.id === etat.commandeActiveId)
    || etat.commandes[0];
  if (!commande) {
    message("Aucune commande à réparer : accueillez d'abord un client au comptoir.");
    return;
  }
  if ((etat.stock[commande.piece] || 0) <= 0) {
    message(`Il manque ${commande.piece} en stock. Recevez un don, rangez-le ou achetez-la en réserve.`);
    return;
  }
  preparerMiniJeu({ commande, mission: commande.mission, intervention: null });
}

function ouvrirIntervention(maison) {
  const intervention = etat.interventions.find((i) => i.maison === maison && !i.faite);
  if (!intervention) return;
  const mission = { id: "intervention", label: "Intervention à domicile", symptome: "Le PC coupe sans raison." };
  preparerMiniJeu({
    commande: { nom: maison.nom, piece: "Câbles", mission, ordinateur: "portable professionnel", modele: "portable-pro" },
    mission,
    intervention,
  });
}

function preparerMiniJeu(donnees) {
  const modele = identifiantModele(donnees.commande);
  const diagnostic = diagnosticMission(donnees.mission);
  etat.reparation = {
    ...donnees,
    modele,
    diagnostic,
    cause: diagnostic.cause,
    cible: diagnostic.cause === "Pâte thermique" ? "CPU" : diagnostic.cause,
    objectifs: objectifsReparation(donnees.mission),
    composants: composantsPourModele(modele, diagnostic.cause),
    outil: null,
    allume: true,
    branche: true,
    arretFait: false,
    debranchementFait: false,
    rebranchementFait: false,
    tapisFait: false,
    esdFait: false,
    diagnosticFait: false,
    hypotheseFaite: false,
    hypotheseChoisie: null,
    sauvegardeFaite: false,
    mesureFaite: false,
    visRetirees: [],
    visRemises: [],
    visBoite: 0,
    visEnMain: false,
    ouvertureFaite: false,
    fermetureFaite: false,
    capotOuvert: false,
    poussiere: 3,
    pateAppliquee: false,
    ancienneRetiree: false,
    pieceInstallee: false,
    verifFaite: false,
    journal: [],
    erreur: "",
    info: "Le client décrit un symptôme, pas la pièce. Formulez votre hypothèse, prenez un outil, puis cliquez sur la pièce ou la zone du PC à traiter.",
  };
  etat.mode = "reparation";
  rendreReparation();
}

// Positions des pièces dans le boîtier ouvert, en pourcentages du châssis.
// Chaque famille de PC a son propre plan : la carte mère sert de fond et les
// autres composants sont clipsés à leur emplacement réel.
const EMPLACEMENTS_COMPOSANTS = {
  tour: {
    "Carte mère": { x: 5, y: 12, w: 56, h: 56, fond: true },
    CPU: { x: 30, y: 18, w: 13, h: 13 },
    RAM: { x: 12, y: 22, w: 14, h: 13 },
    SSD: { x: 12, y: 54, w: 14, h: 10 },
    "Carte graphique": { x: 30, y: 44, w: 27, h: 12 },
    Ventilateur: { x: 72, y: 14, w: 20, h: 18 },
    Alimentation: { x: 72, y: 66, w: 22, h: 22 },
    Câbles: { x: 56, y: 68, w: 14, h: 18 },
    Écran: { x: 72, y: 38, w: 20, h: 18 },
    Batterie: { x: 72, y: 38, w: 20, h: 18 },
  },
  portable: {
    "Carte mère": { x: 6, y: 16, w: 56, h: 54, fond: true },
    CPU: { x: 30, y: 22, w: 13, h: 13 },
    RAM: { x: 10, y: 26, w: 14, h: 12 },
    SSD: { x: 10, y: 54, w: 16, h: 10 },
    Batterie: { x: 66, y: 20, w: 27, h: 38 },
    Ventilateur: { x: 68, y: 64, w: 20, h: 18 },
    Écran: { x: 6, y: 4, w: 42, h: 10 },
    Câbles: { x: 44, y: 68, w: 16, h: 16 },
  },
  aio: {
    "Carte mère": { x: 18, y: 20, w: 48, h: 48, fond: true },
    CPU: { x: 38, y: 26, w: 13, h: 13 },
    RAM: { x: 22, y: 30, w: 13, h: 11 },
    SSD: { x: 22, y: 54, w: 14, h: 10 },
    Écran: { x: 8, y: 4, w: 64, h: 14 },
    Ventilateur: { x: 70, y: 30, w: 20, h: 18 },
    Alimentation: { x: 70, y: 56, w: 22, h: 22 },
    Câbles: { x: 10, y: 68, w: 18, h: 18 },
  },
  mini: {
    "Carte mère": { x: 12, y: 14, w: 60, h: 58, fond: true },
    CPU: { x: 38, y: 20, w: 14, h: 14 },
    RAM: { x: 16, y: 24, w: 15, h: 12 },
    SSD: { x: 16, y: 52, w: 15, h: 10 },
    Ventilateur: { x: 62, y: 22, w: 20, h: 18 },
    Alimentation: { x: 62, y: 56, w: 22, h: 22 },
    Câbles: { x: 42, y: 68, w: 16, h: 16 },
    Écran: { x: 42, y: 44, w: 16, h: 12 },
  },
};

function emplacementComposant(nom, famille) {
  const table = EMPLACEMENTS_COMPOSANTS[famille] || EMPLACEMENTS_COMPOSANTS.tour;
  return table[nom] || { x: 42, y: 42, w: 18, h: 16 };
}

const AIDE_OUTILS = {
  diagnostic: "Cliquez sur chaque pièce avec la loupe : la pièce défectueuse se met à clignoter.",
  tournevis: "Cliquez sur les 4 vis du boîtier pour les dévisser, puis sur une vis de la boîte pour la revisser.",
  cable: "Cliquez sur la prise secteur pour débrancher ou rebrancher le PC.",
  tapis: "Cliquez sur le plan de travail antistatique pour le poser.",
  bracelet: "Cliquez sur le point de terre pour attacher le bracelet.",
  sauvegarde_usb: "Cliquez sur le port USB pour copier les données avant d'intervenir.",
  multimetre: "Cliquez sur le point de test, PC éteint, pour mesurer la tension.",
  pince: "Cliquez sur la pièce défectueuse pour la retirer de son emplacement.",
  air: "Cliquez sur les zones poussiéreuses pour les souffler.",
  pinceau: "Cliquez sur les zones poussiéreuses pour les brosser.",
  pate: "Cliquez sur le CPU pour étaler une fine couche de pâte thermique.",
  piece: "Cliquez sur l'emplacement vide pour installer la pièce neuve.",
  verifier: "Allumez le PC puis cliquez sur l'écran de contrôle pour lancer le test final.",
};

function aideOutil(cle) {
  if (!cle) return "Choisissez un outil dans la boîte, puis cliquez sur la pièce ou la zone à traiter.";
  if (estTournevis(cle)) return AIDE_OUTILS.tournevis;
  if (cle === "tournevis-ph1" || cle === "tournevis-ph2" || cle === "tournevis-plat" || cle === "tournevis-torx") return AIDE_OUTILS.tournevis;
  return AIDE_OUTILS[cle] || "Cliquez sur la zone du PC correspondant à cet outil.";
}

function rendreReparation() {
  const r = etat.reparation;
  const modele = identifiantModele(r.commande);
  const famille = MODELLES_PC[modele]?.famille || "tour";
  const faits = r.objectifs.filter((o) => objectifFait(r, o.id)).length;
  const pourcentage = Math.round((faits / r.objectifs.length) * 100);
  const nomModele = MODELLES_PC[modele]?.label || modele;

  const checklist = r.objectifs.map((o) => {
    const fait = objectifFait(r, o.id);
    return `<li class="${fait ? "faite" : ""}"><span class="coche">${fait ? "✓" : "○"}</span>${o.label}</li>`;
  }).join("");

  const vis = [0, 1, 2, 3].map((i) => {
    const retiree = r.visRetirees.includes(i);
    const vissee = r.visRemises.includes(i);
    const titre = vissee ? "Vis revissée" : retiree ? "Vis rangée dans la boîte" : "Vis en place — prenez un tournevis";
    return `<button type="button" class="vis ${vissee ? "vissee" : retiree ? "enlevee" : ""}"
      data-action="vis" data-index="${i}" title="${titre} ${i + 1}" aria-label="${titre} ${i + 1}">
      ${svgVis(retiree)}</button>`;
  }).join("");

  const poussiere = [0, 1, 2].map((i) => `
    <button type="button" class="poussiere ${i < 3 - r.poussiere ? "nettoyee" : ""}"
      data-action="poussiere" data-index="${i}" aria-label="Zone à nettoyer ${i + 1}">
      ${svgPoussiere()}</button>
  `).join("");

  const hypotheses = r.diagnostic.hypotheses.map((h) => `
    <button type="button" class="hypothese ${r.hypotheseChoisie === h.id ? "choisie" : ""}"
      data-action="hypothese" data-hypothese="${h.id}" aria-label="Hypothèse : ${h.label}">${h.label}</button>
  `).join("");

  const composants = r.composants.map((c) => {
    const estPanne = c.nom === r.cible;
    const repere = estPanne && r.diagnosticFait;
    const retire = estPanne && r.ancienneRetiree;
    const installe = estPanne && r.pieceInstallee;
    const classes = [
      estPanne && r.diagnosticFait ? "defectueuse" : "",
      retire ? "retiree" : "",
      installe ? "installee" : "",
      EMPLACEMENTS_COMPOSANTS[famille]?.[c.nom]?.fond ? "fond" : "",
    ].filter(Boolean).join(" ");
    const pos = emplacementComposant(c.nom, famille);
    const style = `left:${pos.x}%;top:${pos.y}%;width:${pos.w}%;height:${pos.h}%`;
    const legende = installe ? `${c.nom} neuf en place`
      : retire ? `Emplacement ${c.nom} vide`
        : repere ? `${c.nom} — pièce défectueuse`
          : c.nom;
    const contenu = retire ? svgEmplacement() : svgPiece(c.nom);
    return `<button type="button" class="composant ${classes}" style="${style}"
      data-action="composant" data-piece="${c.nom}" title="${legende}">
      ${contenu}<span>${legende}</span></button>`;
  }).join("");

  const cpuPos = emplacementComposant("CPU", famille);
  const pateStyle = `left:${cpuPos.x}%;top:${cpuPos.y + cpuPos.h + 2}%;width:${cpuPos.w}%;height:11%`;
  const interieur = r.capotOuvert
    ? `<div class="interieur">
        <div class="chassis-interieur">${composants}
          <div class="zone-nettoyage">${poussiere}</div>
          <button type="button" class="zone-pate ${r.pateAppliquee ? "faite" : ""}"
            data-action="composant" data-piece="CPU" style="${pateStyle}"
            title="Appliquer de la pâte thermique sur le CPU">
            ${svgOutil("pate")}<span>${r.pateAppliquee ? "Pâte appliquée" : "Pâte sur CPU"}</span>
          </button>
        </div>
        <button type="button" class="capot-fermer" data-action="capot">${svgOrdinateur(modele)}<span>Refermer le capot</span></button>
      </div>`
    : `<button type="button" class="capot" data-action="capot">
        ${svgOrdinateur(modele)}
        <span>Cliquez sur le capot pour ouvrir</span>
        <small>Dévissez d'abord les 4 vis et mettez-vous à la terre</small>
      </button>`;

  const outils = Object.entries(OUTILS_PAR_CATEGORIE).map(([categorie, cles]) => `
    <div class="cat-outils">
      <h4>${categorie}</h4>
      ${cles.map((cle) => `
        <button type="button" class="outil ${r.outil === cle ? "actif" : ""}"
          data-action="outil" data-outil="${cle}" title="${libelleOutil(cle, r.commande, r.cause)}">
          ${iconeOutil(cle, r.commande, r.cause)}<span>${libelleOutil(cle, r.commande, r.cause)}</span>
        </button>`).join("")}
    </div>
  `).join("");

  const gestesNecessaires = ["power", "cable", "tapis", "esd", "test"];
  if (r.objectifs.some((o) => o.id === "sauvegarde")) gestesNecessaires.push("sauvegarde");
  if (r.objectifs.some((o) => o.id === "multimetre")) gestesNecessaires.push("mesure");
  const zones = gestesNecessaires.map((id) => {
    const geste = GESTES_REPARATION[id];
    return `
      <button type="button" class="zone-geste ${r.outil === geste.outil ? "outil-ok" : ""}"
        data-action="geste" data-geste="${id}" title="${geste.label}">
        ${svgOutil(geste.icone)}<span>${geste.label}</span>
        <small>${geste.outil ? libelleOutil(geste.outil, r.commande, r.cause) : "sans outil"}</small>
      </button>
    `;
  }).join("");

  const logementsVis = [0, 1, 2, 3].map((i) => {
    const occupe = i < r.visBoite;
    return `<button type="button" class="logement-vis ${occupe ? "occupe" : ""}"
      data-action="prendre-vis" data-index="${i}" ${!occupe || r.visEnMain ? "disabled" : ""}
      aria-label="${occupe ? "Prendre une vis dans la boîte" : "Logement vide"}">${svgVis(!occupe)}</button>`;
  }).join("");

  const journal = (r.journal || []).slice(0, 5)
    .map((entree) => `<li>${entree}</li>`).join("");

  afficherOverlay(`
    <div class="reparation">
      <h2>${svgOrdinateur(modele)} ${r.mission.label} — ${r.commande.nom}</h2>
      <p class="reparation-symptome"><strong>${nomModele} :</strong> ${r.mission.symptome || ""} ${r.diagnostic.indiceSupplementaire || ""}</p>
      <div class="hypotheses">
        <h3>Votre diagnostic</h3>
        <p>Le client décrit un symptôme, pas une pièce. Choisissez une hypothèse puis vérifiez-la dans le PC.</p>
        <div class="choix-hypotheses">${hypotheses}</div>
      </div>
      <div class="barre-progression" title="Objectifs accomplis">
        <div class="remplissage" style="width:${pourcentage}%"></div>
        <span>${faits}/${r.objectifs.length} objectifs — ${pourcentage}%</span>
      </div>
      <div class="poste-reparation">
        <div class="boitier modele-${modele} ${r.capotOuvert ? "ouvert" : ""}">
          <span class="modele-pc-nom">${nomModele}</span>
          <div class="vis-groupe">${vis}</div>
          ${interieur}
          <button type="button" class="bouton-power ${r.allume ? "allume" : ""}" data-action="geste" data-geste="power"
            aria-label="Bouton d'alimentation">${svgPower()}</button>
        </div>
        <div class="boite-a-outils">
          <h3>Boîte à outils</h3>
          ${outils}
          <p class="outil-en-main">Outil en main : <strong>${r.outil ? libelleOutil(r.outil, r.commande, r.cause) : "aucun"}</strong></p>
          <p class="aide-outil">${aideOutil(r.outil)}</p>
          <p class="astuce">Une erreur coûte 8 secondes, 15 points et 10 de réputation.</p>
        </div>
        <div class="panneau-objectifs">
          <h3>Diagnostic — ${r.diagnostic.titre}</h3>
          <p class="travail-prevu">${r.diagnostic.travail}</p>
          <h3>Liste de contrôle</h3>
          <ol class="checklist">${checklist}</ol>
          <h3>Zones d'intervention</h3>
          <div class="zones-externes">${zones}</div>
        </div>
        <div class="boite-a-vis">
          <span class="boite-titre">Boîte à vis — ${r.visBoite}/4</span>
          <div class="logements">${logementsVis}</div>
          ${r.visEnMain ? `<span class="vis-en-main">${svgVis(false)} Vis tenue par le tournevis magnétique : cliquez sur un trou du boîtier.</span>` : ""}
          <h3>Journal de l'atelier</h3>
          <ul class="journal">${journal || "<li>Pas encore d'action enregistrée.</li>"}</ul>
        </div>
      </div>
      ${r.outil ? `<div class="curseur-outil">${iconeOutil(r.outil, r.commande, r.cause)}</div>` : ""}
      <p class="msg-info">${r.info || ""}</p>
      <p class="msg-erreur">${r.erreur || ""}</p>
      <button type="button" class="quitter-reparation" data-action="quitter-reparation">Quitter l'atelier et revenir au garage</button>
    </div>
  `, "carte-reparation");
}

function journaliser(r, texte) {
  r.journal = r.journal || [];
  r.journal.unshift(texte);
  r.journal = r.journal.slice(0, 5);
}

function infoReparation(texte) {
  const r = etat.reparation;
  r.info = texte;
  r.erreur = "";
  if (!texte.startsWith("Outil en main")) journaliser(r, texte);
  jouerSon("piece");
  rendreReparation();
}

function penaliserReparation(texte) {
  const r = etat.reparation;
  etat.tempsRestant = Math.max(0, etat.tempsRestant - 8000);
  etat.score = Math.max(0, etat.score - 15);
  etat.reputation = Math.max(0, etat.reputation - 10);
  journaliser(r, `⚠ ${texte}`);
  r.erreur = `${texte} Pénalité : -8 secondes, -15 points et -10 de réputation.`;
  r.info = "";
  jouerSon("erreur");
  ajouterParticules(490, 350, "#ff8a8a", "-15", 8);
  rendreReparation();
}

function prendreOutil(r, attendu, message) {
  if (!attendu || r.outil === attendu) return true;
  infoReparation(message || `Prenez d'abord ${libelleOutil(attendu, r.commande, r.cause).toLowerCase()} dans la boîte à outils.`);
  return false;
}

function exigerSecurite(r) {
  if (r.allume || r.branche) {
    penaliserReparation("Éteignez le PC et retirez le câble secteur avant toute intervention.");
    return false;
  }
  if (!r.tapisFait || !r.esdFait) {
    penaliserReparation("Posez le tapis antistatique et attachez le bracelet au point de terre.");
    return false;
  }
  return true;
}

function gererGeste(r, geste) {
  if (geste === "power") {
    if (r.allume) {
      r.allume = false;
      r.arretFait = true;
      jouerSon("power");
      infoReparation("PC éteint proprement. Vous pouvez maintenant retirer le câble secteur.");
    } else if (r.capotOuvert || r.visRemises.length < 4) {
      penaliserReparation("Refermez le capot et remettez les 4 vis avant de rallumer le PC.");
    } else {
      r.allume = true;
      jouerSon("power");
      infoReparation("PC rallumé. Lancez le test avec l'écran de contrôle.");
    }
    return;
  }

  const info = GESTES_REPARATION[geste];
  if (!info) {
    penaliserReparation("Zone d'intervention inconnue.");
    return;
  }
  if (!prendreOutil(r, info.outil)) return;

  if (geste === "cable") {
    if (r.branche) {
      r.branche = false;
      r.debranchementFait = true;
      infoReparation("Câble d'alimentation retiré et rangé sur le plan de travail.");
    } else {
      r.branche = true;
      r.rebranchementFait = true;
      infoReparation("Câble d'alimentation rebranché.");
    }
  } else if (geste === "tapis") {
    r.tapisFait = true;
    infoReparation("Tapis antistatique posé sur l'établi.");
  } else if (geste === "esd") {
    r.esdFait = true;
    infoReparation("Bracelet attaché au point de terre : vous êtes protégé contre l'électricité statique.");
  } else if (geste === "sauvegarde") {
    r.sauvegardeFaite = true;
    infoReparation("Sauvegarde des données terminée sur la clé USB.");
  } else if (geste === "mesure") {
    if (r.allume) {
      penaliserReparation("Coupez l'alimentation avant de mesurer la tension aux sondes.");
      return;
    }
    r.mesureFaite = true;
    jouerSon("mesure");
    infoReparation("Mesure effectuée : la tension relevée est anormale sur le circuit incriminé.");
  } else if (geste === "test") {
    if (!r.allume) {
      infoReparation("Allumez le PC avec le bouton marche / arrêt avant de lancer le test.");
      return;
    }
    const manquants = objectifsManquants(r);
    if (manquants.length) {
      infoReparation(`Le test refuse de démarrer. Il reste : ${manquants.join(", ")}.`);
      return;
    }
    r.verifFaite = true;
    terminerReparation();
  }
}

function gererReparation(action, donnees = {}) {
  const r = etat.reparation;
  if (!r || etat.mode !== "reparation") return;

  if (action === "outil") {
    r.outil = donnees.outil;
    r.erreur = "";
    jouerSon("outil");
    r.info = `Outil en main : ${libelleOutil(r.outil, r.commande, r.cause)}.`;
    rendreReparation();
    return;
  }

  if (action === "hypothese") {
    const choix = donnees.hypothese;
    r.hypotheseChoisie = choix;
    if (choix === r.diagnostic.bonneHypothese) {
      r.hypotheseFaite = true;
      infoReparation(`Hypothèse retenue : ${r.diagnostic.titre}. Vérifiez-la maintenant avec la loupe dans le boîtier ouvert.`);
    } else {
      r.hypotheseFaite = false;
      penaliserReparation("Cette hypothèse ne correspond pas au symptôme. Observez le PC avant de vous engager.");
    }
    return;
  }

  if (action === "geste") {
    gererGeste(r, donnees.geste);
    return;
  }

  if (action === "vis") {
    if (!estTournevis(r.outil)) {
      infoReparation("Prenez un tournevis (PH1, PH2, plat ou Torx) pour manipuler les vis.");
      return;
    }
    const index = Number(donnees.index);
    if (r.visEnMain) {
      if (!r.capotOuvert) {
        infoReparation("Le capot est fermé : replacez la vis dans un trou du boîtier.");
        return;
      }
      if (r.visRemises.includes(index)) {
        infoReparation("Cette vis est déjà revissée.");
        return;
      }
      r.visRemises.push(index);
      r.visEnMain = false;
      jouerSon("vis");
      r.info = `Vis ${index + 1} revissée (${r.visRemises.length}/4). Refermez le capot.`;
      rendreReparation();
      return;
    }
    if (!r.capotOuvert) {
      if (!exigerSecurite(r)) return;
      if (r.visRetirees.includes(index)) {
        infoReparation("Cette vis est déjà dans la boîte.");
        return;
      }
      r.visRetirees.push(index);
      r.visBoite++;
      jouerSon("vis");
      r.info = `Vis ${index + 1} retirée et rangée dans la boîte (${r.visBoite}/4).`;
      rendreReparation();
      return;
    }
    infoReparation("Prenez une vis dans la boîte à vis avec le tournevis magnétique.");
    return;
  }

  if (action === "prendre-vis") {
    if (!estTournevis(r.outil)) {
      infoReparation("Prenez un tournevis magnétique pour saisir une vis.");
      return;
    }
    if (r.visEnMain || r.visBoite <= 0) {
      infoReparation(r.visBoite <= 0 ? "La boîte à vis est vide." : "Vous tenez déjà une vis.");
      return;
    }
    r.visBoite--;
    r.visEnMain = true;
    jouerSon("vis");
    r.info = "Vis captée par le tournevis magnétique : cliquez sur un trou du boîtier pour la revisser.";
    rendreReparation();
    return;
  }

  if (action === "capot") {
    if (!r.capotOuvert) {
      if (!exigerSecurite(r)) return;
      if (r.visRetirees.length < 4) {
        infoReparation(`Retirez les 4 vis avant d'ouvrir le capot (${r.visRetirees.length}/4).`);
        return;
      }
      r.capotOuvert = true;
      r.ouvertureFaite = true;
      r.fermetureFaite = false;
      jouerSon("capot");
      infoReparation("Capot ouvert. Toutes les pièces sont accessibles : inspectez-les à la loupe.");
    } else {
      if (r.visRemises.length < 4) {
        infoReparation(`Remettez les 4 vis avant de refermer le capot (${r.visRemises.length}/4).`);
        return;
      }
      r.capotOuvert = false;
      r.fermetureFaite = true;
      jouerSon("capot");
      infoReparation("Capot refermé et vissé. Rebranchez l'alimentation puis rallumez le PC.");
    }
    return;
  }

  if (action === "poussiere") {
    if (!exigerOuvert(r)) return;
    if (r.outil !== "air" && r.outil !== "pinceau") {
      infoReparation("Prenez la bombe à air ou le pinceau antistatique pour dépoussiérer.");
      return;
    }
    const index = Number(donnees.index);
    if (index < 3 - r.poussiere) {
      infoReparation("Cette zone est déjà propre.");
      return;
    }
    r.poussiere--;
    jouerSon("air");
    r.info = r.poussiere === 0 ? "Intérieur dépoussiéré." : `Zone nettoyée : ${3 - r.poussiere}/3.`;
    rendreReparation();
    return;
  }

  if (action === "composant") {
    if (!exigerOuvert(r)) return;
    const nom = donnees.piece;
    const estPanne = nom === r.cible;

    if (r.outil === "diagnostic") {
      if (estPanne) {
        r.diagnosticFait = true;
        jouerSon("loupe");
        infoReparation(`${r.diagnostic.explication} Diagnostic confirmé : ${nom}.`);
      } else {
        infoReparation(`${nom} semble en bon état. Continuez l'inspection à la loupe.`);
      }
      return;
    }

    if (r.outil === "pate" && nom === "CPU") {
      if (!exigerSecurite(r)) return;
      r.pateAppliquee = true;
      jouerSon("pate");
      infoReparation("Fine couche de pâte thermique appliquée sur le CPU.");
      return;
    }

    if (estPanne && r.cause === "Pâte thermique") {
      if (!exigerSecurite(r)) return;
      if (!prendreOutil(r, "pate", "Prenez la pâte thermique pour traiter la surchauffe.")) return;
      if (!r.pateAppliquee) {
        r.pateAppliquee = true;
        jouerSon("pate");
        infoReparation("Pâte thermique appliquée sur le CPU : la surchauffe est traitée.");
      } else {
        infoReparation("La pâte thermique est déjà en place sur le CPU.");
      }
      return;
    }

    if (estPanne && !r.ancienneRetiree) {
      const attendu = outilPourPiece(nom);
      if (!prendreOutil(r, attendu, `Prenez ${libelleOutil(attendu, r.commande, r.cause).toLowerCase()} pour retirer ${nom}.`)) return;
      r.ancienneRetiree = true;
      jouerSon("clip");
      infoReparation(`${nom} défectueux retiré. Prenez le ${nom} neuf dans la boîte à outils et cliquez sur son emplacement.`);
      return;
    }

    if (estPanne && r.ancienneRetiree && !r.pieceInstallee) {
      if (!prendreOutil(r, "piece", `Prenez le ${nom} neuf dans la boîte à outils.`)) return;
      r.pieceInstallee = true;
      jouerSon("clip");
      infoReparation(`${nom} neuf installé et clipsé. Refermez le boîtier.`);
      return;
    }

    infoReparation(`${nom} ne nécessite pas d'intervention avec cet outil.`);
    return;
  }

  penaliserReparation("Geste non reconnu : utilisez le matériel de l'atelier.");
}

function exigerOuvert(r) {
  if (!r.capotOuvert) {
    infoReparation("Ouvrez d'abord le capot pour accéder aux composants.");
    return false;
  }
  return true;
}

function terminerReparation() {
  const r = etat.reparation;
  const commande = r.commande;
  const bonusRapidite = Math.round((commande.patience / PATIENCE_CLIENT_MS) * 10);

  if (r.intervention) {
    r.intervention.faite = true;
    etat.totalInterventions++;
    etat.score += 40;
    etat.scoreJour += 40;
    etat.reputation = Math.min(100, etat.reputation + 8);
    jouerSon("reparation");
    ajouterParticules(r.intervention.maison.x, r.intervention.maison.y + 60, "#7ee787", "+40", 16);
    etat.reparation = null;
    ouvrirDialogue(
      commande.nom,
      ["Ah ! Ça repart enfin, merci énormément !",
        "Vous êtes un vrai professionnel, stagiaire."],
      null,
      () => message("Intervention à domicile terminée. +40 points")
    );
    majCarnet();
    return;
  }

  etat.stock[commande.piece]--;
  etat.comptages.reparations++;
  etat.totalServis++;
  etat.score += 25 + bonusRapidite;
  etat.scoreJour += 25 + bonusRapidite;
  etat.reputation = Math.min(100, etat.reputation + 6);
  etat.commandes = etat.commandes.filter((c) => c.id !== commande.id);
  etat.commandeActiveId = etat.commandes[0]?.id ?? null;
  etat.reparation = null;
  jouerSon("reparation");
  ajouterParticules(490, 350, "#7ee787", `+${25 + bonusRapidite}`, 18);
  ouvrirDialogue(
    commande.nom,
    ["Tout fonctionne à nouveau, merci beaucoup !",
      `${commande.mission.label} : diagnostic ${r.diagnostic.titre} traité avec succès.`],
    null,
    () => verifierObjectifs()
  );
  majCarnet();
}

function verifierObjectifs() {
  if (etat.mode === "jeu" && objectifsAtteints()) finDeJour();
}

/* ---------- Déplacement, caméra et dessin ---------- */

function collision(nx, ny) {
  const rayon = 14;
  return OBSTACLES.some((obstacle) =>
    nx + rayon > obstacle.x && nx - rayon < obstacle.x + obstacle.w
    && ny + rayon > obstacle.y && ny - rayon < obstacle.y + obstacle.h
  );
}

function deplacer(dt) {
  let dx = 0;
  let dy = 0;
  if (touches.has("ArrowLeft") || touches.has("a") || touches.has("q")) dx -= 1;
  if (touches.has("ArrowRight") || touches.has("d")) dx += 1;
  if (touches.has("ArrowUp") || touches.has("z") || touches.has("w")) dy -= 1;
  if (touches.has("ArrowDown") || touches.has("s")) dy += 1;

  etat.enMouvement = Boolean(dx || dy);
  if (!dx && !dy) return;

  const norme = Math.hypot(dx, dy);
  const nx = Math.min(LARGEUR_MONDE - 14, Math.max(14, etat.joueur.x + (dx / norme) * VITESSE_JOUEUR * dt));
  const ny = Math.min(HAUTEUR_MONDE - 14, Math.max(14, etat.joueur.y + (dy / norme) * VITESSE_JOUEUR * dt));

  // Glissement le long des obstacles plutôt qu'un blocage total.
  if (!collision(nx, ny)) {
    etat.joueur.x = nx;
    etat.joueur.y = ny;
  } else {
    if (!collision(nx, etat.joueur.y)) etat.joueur.x = nx;
    if (!collision(etat.joueur.x, ny)) etat.joueur.y = ny;
  }

  etat.face = dx !== 0 ? (dx < 0 ? "gauche" : "droite") : (dy < 0 ? "haut" : "bas");
  etat.tempsAnimation += dt * 7;
  const maintenant = performance.now();
  if (maintenant >= etat.prochainPas) {
    jouerSon("pas");
    etat.prochainPas = maintenant + 420;
  }
}

function majCamera() {
  etat.camera.x = Math.max(0, Math.min(LARGEUR_MONDE - canvas.width, etat.joueur.x - canvas.width / 2));
  etat.camera.y = Math.max(0, Math.min(HAUTEUR_MONDE - canvas.height, etat.joueur.y - canvas.height / 2));
}

function dessiner() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  majCamera();
  ctx.save();
  ctx.translate(-etat.camera.x, -etat.camera.y);
  dessinerSol();
  dessinerDecorationsGarage();
  dessinerDecorationsQuartier();
  dessinerMur();
  dessinerComptoir();
  dessinerAtelier();
  dessinerReserve();
  dessinerCafe();
  dessinerPointDons();
  dessinerMaisons();
  dessinerArbres();
  dessinerDonateur();
  dessinerClient();
  dessinerJoueur();
  dessinerParticules();
  ctx.restore();
  dessinerAmbiance();
  dessinerMinicarte();
  dessinerIndication();
  dessinerMessage();
}

function dessinerSol() {
  ctx.fillStyle = "#cfc9bd";
  ctx.fillRect(0, 0, 720, HAUTEUR_MONDE);
  ctx.strokeStyle = "#bdb6a8";
  ctx.lineWidth = 1;
  for (let x = 0; x <= 720; x += 48) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HAUTEUR_MONDE); ctx.stroke();
  }
  for (let y = 0; y <= HAUTEUR_MONDE; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(720, y); ctx.stroke();
  }

  ctx.fillStyle = "#79a66b";
  ctx.fillRect(720, 0, LARGEUR_MONDE - 720, HAUTEUR_MONDE);
  ctx.fillStyle = "#c9b48b";
  ctx.fillRect(700, 390, 900, 120);
  ctx.fillStyle = "#5f8a54";
  for (let i = 0; i < 160; i++) {
    const x = 750 + ((i * 137) % 830);
    const y = 20 + ((i * 211) % 860);
    ctx.fillRect(x, y, 3, 8);
  }
}

function avecModele(x, y, taille, dessin) {
  ctx.save();
  ctx.translate(x, y);
  const echelle = taille / 48;
  ctx.scale(echelle, echelle);
  dessin();
  ctx.restore();
}

function dessinerPieceCanvas(type, x, y, taille = 24) {
  avecModele(x, y, taille, () => {
    if (type === "RAM") {
      ctx.fillStyle = "#17614f"; ctx.fillRect(3, 14, 42, 18);
      ctx.fillStyle = "#0f3d33"; ctx.fillRect(22, 14, 4, 18);
      ctx.fillStyle = "#1b2430";
      for (const px of [6, 16, 26, 36]) ctx.fillRect(px, 10, 8, 5);
      ctx.fillStyle = "#dfe8f1";
      for (const px of [7, 17, 27, 37]) ctx.fillRect(px, 11, 6, 3);
      ctx.fillStyle = "#145246"; ctx.fillRect(4, 16, 14, 14);
      ctx.strokeStyle = "#0f3d33"; ctx.lineWidth = 0.8; ctx.strokeRect(4, 16, 14, 14);
      ctx.fillStyle = "#7ee787"; ctx.font = "6px sans-serif"; ctx.fillText("DDR4", 6, 26);
      ctx.fillStyle = "#d4af37";
      for (const px of [5, 8, 11, 14, 17, 27, 30, 33, 36, 39]) ctx.fillRect(px, 32, 2, 4);
    } else if (type === "SSD") {
      ctx.fillStyle = "#46586d"; ctx.fillRect(4, 10, 40, 28);
      ctx.fillStyle = "#263744"; ctx.fillRect(7, 13, 24, 22);
      ctx.fillStyle = "#1b2430";
      ctx.fillRect(9, 15, 8, 6); ctx.fillRect(19, 15, 10, 6); ctx.fillRect(9, 24, 20, 8);
      ctx.fillStyle = "#c9d3df"; ctx.fillRect(33, 14, 8, 20);
      ctx.fillStyle = "#8d9bab";
      for (const py of [16, 20, 24, 28, 32]) ctx.fillRect(34.5, py, 5, 1.2);
    } else if (type === "Ventilateur") {
      ctx.fillStyle = "#2b3745"; ctx.fillRect(5, 5, 38, 38);
      ctx.fillStyle = "#1f2933";
      ctx.beginPath(); ctx.arc(24, 24, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#b8c7d9";
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 / 7) * i;
        ctx.beginPath();
        ctx.ellipse(24 + Math.cos(a) * 7, 24 + Math.sin(a) * 7, 3, 7, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#dfe8f1";
      ctx.beginPath(); ctx.arc(24, 24, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (type === "Alimentation") {
      ctx.fillStyle = "#667483"; ctx.fillRect(4, 8, 40, 32);
      ctx.fillStyle = "#263744"; ctx.fillRect(7, 11, 22, 22);
      ctx.fillStyle = "#1b2430";
      ctx.beginPath(); ctx.arc(18, 22, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#5c6773"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(18, 14); ctx.lineTo(18, 30); ctx.moveTo(10, 22); ctx.lineTo(26, 22); ctx.stroke();
      ctx.fillStyle = "#1b2430"; ctx.fillRect(31, 12, 10, 8);
      ctx.fillStyle = "#ffd166";
      for (const py of [25, 28, 31]) ctx.fillRect(34, py, 6, 2);
    } else if (type === "Carte graphique") {
      ctx.fillStyle = "#3a4f63"; ctx.fillRect(2, 13, 38, 20);
      ctx.fillStyle = "#9db4cc"; ctx.fillRect(40, 11, 6, 24);
      ctx.fillStyle = "#1b2430";
      ctx.beginPath(); ctx.arc(14, 23, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(28, 23, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#7ee787"; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(14, 16); ctx.lineTo(14, 30); ctx.moveTo(7, 23); ctx.lineTo(21, 23); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(28, 18); ctx.lineTo(28, 28); ctx.moveTo(23, 23); ctx.lineTo(33, 23); ctx.stroke();
      ctx.fillStyle = "#d4af37";
      for (const px of [6, 10, 14, 18, 22, 26, 30, 34]) ctx.fillRect(px, 33, 2, 4);
    } else if (type === "Pâte thermique") {
      ctx.fillStyle = "#34495e"; ctx.fillRect(15, 6, 18, 7);
      ctx.fillStyle = "#5c6773"; ctx.fillRect(17, 12, 14, 4);
      ctx.fillStyle = "#dfe8f1";
      ctx.beginPath(); ctx.moveTo(15, 16); ctx.lineTo(33, 16); ctx.lineTo(31, 40); ctx.lineTo(17, 40); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2f3e50"; ctx.fillRect(18, 22, 12, 13);
      ctx.fillStyle = "#ffd166"; ctx.font = "4.5px sans-serif"; ctx.fillText("THERMAL", 20, 30);
      ctx.fillStyle = "#b8c7d9"; ctx.fillRect(20, 40, 8, 4);
    } else {
      ctx.lineCap = "round";
      ctx.strokeStyle = "#d94f3d"; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(6, 36); ctx.bezierCurveTo(10, 8, 18, 42, 26, 14); ctx.quadraticCurveTo(32, 2, 42, 10); ctx.stroke();
      ctx.strokeStyle = "#111"; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(7, 38); ctx.bezierCurveTo(14, 18, 22, 44, 30, 22); ctx.quadraticCurveTo(35, 12, 43, 18); ctx.stroke();
      ctx.strokeStyle = "#f0c04a"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(5, 30); ctx.bezierCurveTo(12, 20, 20, 34, 28, 24); ctx.quadraticCurveTo(33, 18, 41, 26); ctx.stroke();
      ctx.fillStyle = "#dfe8f1"; ctx.fillRect(39, 6, 7, 8);
    }
  });
}

function dessinerOutilCanvas(cle, x, y, taille = 24) {
  avecModele(x, y, taille, () => {
    if (estTournevis(cle)) {
      const couleurs = {
        "tournevis-ph1": ["#ff7b66", "#c94b3a"],
        "tournevis-ph2": ["#4aa3df", "#2f6ea5"],
        "tournevis-plat": ["#d59a5c", "#8a5a2b"],
        "tournevis-torx": ["#ffd166", "#a8891f"],
        tournevis: ["#ff7b66", "#c94b3a"],
      };
      const [clair, fonce] = couleurs[cle] || couleurs.tournevis;
      ctx.fillStyle = clair; ctx.fillRect(2, 18, 20, 12);
      ctx.fillStyle = fonce; ctx.fillRect(2, 26, 20, 4);
      ctx.fillStyle = "#aebdcb"; ctx.fillRect(20, 20, 18, 8);
      ctx.fillStyle = "#7ee787"; ctx.fillRect(36, 21.5, 4, 5);
      ctx.fillStyle = "#dfe8f1";
      if (cle === "tournevis-plat") ctx.fillRect(38, 19, 9, 10);
      else {
        ctx.beginPath(); ctx.moveTo(40, 19); ctx.lineTo(47, 23); ctx.lineTo(47, 25); ctx.lineTo(40, 29); ctx.closePath(); ctx.fill();
      }
    } else if (cle === "air") {
      ctx.fillStyle = "#4aa3df"; ctx.fillRect(12, 14, 24, 28);
      ctx.fillStyle = "#7ee787"; ctx.fillRect(12, 14, 24, 6);
      ctx.fillStyle = "#c9d3df"; ctx.fillRect(20, 9, 8, 6);
      ctx.fillStyle = "#e8eef5";
      ctx.beginPath(); ctx.moveTo(28, 10); ctx.lineTo(40, 5); ctx.lineTo(40, 15); ctx.closePath(); ctx.fill();
    } else if (cle === "multimetre") {
      ctx.fillStyle = "#ffd166"; ctx.fillRect(10, 5, 28, 38);
      ctx.fillStyle = "#263744"; ctx.fillRect(14, 9, 20, 13);
      ctx.fillStyle = "#34495e";
      ctx.beginPath(); ctx.arc(24, 32, 6, 0, Math.PI * 2); ctx.fill();
    } else if (cle === "pinceau") {
      ctx.fillStyle = "#c08497"; ctx.fillRect(19, 6, 10, 20);
      ctx.fillStyle = "#b8c7d9"; ctx.fillRect(18, 25, 12, 6);
      ctx.fillStyle = "#d8c7a8";
      ctx.beginPath(); ctx.moveTo(18, 31); ctx.lineTo(30, 31); ctx.lineTo(27, 43); ctx.lineTo(21, 43); ctx.closePath(); ctx.fill();
    } else if (cle === "pince") {
      ctx.strokeStyle = "#c9d3df"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(16, 6); ctx.lineTo(23, 42); ctx.moveTo(32, 6); ctx.lineTo(25, 42); ctx.stroke();
      ctx.fillStyle = "#ffd166"; ctx.fillRect(15, 6, 5, 9); ctx.fillRect(28, 6, 5, 9);
    } else if (cle === "pate") {
      ctx.fillStyle = "#e8eef5"; ctx.fillRect(15, 5, 18, 28);
      ctx.fillStyle = "#e76f51"; ctx.fillRect(16, 21, 16, 10);
      ctx.fillStyle = "#dfe8f1";
      ctx.beginPath(); ctx.moveTo(19, 33); ctx.lineTo(29, 33); ctx.lineTo(27, 43); ctx.lineTo(21, 43); ctx.closePath(); ctx.fill();
    } else if (cle === "bracelet") {
      ctx.strokeStyle = "#4aa3df"; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(24, 20, 15, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(38, 23); ctx.lineTo(46, 40); ctx.stroke(); ctx.setLineDash([]);
    } else if (cle === "sauvegarde_usb" || cle === "sauvegarde") {
      ctx.fillStyle = "#263744"; ctx.fillRect(13, 15, 23, 18);
      ctx.fillStyle = "#4aa3df"; ctx.fillRect(16, 18, 17, 12);
      ctx.fillStyle = "#c9d3df"; ctx.fillRect(11, 18, 3, 12);
      ctx.fillStyle = "#7ee787"; ctx.beginPath(); ctx.arc(33, 24, 1.6, 0, Math.PI * 2); ctx.fill();
    } else if (cle === "loupe" || cle === "diagnostic") {
      ctx.strokeStyle = "#c9d3df"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(20, 19, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "#d59a5c"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(29, 28); ctx.lineTo(43, 42); ctx.stroke();
    } else if (cle === "interrupteur" || cle === "eteindre") {
      ctx.fillStyle = "#3a4a5a"; ctx.beginPath(); ctx.arc(24, 24, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#7ee787"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(24, 24, 10, 0.5, Math.PI * 2 - 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, 12); ctx.lineTo(24, 24); ctx.stroke();
    } else if (cle === "brancher" || cle === "cable") {
      ctx.strokeStyle = "#e76f51"; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(5, 42); ctx.bezierCurveTo(12, 30, 18, 38, 24, 24); ctx.stroke();
      ctx.fillStyle = "#c9d3df"; ctx.fillRect(24, 15, 14, 18);
      ctx.fillStyle = "#7ee787"; ctx.fillRect(41, 18, 4, 12);
    } else if (cle === "verifier") {
      ctx.fillStyle = "#2f3e50"; ctx.fillRect(5, 8, 38, 27);
      ctx.fillStyle = "#1e5a37"; ctx.fillRect(8, 11, 32, 20);
      ctx.strokeStyle = "#7ee787"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(15, 21); ctx.lineTo(21, 27); ctx.lineTo(34, 14); ctx.stroke();
      ctx.fillStyle = "#aebdcb"; ctx.fillRect(14, 40, 20, 3);
    } else {
      ctx.fillStyle = "#d95a45"; ctx.fillRect(2, 18, 20, 12);
      ctx.fillStyle = "#aebdcb"; ctx.fillRect(20, 20, 18, 8);
      ctx.fillStyle = "#7ee787"; ctx.fillRect(36, 21.5, 4, 5);
      ctx.fillStyle = "#dfe8f1";
      ctx.beginPath(); ctx.moveTo(40, 19); ctx.lineTo(47, 23); ctx.lineTo(47, 25); ctx.lineTo(40, 29); ctx.closePath(); ctx.fill();
    }
  });
}

function dessinerOrdinateurCanvas(type, x, y, taille = 34) {
  avecModele(x, y, taille, () => {
    const modele = MODELLES_PC[type];
    if (modele) {
      const couleur = modele.couleur;
      const accent = modele.accent;
      if (modele.famille === "portable") {
        ctx.fillStyle = couleur; ctx.fillRect(5, 4, 38, 26);
        ctx.fillStyle = "#4f9ed6"; ctx.fillRect(8, 7, 32, 19);
        ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(8, 22, 32, 4);
        ctx.fillStyle = "#b8c7d9";
        ctx.beginPath(); ctx.moveTo(2, 31); ctx.lineTo(46, 31); ctx.lineTo(43, 39); ctx.lineTo(5, 39); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#cfd9e3"; ctx.fillRect(7, 33, 23, 4); ctx.fillRect(33, 33, 8, 3);
        ctx.fillStyle = accent; ctx.fillRect(18, 38, 12, 2);
      } else if (modele.famille === "aio") {
        ctx.fillStyle = couleur; ctx.fillRect(3, 5, 42, 29);
        ctx.fillStyle = "#4f9ed6"; ctx.fillRect(6, 8, 36, 22);
        ctx.fillStyle = accent; ctx.fillRect(20, 10, 8, 1.5);
        ctx.fillStyle = "#8d9bab"; ctx.fillRect(22, 34, 4, 7);
        ctx.fillStyle = "#aebdcb";
        ctx.beginPath(); ctx.moveTo(15, 41); ctx.lineTo(33, 41); ctx.lineTo(35, 44); ctx.lineTo(13, 44); ctx.closePath(); ctx.fill();
      } else if (modele.famille === "mini") {
        ctx.fillStyle = couleur; ctx.fillRect(7, 13, 34, 22);
        ctx.fillStyle = "#1b2530";
        ctx.fillRect(11, 17, 26, 2); ctx.fillRect(11, 21, 26, 2); ctx.fillRect(11, 25, 26, 2);
        ctx.fillStyle = "#8d9bab"; ctx.fillRect(11, 30, 12, 2);
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(35, 30, 2, 0, Math.PI * 2); ctx.fill();
      } else if (type === "tour-gamer") {
        ctx.fillStyle = couleur; ctx.fillRect(11, 3, 26, 43);
        ctx.fillStyle = "#111922"; ctx.fillRect(11, 8, 7, 38); ctx.fillRect(14, 6, 20, 7);
        ctx.fillStyle = accent; ctx.fillRect(14, 15, 20, 3); ctx.fillRect(16, 41, 16, 2);
        ctx.fillStyle = "#263744"; ctx.fillRect(14, 20, 20, 20);
        ctx.fillStyle = "#1b2530"; ctx.beginPath(); ctx.arc(24, 30, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(24, 22); ctx.lineTo(24, 38); ctx.moveTo(16, 30); ctx.lineTo(32, 30); ctx.stroke();
      } else if (type === "station-travail") {
        ctx.fillStyle = couleur; ctx.fillRect(9, 5, 30, 40);
        ctx.fillStyle = "#8d9bab"; ctx.fillRect(14, 2, 20, 3);
        ctx.fillStyle = "#1b2430"; ctx.fillRect(12, 8, 24, 4);
        ctx.fillStyle = accent; ctx.fillRect(13, 9.5, 22, 1.5);
        ctx.fillStyle = "#263744";
        for (const by of [14, 19, 24]) ctx.fillRect(12, by, 24, 4);
        ctx.fillStyle = "#1b2430"; ctx.fillRect(12, 30, 24, 12);
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(24, 36, 4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = couleur; ctx.fillRect(12, 3, 24, 43);
        ctx.fillStyle = "#111922"; ctx.fillRect(14.5, 6, 19, 9);
        ctx.fillStyle = "#8d9bab"; ctx.fillRect(14.5, 17, 19, 2); ctx.fillRect(14.5, 21, 19, 2);
        ctx.fillStyle = "#263744"; ctx.fillRect(14.5, 25, 19, 12);
        ctx.fillStyle = "#1b2430"; ctx.beginPath(); ctx.arc(24, 31, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(31, 40, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }

    // Anciens types génériques, conservés pour les appels directs.
    if (type === "portable" || type === "netbook") {
      ctx.fillStyle = "#2f3e50"; ctx.fillRect(6, 5, 36, 25);
      ctx.fillStyle = "#4f9ed6"; ctx.fillRect(8.5, 7.5, 31, 19);
      ctx.fillStyle = "#aebdcb";
      ctx.beginPath(); ctx.moveTo(2, 31); ctx.lineTo(46, 31); ctx.lineTo(43, 39); ctx.lineTo(5, 39); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#cfd9e3"; ctx.fillRect(7, 33, 24, 4);
    } else if (type === "tablette") {
      ctx.fillStyle = "#2f3e50"; ctx.fillRect(10, 4, 28, 40);
      ctx.fillStyle = "#4f9ed6"; ctx.fillRect(12.5, 7.5, 23, 31);
      ctx.fillStyle = "#c9d3df"; ctx.beginPath(); ctx.arc(24, 41, 1.6, 0, Math.PI * 2); ctx.fill();
    } else if (type === "PC tout-en-un") {
      ctx.fillStyle = "#2f3e50"; ctx.fillRect(4, 6, 40, 26);
      ctx.fillStyle = "#4f9ed6"; ctx.fillRect(7, 9, 34, 20);
      ctx.fillStyle = "#8d9bab"; ctx.fillRect(22, 32, 4, 7); ctx.fillRect(14, 39, 20, 3);
    } else {
      ctx.fillStyle = "#3a4a5a"; ctx.fillRect(13, 4, 22, 40);
      ctx.fillStyle = "#111922"; ctx.fillRect(15.5, 7, 17, 10);
      ctx.fillStyle = "#8d9bab"; ctx.fillRect(17, 19, 14, 2); ctx.fillRect(17, 23, 14, 2);
      ctx.fillStyle = "#263744"; ctx.fillRect(17, 27, 14, 9);
      ctx.fillStyle = "#7ee787"; ctx.beginPath(); ctx.arc(24, 39.5, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  });
}

function dessinerDecorationsGarage() {
  // Étagère à outils.
  ctx.fillStyle = "#7a5a3a";
  ctx.fillRect(40, 40, 320, 40);
  dessinerOutilCanvas("tournevis-ph1", 42, 43, 20);
  dessinerOutilCanvas("tournevis-ph2", 70, 43, 20);
  dessinerOutilCanvas("tournevis-plat", 98, 43, 20);
  dessinerOutilCanvas("tournevis-torx", 126, 43, 20);
  dessinerOutilCanvas("pince", 154, 43, 20);
  dessinerOutilCanvas("pinceau", 182, 43, 20);
  dessinerOutilCanvas("multimetre", 210, 43, 20);
  dessinerOutilCanvas("sauvegarde_usb", 238, 43, 20);
  dessinerOutilCanvas("air", 266, 43, 20);
  dessinerOutilCanvas("cable", 294, 43, 20);
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 12px sans-serif";
  ctx.fillText("VRAIE BOÎTE À OUTILS", 50, 96);

  // Affiche du garage.
  ctx.fillStyle = "#263744";
  ctx.fillRect(330, 36, 170, 64);
  ctx.strokeStyle = "#ffd166";
  ctx.strokeRect(330, 36, 170, 64);
  ctx.fillStyle = "#7ee787";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("GARAGE", 356, 64);
  ctx.fillText("NUMÉRIQUE", 344, 84);

  // Horloge murale.
  ctx.fillStyle = "#e8eef5";
  ctx.beginPath(); ctx.arc(620, 70, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#10151c";
  ctx.beginPath(); ctx.arc(620, 70, 3, 0, Math.PI * 2); ctx.fill();
  const heure = 9 + (1 - Math.max(0, etat.tempsRestant) / DUREE_JOUR_MS) * 9;
  ctx.strokeStyle = "#10151c";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(620, 70); ctx.lineTo(620 + Math.cos(heure) * 14, 70 + Math.sin(heure) * 14); ctx.stroke();

  // Bandes de sécurité près de la porte.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? "#10151c" : "#ffd166";
    ctx.fillRect(650 + i * 10, 344, 10, 12);
    ctx.fillRect(650 + i * 10, 534, 10, 12);
  }

  // Plantes en pot.
  for (const [x, y] of [[52, 170], [650, 830], [52, 860]]) {
    ctx.fillStyle = "#a8673f";
    ctx.fillRect(x - 12, y, 24, 20);
    ctx.fillStyle = "#3f7a45";
    ctx.beginPath(); ctx.arc(x, y - 6, 15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 10, y + 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10, y + 2, 10, 0, Math.PI * 2); ctx.fill();
  }

  // Table de pause avec tasses.
  ctx.fillStyle = "#8b5e3c";
  ctx.fillRect(120, 600, 180, 60);
  ctx.fillStyle = "#e8eef5";
  ctx.fillRect(160, 614, 14, 12);
  ctx.fillRect(246, 614, 14, 12);
  ctx.fillStyle = "#5c6773";
  ctx.fillRect(100, 612, 20, 36);
  ctx.fillRect(300, 612, 20, 36);
  ctx.fillStyle = "#ffd166";
  ctx.font = "12px sans-serif";
  ctx.fillText("PAUSE", 186, 594);

  // Bobines de câbles et taches d'huile près de l'atelier.
  ctx.strokeStyle = "#263744";
  ctx.lineWidth = 4;
  for (const [x, y] of [[350, 380], [630, 400]]) {
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = "rgba(40,45,55,0.25)";
  ctx.beginPath(); ctx.ellipse(600, 470, 34, 14, 0, 0, Math.PI * 2); ctx.fill();
}

function dessinerDecorationsQuartier() {
  // Trottoir et marquages.
  ctx.strokeStyle = "#e8eef5";
  ctx.lineWidth = 3;
  ctx.setLineDash([24, 18]);
  ctx.beginPath(); ctx.moveTo(735, 392); ctx.lineTo(1590, 392); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(735, 508); ctx.lineTo(1590, 508); ctx.stroke();
  ctx.setLineDash([]);

  // Lampadaires avec halos.
  for (const x of [770, 1050, 1330]) {
    ctx.fillStyle = "#5c6773";
    ctx.fillRect(x - 3, 430, 6, 44);
    ctx.fillStyle = "#ffe9a8";
    ctx.beginPath(); ctx.arc(x, 424, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,233,168,0.16)";
    ctx.beginPath(); ctx.arc(x, 424, 34, 0, Math.PI * 2); ctx.fill();
  }

  // Panneau du quartier.
  ctx.fillStyle = "#263744";
  ctx.fillRect(742, 330, 150, 30);
  ctx.fillStyle = "#7ee787";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("QUARTIER NUMÉRIQUE", 750, 350);
  ctx.fillStyle = "#5c6773";
  ctx.fillRect(808, 360, 6, 30);

  // Parterres de fleurs et boîtes aux lettres devant chaque maison.
  for (const maison of MAISONS) {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = ["#ff8a8a", "#ffd166", "#e8eef5"][i % 3];
      ctx.beginPath();
      ctx.arc(maison.x - 40 + i * 20, maison.y + 130, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#34495e";
    ctx.fillRect(maison.x + 58, maison.y + 50, 18, 24);
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(maison.x + 58, maison.y + 56, 18, 4);
  }

  // Banc public.
  ctx.fillStyle = "#8b5e3c";
  ctx.fillRect(980, 560, 80, 10);
  ctx.fillStyle = "#6b4a30";
  ctx.fillRect(980, 570, 80, 8);
  ctx.fillRect(984, 578, 6, 18);
  ctx.fillRect(1050, 578, 6, 18);
}

function dessinerMur() {
  ctx.fillStyle = "#5c6773";
  ctx.fillRect(710, 0, 14, HAUTEUR_MONDE);
  ctx.fillStyle = "#c9b48b";
  ctx.fillRect(710, 380, 14, 140);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.strokeRect(710, 380, 14, 140);
  ctx.fillStyle = "#10151c";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("SORTIE →", 640, 372);
}

function dessinerComptoir() {
  ctx.fillStyle = "#8b5e3c";
  ctx.fillRect(120, 300, 180, 30);
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("ACCUEIL", 170, 292);
  ctx.fillStyle = "#6b4a30";
  ctx.fillRect(140, 306, 40, 18);
}

function dessinerAtelier() {
  ctx.fillStyle = "#4d6b8a";
  ctx.fillRect(380, 300, 220, 30);
  const commande = etat.commandes.find((c) => c.id === etat.commandeActiveId)
    || etat.commandes[0]
    || { ordinateur: "tour" };
  dessinerOrdinateurCanvas(identifiantModele(commande), 445, 244, 70);
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 15px sans-serif";
  ctx.fillText("ATELIER", 448, 290);
}

function dessinerReserve() {
  ctx.fillStyle = "#6d5b46";
  ctx.fillRect(380, 640, 220, 40);
  TYPES_PIECES.forEach((type, i) => {
    dessinerPieceCanvas(type, 390 + i * 34, 646, 28);
  });
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText("RÉSERVE — RANGER LES DONS", 396, 632);
}

function dessinerCafe() {
  ctx.fillStyle = "#6f4e37";
  ctx.fillRect(50, 720, 60, 50);
  ctx.fillStyle = "#e8eef5";
  ctx.fillRect(62, 732, 36, 10);
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 11px sans-serif";
  ctx.fillText("CAFÉ", 57, 714);
  ctx.fillStyle = etat.cafeUtilise ? "#8595a6" : "#7ee787";
  ctx.fillText(etat.cafeUtilise ? "épuisé" : "+15 s", 60, 786);
}

function dessinerPointDons() {
  const { x, y, w, h } = POINT_DONS;
  ctx.fillStyle = "#8b5e3c";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#6b4a30";
  ctx.fillRect(x + 10, y + h, 8, 30);
  ctx.fillRect(x + w - 18, y + h, 8, 30);
  ctx.fillStyle = "#ffd166";
  ctx.font = "bold 12px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("POINT DE DONS", x + w / 2, y - 10);
  const enAttente = TYPES_PIECES.filter((type) => etat.aRanger[type] > 0);
  ctx.fillStyle = enAttente.length ? "#7ee787" : "#9db4cc";
  ctx.font = "11px sans-serif";
  ctx.fillText(
    enAttente.length ? `À ranger : ${enAttente.map((t) => `${t} ×${etat.aRanger[t]}`).join(", ")}` : "En attente d'un habitant...",
    x + w / 2,
    y - 24
  );
  ctx.textAlign = "left";
}

function dessinerDonateur() {
  const donateur = etat.donateurEnAttente;
  if (!donateur) return;
  const x = 650;
  const y = 205;
  const balancement = Math.sin(etat.tempsAnimation * 0.8) * 2;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 18, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#34495e";
  ctx.fillRect(x - 8, y + 10, 6, 10);
  ctx.fillRect(x + 2, y + 10, 6, 10);
  ctx.fillStyle = donateur.couleur;
  ctx.fillRect(x - 11 + balancement, y - 2, 22, 16);
  ctx.fillStyle = "#f2c6a0";
  ctx.beginPath(); ctx.arc(x + balancement, y - 10, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(x + 9, y - 6, 18, 16);
  dessinerPieceCanvas(donateur.piece, x + 10, y - 5, 16);
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(x + 24 + balancement, y - 28, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#10151c";
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("!", x + 24 + balancement, y - 23);
  const ratio = Math.max(0, donateur.patience / PATIENCE_DON_MS);
  ctx.fillRect(x - 20, y - 48, 40, 6);
  ctx.fillStyle = ratio > 0.5 ? "#7ee787" : ratio > 0.25 ? "#ffd166" : "#ff8a8a";
  ctx.fillRect(x - 19, y - 47, 38 * ratio, 4);
  ctx.textAlign = "left";
}

function dessinerMaisons() {
  for (const maison of MAISONS) {
    const x = maison.x - 55;
    const y = maison.y - 40;
    ctx.fillStyle = maison.couleur;
    ctx.fillRect(x, y, 110, 80);
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(maison.x, y - 30);
    ctx.lineTo(x + 118, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(x + 12, y + 18, 22, 20);
    ctx.fillRect(x + 76, y + 18, 22, 20);
    ctx.fillStyle = "#263744";
    ctx.fillRect(maison.x - 12, maison.y + 20, 24, 28);
    ctx.fillStyle = "#e8eef5";
    ctx.font = "13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(maison.nom, maison.x, maison.y - 38);
    const donEnRoute = etat.donateurEnAttente?.nom === maison.nom
      || etat.fileDons.some((d) => d.nom === maison.nom);
    ctx.fillStyle = donEnRoute ? "#7ee787" : "#ffd166";
    ctx.fillText(
      donEnRoute ? `don ${maison.type} en route` : `don ${maison.type} déjà apporté`,
      maison.x,
      maison.y + 100
    );
    const intervention = etat.interventions.find((i) => i.maison === maison && !i.faite);
    if (intervention) {
      ctx.fillStyle = "#ff8a8a";
      ctx.fillText("◇ mission bonus", maison.x, maison.y + 116);
    }
    ctx.textAlign = "left";
    const balancement = Math.sin(etat.tempsAnimation * 0.6 + maison.x) * 2;
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath(); ctx.arc(maison.x + 34 + balancement, maison.y + 62, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#34495e";
    ctx.fillRect(maison.x + 27 + balancement, maison.y + 69, 14, 18);
  }
}

function dessinerArbres() {
  for (const [x, y] of ARBRES) {
    ctx.fillStyle = "#6b4a30";
    ctx.fillRect(x - 5, y, 10, 34);
    ctx.fillStyle = "#3f7a45";
    ctx.beginPath(); ctx.arc(x, y - 6, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 12, y + 6, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 12, y + 6, 16, 0, Math.PI * 2); ctx.fill();
  }
}

function dessinerClient() {
  if (!etat.clientEnAttente) return;
  const x = 210;
  const y = 270;
  ctx.fillStyle = "#f2c6a0";
  ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#a6538f";
  ctx.fillRect(x - 10, y + 10, 20, 28);
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(x + 18, y - 16, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#10151c";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("?", x + 13, y - 11);
  dessinerOrdinateurCanvas(identifiantModele(etat.clientEnAttente), x + 22, y + 22, 26);

  const ratio = Math.max(0, etat.clientEnAttente.patience / PATIENCE_CLIENT_MS);
  ctx.fillStyle = "#10151c";
  ctx.fillRect(x - 20, y - 40, 40, 6);
  ctx.fillStyle = ratio > 0.5 ? "#7ee787" : ratio > 0.25 ? "#ffd166" : "#ff8a8a";
  ctx.fillRect(x - 19, y - 39, 38 * ratio, 4);

  if (etat.fileClients.length) {
    ctx.fillStyle = "#ffd166";
    ctx.font = "12px sans-serif";
    ctx.fillText(`+${etat.fileClients.length} en attente`, 235, 262);
  }
}

function dessinerJoueur() {
  const { x, y } = etat.joueur;
  const bob = etat.enMouvement ? Math.sin(etat.tempsAnimation) * 2 : 0;
  const phase = etat.enMouvement ? Math.sin(etat.tempsAnimation * 1.6) : 0;
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 16, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#2c3e50";
  ctx.fillRect(x - 8, y + 12 + bob, 6, 10 + phase * 3);
  ctx.fillRect(x + 2, y + 12 + bob, 6, 10 - phase * 3);
  ctx.fillStyle = "#4aa3df";
  ctx.fillRect(x - 11, y - 2 + bob, 22, 22);
  ctx.fillStyle = "#f2c6a0";
  ctx.beginPath(); ctx.arc(x, y - 10 + bob, 10, 0, Math.PI * 2); ctx.fill();
  const oeilX = etat.face === "gauche" ? -4 : etat.face === "droite" ? 4 : 0;
  const oeilY = etat.face === "haut" ? -13 : -11;
  ctx.fillStyle = "#10151c";
  ctx.fillRect(x + oeilX - 3, y + oeilY + bob, 2, 2);
  ctx.fillRect(x + oeilX + 1, y + oeilY + bob, 2, 2);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px sans-serif";
  ctx.fillText("S", x - 3, y + 12 + bob);
}

function dessinerParticules() {
  ctx.font = "bold 14px sans-serif";
  for (const particule of etat.particules) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particule.vie / particule.maxVie));
    ctx.fillStyle = particule.couleur;
    ctx.beginPath(); ctx.arc(particule.x, particule.y, particule.rayon, 0, Math.PI * 2); ctx.fill();
    if (particule.texte) ctx.fillText(particule.texte, particule.x + 6, particule.y);
  }
  ctx.globalAlpha = 1;
}

function dessinerAmbiance() {
  const progression = 1 - Math.max(0, etat.tempsRestant) / DUREE_JOUR_MS;
  ctx.fillStyle = `rgba(24,32,72,${(progression * 0.38).toFixed(3)})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (progression <= 0.35) return;
  const luminosite = (progression - 0.35) / 0.65;
  for (const [lx, ly] of [[260 - etat.camera.x, 200 - etat.camera.y],
    [560 - etat.camera.x, 200 - etat.camera.y],
    [500 - etat.camera.x, 700 - etat.camera.y]]) {
    const degrade = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
    if (!degrade) continue;
    degrade.addColorStop(0, `rgba(255,214,120,${0.22 * luminosite})`);
    degrade.addColorStop(1, "rgba(255,214,120,0)");
    ctx.fillStyle = degrade;
    ctx.beginPath(); ctx.arc(lx, ly, 120, 0, Math.PI * 2); ctx.fill();
  }
}

function dessinerMinicarte() {
  const x = canvas.width - 196;
  const y = 14;
  const w = 180;
  const h = Math.round(w * HAUTEUR_MONDE / LARGEUR_MONDE);
  const sx = w / LARGEUR_MONDE;
  const sy = h / HAUTEUR_MONDE;
  ctx.fillStyle = "rgba(16,21,28,0.85)";
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#8b5e3c";
  ctx.fillRect(x, y, 720 * sx, h);
  ctx.fillStyle = "#79a66b";
  ctx.fillRect(x + 720 * sx, y, w - 720 * sx, h);
  for (const maison of MAISONS) {
    ctx.fillStyle = maison.couleur;
    ctx.fillRect(x + maison.x * sx - 2, y + maison.y * sy - 2, 4, 4);
  }
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 1;
  ctx.strokeRect(x + etat.camera.x * sx, y + etat.camera.y * sy, canvas.width * sx, canvas.height * sy);
  ctx.fillStyle = "#4aa3df";
  ctx.beginPath(); ctx.arc(x + etat.joueur.x * sx, y + etat.joueur.y * sy, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#e8eef5";
  ctx.font = "11px sans-serif";
  ctx.fillText("CARTE", x + 4, y - 4);
}

function dessinerIndication() {
  const zone = zoneProche();
  if (!zone || etat.mode !== "jeu") return;
  const sx = etat.joueur.x - etat.camera.x;
  const sy = etat.joueur.y - etat.camera.y;
  ctx.font = "13px sans-serif";
  const largeur = ctx.measureText(zone.label).width + 24;
  ctx.fillStyle = "rgba(16,21,28,0.9)";
  ctx.fillRect(sx - largeur / 2, sy - 48, largeur, 24);
  ctx.fillStyle = "#ffd166";
  ctx.textAlign = "center";
  ctx.fillText(zone.label, sx, sy - 31);
  ctx.textAlign = "left";
}

function dessinerMessage() {
  if (!etat.message || performance.now() > etat.message.jusqu) return;
  ctx.font = "14px sans-serif";
  const largeur = Math.min(920, ctx.measureText(etat.message.texte).width + 28);
  ctx.fillStyle = "rgba(16,21,28,0.9)";
  ctx.fillRect(20, 492, largeur, 34);
  ctx.fillStyle = "#e8eef5";
  ctx.fillText(etat.message.texte, 34, 514);
}

/* ---------- Boucle et événements ---------- */

function boucle(now) {
  const dt = Math.min((now - (etat.dernierTemps || now)) / 1000, 0.05);
  etat.dernierTemps = now;
  majParticules(dt);

  if (etat.mode === "jeu") {
    deplacer(dt);
    if (etat.clientEnAttente) {
      etat.clientEnAttente.patience -= dt * 1000;
      if (etat.clientEnAttente.patience <= 0) clientPart();
    }
    if (etat.donateurEnAttente) {
      etat.donateurEnAttente.patience -= dt * 1000;
      if (etat.donateurEnAttente.patience <= 0) donateurPart();
    } else if (etat.fileDons.length && now >= etat.prochainDon) {
      etat.donateurEnAttente = etat.fileDons.shift();
      message(`${etat.donateurEnAttente.nom} arrive au point de dons avec une pièce ${etat.donateurEnAttente.piece}.`, 3500);
      majCarnet();
    }
    etat.tempsRestant -= dt * 1000;
    if (etat.tempsRestant <= 0) {
      etat.tempsRestant = 0;
      if (objectifsAtteints()) finDeJour();
      else echecJour();
    }
    majHud();
  }

  dessiner();
  requestAnimationFrame(boucle);
}

function normaliserTouche(touche) {
  return touche.length === 1 ? touche.toLowerCase() : touche;
}

window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
  }
  const touche = normaliserTouche(e.key);
  touches.add(touche);

  if (etat.mode === "dialogue") {
    if (touche === "Enter" || touche === " ") avancerDialogue();
    if (["1", "2", "3", "4", "5", "6", "7"].includes(touche)) {
      choisirOption(Number(touche) - 1);
    }
    return;
  }
  if (touche === "p" && !e.repeat) basculerPause();
  if (touche === "e" && !e.repeat) interagir();
});

window.addEventListener("keyup", (e) => touches.delete(normaliserTouche(e.key)));
window.addEventListener("blur", () => touches.clear());
document.getElementById("audio").addEventListener("click", basculerAudio);

document.getElementById("commandes-list").addEventListener("click", (e) => {
  const item = e.target.closest("li[data-cmd]");
  if (!item || etat.mode !== "jeu") return;
  etat.commandeActiveId = Number(item.dataset.cmd);
  majCarnet();
});

overlay.addEventListener("click", (e) => {
  const bouton = e.target.closest("[data-action]");
  if (!bouton) return;
  const action = bouton.dataset.action;
  if (action === "demarrer") {
    etat.mode = "jeu";
    cacherOverlay();
  } else if (action === "jour-suivant") {
    demarrerJour(etat.jour + 1);
  } else if (action === "rejouer-jour") {
    demarrerJour(etat.jour);
  } else if (action === "rejouer-partie" || action === "recommencer") {
    nouvellePartie(true);
  } else if (action === "reprendre") {
    basculerPause();
  } else if (action === "dialogue-suivant" || action === "dialogue-fin") {
    avancerDialogue();
  } else if (action === "dialogue-option") {
    choisirOption(Number(bouton.dataset.option));
  } else if (action === "quitter-reparation") {
    etat.reparation = null;
    etat.mode = "jeu";
    cacherOverlay();
    message("Vous avez quitté l'atelier. La commande reste en attente.");
  } else if (["outil", "hypothese", "geste", "vis", "prendre-vis", "capot", "poussiere", "composant"].includes(action)) {
    gererReparation(action, bouton.dataset);
  }
});

// L'outil choisi suit la souris dans l'atelier, comme un vrai outil en main.
overlay.addEventListener("mousemove", (e) => {
  const curseur = overlay.querySelector?.(".curseur-outil");
  if (!curseur) return;
  const rect = overlay.getBoundingClientRect?.() || { left: 0, top: 0 };
  curseur.style.left = `${e.clientX - rect.left}px`;
  curseur.style.top = `${e.clientY - rect.top}px`;
});

nouvellePartie();
majHud();
requestAnimationFrame(boucle);
