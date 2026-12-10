"use strict";
if (typeof window !== "undefined") {
  window.onerror = function (msg, src, line, col, err) {
    const box = document.createElement("pre");
    box.style.cssText = "position:fixed;z-index:99999;inset:0;overflow:auto;margin:0;padding:16px;background:#111;color:#ff6b6b;font:14px/1.4 monospace;white-space:pre-wrap";
    box.textContent = String(msg) + "\n" + src + ":" + line + ":" + col + "\n" + (err && err.stack ? err.stack : "");
    (document.body || document.documentElement).appendChild(box);
    try { if (typeof journaliserJeu === "function") journaliserJeu("erreur_js", { message: String(msg), source: String(src), ligne: line, colonne: col }, "error"); } catch (_) {}
  };
  window.addEventListener("unhandledrejection", function (e) {
    const box = document.createElement("pre");
    box.style.cssText = "position:fixed;z-index:99999;inset:0;overflow:auto;margin:0;padding:16px;background:#111;color:#ff6b6b;font:14px/1.4 monospace;white-space:pre-wrap";
    box.textContent = "Unhandled rejection: " + (e.reason && e.reason.stack ? e.reason.stack : String(e.reason));
    (document.body || document.documentElement).appendChild(box);
    try { if (typeof journaliserJeu === "function") journaliserJeu("promesse_rejetee", { raison: String(e?.reason?.stack || e?.reason || "") }, "error"); } catch (_) {}
  });
}

// Jeu 2D : un stagiaire enchaîne accueil, dons des habitants, rangement, dialogue et réparations.
const canvas = document.getElementById("monde");
const ctx = canvas.getContext("2d");

const SPRITES_PERSONNAGES = {
  stagiaire: "assets/sprites/personnages/stagiaire.svg",
  client: "assets/sprites/personnages/client.svg",
  donateur: "assets/sprites/personnages/donateur.svg",
  habitant: "assets/sprites/personnages/habitant.svg",
};
const SPRITES_OUTILS = {
  tournevis: "assets/sprites/outils/tournevis.svg",
  tournevis_dos: "assets/sprites/outils/tournevis_dos.svg",
  "tournevis-ph1": "assets/sprites/outils/tournevis.svg",
  "tournevis-ph2": "assets/sprites/outils/tournevis.svg",
  "tournevis-plat": "assets/sprites/outils/tournevis.svg",
  "tournevis-torx": "assets/sprites/outils/tournevis.svg",
  pince: "assets/sprites/outils/pince.svg",
  air: "assets/sprites/outils/bombe_air.svg",
  pate: "assets/sprites/outils/pate_thermique.svg",
  piece: "assets/sprites/outils/piece_ram.svg",
  cable: "assets/sprites/outils/cable.svg",
  sauvegarde: "assets/sprites/outils/sauvegarde_usb.svg",
  sauvegarde_usb: "assets/sprites/outils/sauvegarde_usb.svg",
  verifier: "assets/sprites/outils/verifier.svg",
  test: "assets/sprites/outils/verifier.svg",
  interrupteur: "assets/sprites/outils/interrupteur.svg",
  multimetre: "assets/sprites/outils/multimetre.svg",
};
const cacheSprites = new Map();
function spriteImage(src) {
  if (!src) return null;
  if (cacheSprites.has(src)) return cacheSprites.get(src);
  if (typeof Image === "undefined") { cacheSprites.set(src, null); return null; }
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  cacheSprites.set(src, img);
  return img;
}
function dessinerSprite(src, x, y, w, h) {
  const img = spriteImage(src);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, w, h);
    return true;
  }
  return false;
}
const overlay = document.getElementById("overlay");
const overlayContenu = document.getElementById("overlay-contenu");
const vue3d = document.getElementById("vue3d");
const modele3d = document.getElementById("modele3d");
const pc3dLayer = document.getElementById("pc3d-layer");
const modele3dPc = document.getElementById("modele3d-pc");

const ENDPOINT_LOG_JEU = "/api/log";

function journaliserJeu(event, details = {}, niveau = "info") {
  try {
    const payload = {
      event: String(event || "evenement"),
      niveau,
      horodatage: new Date().toISOString(),
      jour: etat?.jour ?? null,
      mode: etat?.mode ?? null,
      details,
    };
    const corps = JSON.stringify(payload);
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([corps], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT_LOG_JEU, blob)) return;
    }
    if (typeof fetch === "function") {
      fetch(ENDPOINT_LOG_JEU, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: corps,
        keepalive: true,
      }).catch(() => {});
    }
  } catch (_) {
    /* le logging ne doit jamais casser le jeu */
  }
}
let modelePc3dEchec = false;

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
  "tour-bureau": { label: "Dell OptiPlex 7010", famille: "tour", groupe: "tours", couleur: "#526477", accent: "#7ee787" },
  "portable-pro": { label: "Lenovo ThinkPad T480", famille: "portable", groupe: "portables", couleur: "#33465a", accent: "#4aa3df" },
  "aio-famille": { label: "HP Pavilion 24 All-in-One", famille: "aio", groupe: "tours", couleur: "#3a4a5a", accent: "#74b9ff" },
  "tour-gamer": { label: "ASUS ROG Strix GT15", famille: "tour", groupe: "tours", couleur: "#2b3745", accent: "#ff6b9d" },
  "station-travail": { label: "HP Z2 Tower G5", famille: "tour", groupe: "tours", couleur: "#5b6570", accent: "#ffd166" },
  "mini-pc": { label: "Intel NUC 11 Pro", famille: "mini", groupe: "tours", couleur: "#3f4d5c", accent: "#9b8cff" },
};

const GROUPES_PC = {
  tours: { label: "Tours de PC", modeles: ["tour-bureau", "tour-gamer", "station-travail", "mini-pc", "aio-famille"] },
  portables: { label: "PC portables", modeles: ["portable-pro"] },
};

function groupeModelePc(modele) {
  const id = modele?.modele || modele;
  return MODELLES_PC[id]?.groupe || (MODELLES_PC[id]?.famille === "portable" ? "portables" : "tours");
}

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
    label: "Ralentissements et écrans bleus",
    piece: "RAM",
    ordinateur: "Dell OptiPlex 7010",
    modele: "tour-bureau",
    symptome: "Depuis quelques jours, il rame dès que j'ouvre plusieurs onglets et j'ai eu deux écrans bleus MEMORY_MANAGEMENT.",
  },
  {
    id: "ssd",
    label: "Démarrage interminable",
    piece: "SSD",
    ordinateur: "Lenovo ThinkPad T480",
    modele: "portable-pro",
    symptome: "Windows met plus de cinq minutes à démarrer, et j'ai eu un message 'SMART status bad' au boot.",
  },
  {
    id: "ventilateur",
    label: "Surchauffe et extinction",
    piece: "Ventilateur",
    ordinateur: "HP Pavilion 24 All-in-One",
    modele: "aio-famille",
    symptome: "Le tout-en-un devient brûlant sur le dessus, le ventilateur fait un bruit de frottement, puis il s'éteint tout seul.",
  },
  {
    id: "alimentation",
    label: "Aucun signe de vie",
    piece: "Alimentation",
    ordinateur: "ASUS ROG Strix GT15",
    modele: "tour-gamer",
    symptome: "J'appuie sur le bouton power, aucun voyant, aucun bruit de ventilateur. La multiprise fonctionne pourtant.",
  },
  {
    id: "gpu",
    label: "Artefacts et crashs graphiques",
    piece: "Carte graphique",
    ordinateur: "HP Z2 Tower G5",
    modele: "station-travail",
    symptome: "Sous SolidWorks et même sur le bureau, j'ai des artefacts, des lignes vertes, puis l'écran se fige.",
  },
  {
    id: "cables",
    label: "Coupures USB et réseau",
    piece: "Câbles",
    ordinateur: "Intel NUC 11 Pro",
    modele: "mini-pc",
    symptome: "La clé USB et le câble réseau se déconnectent quand on touche légèrement l'arrière du mini-PC.",
  },
  {
    id: "pate",
    label: "Surchauffe CPU silencieuse",
    piece: "Pâte thermique",
    ordinateur: "Dell OptiPlex 7010",
    modele: "tour-bureau",
    symptome: "Le CPU monte à 95 °C très vite, mais le ventilateur tourne normalement et il n'y a pas de bruit anormal.",
  },
];

// Le client décrit seulement un symptôme. C'est au technicien de formuler une
// hypothèse, puis de l'identifier par inspection dans le boîtier ouvert.
const DIAGNOSTICS = {
  ram: {
    titre: "Mémoire instable",
    cause: "RAM",
    travail: "Remplacer la barrette RAM défectueuse",
    explication: "Des erreurs mémoire et des gelures répétés désignent la barrette RAM.",
    indiceSupplementaire: "J'ai déjà réinstallé Windows, mais les écrans bleus reviennent quand même.",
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
    indiceSupplementaire: "Au démarrage, j'entends parfois un petit clic et l'outil de diagnostic Windows parle du disque.",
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
    indiceSupplementaire: "Le bruit vient clairement de l'arrière, comme si quelque chose frottait, juste avant l'extinction.",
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
    travail: "Remplacer le bloc d'alimentation défectueux",
    explication: "Aucun voyant, aucun bruit de ventilateur : le bloc d'alimentation ne démarre plus.",
    indiceSupplementaire: "J'ai testé une autre prise et un autre câble secteur, il ne se passe toujours rien.",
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
    indiceSupplementaire: "Ça a commencé sur SolidWorks, puis j'ai vu des pixels verts même juste sur le bureau.",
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
    indiceSupplementaire: "Si je bouge légèrement le câble Ethernet à l'arrière, la connexion revient une seconde puis repart.",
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
    indiceSupplementaire: "HWMonitor m'affiche 95 °C au bout de deux minutes, alors que le ventilateur tourne sans bruit bizarre.",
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

// Boîte à outils simplifiée : peu d'outils, gestes clairs.
const OUTILS_INFO = {
  tournevis: { label: "Tournevis", categorie: "Outils" },
  pince: { label: "Pince", categorie: "Outils" },
  air: { label: "Bombe à air", categorie: "Outils" },
  pate: { label: "Pâte thermique", categorie: "Outils" },
  piece: { label: "Pièce de remplacement", categorie: "Pièces" },
};

const OUTILS_PAR_CATEGORIE = {
  Outils: ["tournevis", "pince", "air", "pate"],
  Pièces: ["piece"],
};

/* ---------- Banque de modèles 3D (fichiers locaux, licences libres) ----------
 * Les GLTF/GLB sont dans assets/3d/. La plupart des PC sont des proxies libres :
 * aucun modèle exact gratuit n'existe pour ces machines. Le mini-PC utilise en
 * revanche le fichier CAO officiel Intel/ASUS, converti en GLB.
 * Le rendu est assuré par <model-viewer>, vendorisé dans vendor/ (BSD-3-Clause).
 */
const SOURCES_3D_OUTILS = {
  tournevis: "assets/3d/outils/tournevis/screwdrivers_02_1k.gltf",
  pince: "assets/3d/outils/pince/pliers_1k.gltf",
  air: "assets/3d/outils/bombe_air/lubricant_spray_1k.gltf",
  pate: "assets/3d/outils/pate_thermique.glb",
  piece: "assets/3d/composants/ram_ddr5.glb",
};

const SOURCES_3D_PC = {
  "tour-bureau": "assets/3d/pc/optiplex_7010_proxy.glb",
  "portable-pro": "assets/3d/pc/thinkpad_t480_proxy.glb",
  "aio-famille": "assets/3d/pc/pavilion_24_aio_proxy.glb",
  "tour-gamer": "assets/3d/pc/rog_strix_gt15_proxy.glb",
  "station-travail": "assets/3d/pc/hp_z2_g5_proxy.glb",
  "mini-pc": "assets/3d/pc/nuc_11_pro.glb",
};

const SOURCES_3D_COMPOSANTS = {
  "Carte mère": "assets/3d/composants/carte_mere.glb",
  "CPU": "assets/3d/composants/cpu.glb",
  "RAM": "assets/3d/composants/ram_ddr5.glb",
  "SSD": "assets/3d/composants/ssd_m2.glb",
  "Carte graphique": "assets/3d/composants/carte_graphique.glb",
  "Alimentation": "assets/3d/composants/alimentation.glb",
  "Ventilateur": "assets/3d/composants/ventilateur.glb",
  "Câbles": "assets/3d/composants/cables.glb",
  "Batterie": "assets/3d/composants/batterie_secours.glb",
  "Écran": "assets/3d/pc/pavilion_24_aio_proxy.glb",
  "Ventirad": "assets/3d/composants/ventirad.glb",
  "Disque dur": "assets/3d/composants/disque_dur.glb",
};

const LEGENDES_3D_COMPOSANTS = {
  "Carte mère": "Carte mère ATX générique, emplacements CPU/RAM/PCIe.",
  "CPU": "Processeur générique, socket et contacteurs visibles.",
  "RAM": "Barrette DDR5 générique, dissipateur et échelle réelle.",
  "SSD": "SSD M.2 2280 NVMe, double face.",
  "Carte graphique": "Carte graphique PCIe générique avec ventilateurs.",
  "Alimentation": "Bloc d'alimentation ATX générique.",
  "Ventilateur": "Ventilateur de boîtier 120 mm.",
  "Câbles": "Câble réseau générique (la nappe interne reste dessinée en SVG).",
  "Batterie": "Batterie externe utilisée comme proxy : pas une batterie de portable.",
  "Écran": "Moniteur utilisé comme proxy de dalle AIO.",
  "Ventirad": "Ventirad CPU à tours et caloducs.",
  "Disque dur": "Disque dur 3,5 pouces générique.",
};

const LEGENDES_3D_PC = {
  "tour-bureau": "Proxy tour bureau (Grab3D) — Dell OptiPlex 7010 non disponible gratuitement.",
  "portable-pro": "Proxy portable (Grab3D) — ThinkPad T480 exact payant.",
  "aio-famille": "Proxy moniteur (Grab3D) — AIO Pavilion 24 approché par un écran.",
  "tour-gamer": "Proxy tour gaming RGB (Grab3D) — ROG Strix GT15 exact introuvable.",
  "station-travail": "Proxy boîtier tour (Grab3D) — HP Z2 G5 exact payant/absent.",
  "mini-pc": "Intel NUC 11 Pro — modèle CAO officiel Intel/ASUS converti en GLB.",
};

const LEGENDES_3D_OUTILS = {
  tournevis: "Tournevis générique à manche bi-matière (modèle Poly Haven).",
  pince: "Pince universelle usée, mâchoires crantées.",
  air: "Aérosol avec paille, utilisé ici comme bombe à air comprimé.",
  pate: "Seringue avec aiguille : proxy de pâte thermique.",
  piece: "Barrette mémoire DDR5 générique servant de pièce de rechange.",
};

// Crédits affichés dans l'inspecteur 3D. Tous les fichiers sont locaux.
// Les licences CC0 ne demandent pas d'attribution, mais les auteurs sont cités ;
// le proxy Poly Pizza est en CC-BY 3.0 et exige cette attribution.
const CREDITS_3D = {
  "assets/3d/outils/tournevis/screwdrivers_02_1k.gltf": { auteur: "BKS", site: "Poly Haven", licence: "CC0", url: "https://polyhaven.com/a/screwdrivers_02" },
  "assets/3d/outils/pince/pliers_1k.gltf": { auteur: "PierreB3D", site: "Poly Haven", licence: "CC0", url: "https://polyhaven.com/a/pliers" },
  "assets/3d/outils/bombe_air/lubricant_spray_1k.gltf": { auteur: "James Ray Cock", site: "Poly Haven", licence: "CC0", url: "https://polyhaven.com/a/lubricant_spray" },
  "assets/3d/outils/pate_thermique.glb": { auteur: "Innerscene", site: "Innerscene", licence: "CC0", url: "https://www.innerscene.com/tools/library/3d-parts/syringe-with-needle-77b67fe1" },
  "assets/3d/composants/carte_mere.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/motherboard/" },
  "assets/3d/composants/cpu.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/cpu/" },
  "assets/3d/composants/ram_ddr5.glb": { auteur: "Innerscene", site: "Innerscene", licence: "CC0", url: "https://www.innerscene.com/tools/library/3d-parts/ddr5-ram-stick-376e4682" },
  "assets/3d/composants/ram_dimm.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/ram-stick/" },
  "assets/3d/composants/ssd_m2.glb": { auteur: "Innerscene", site: "Innerscene", licence: "CC0", url: "https://www.innerscene.com/tools/library/3d-parts/m-2-2280-nvme-ssd-double-sided-66eda476" },
  "assets/3d/composants/ssd_25.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/ssd/" },
  "assets/3d/composants/disque_dur.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/hard-drive/" },
  "assets/3d/composants/ventilateur.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/pc-fan-120mm" },
  "assets/3d/composants/ventirad.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/cpu-cooler/" },
  "assets/3d/composants/carte_graphique.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/graphics-card/" },
  "assets/3d/composants/alimentation.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/power-supply-unit/" },
  "assets/3d/composants/cables.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/ethernet-cable/" },
  "assets/3d/composants/batterie_secours.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/battery-bank/" },
  "assets/3d/pc/optiplex_7010_proxy.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/desktop-pc/" },
  "assets/3d/pc/thinkpad_t480_proxy.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/laptop/" },
  "assets/3d/pc/pavilion_24_aio_proxy.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/computer-monitor/" },
  "assets/3d/pc/rog_strix_gt15_proxy.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/gaming-pc/" },
  "assets/3d/pc/hp_z2_g5_proxy.glb": { auteur: "Grab3D", site: "Grab3D", licence: "CC0", url: "https://grab3d.com/models/electronics/pc-case/" },
  "assets/3d/pc/nuc_11_pro.glb": { auteur: "Intel / ASUS", site: "ASUS — plans mécaniques NUC", licence: "CAO officielle Intel/ASUS", url: "https://www.asus.com/support/faq/1052528" },
};

const vue3dEtat = { cible: "pc" };

function descripteur3D(cible) {
  const r = etat?.reparation;
  if (!r) return null;
  if (cible === "outil") {
    if (!r.outil) return null;
    const src = SOURCES_3D_OUTILS[r.outil];
    if (!src) return null;
    return {
      src,
      titre: OUTILS_INFO[r.outil]?.label || r.outil,
      legende: LEGENDES_3D_OUTILS[r.outil] || "",
    };
  }
  if (cible === "piece") {
    const nom = r.pieceVue3d || (r.cause === "Pâte thermique" ? "CPU" : r.cause) || "RAM";
    const src = SOURCES_3D_COMPOSANTS[nom];
    if (!src) return null;
    return {
      src,
      titre: nom,
      legende: LEGENDES_3D_COMPOSANTS[nom] || "",
    };
  }
  const modele = identifiantModele(r.commande);
  const src = SOURCES_3D_PC[modele];
  if (!src) return null;
  return {
    src,
    titre: MODELLES_PC[modele]?.label || modele,
    legende: LEGENDES_3D_PC[modele] || "",
  };
}

function cacherModelePc3D() {
  if (pc3dLayer) {
    pc3dLayer.classList.add("cache");
    // remettre le calque à la racine overlay pour ne pas le perdre au prochain render
    if (pc3dLayer.parentElement && pc3dLayer.parentElement !== overlay) {
      overlay.insertBefore(pc3dLayer, overlay.firstChild);
    }
  }
}

function positionnerModelePc3D() {
  if (!pc3dLayer || pc3dLayer.classList.contains("cache")) return;
  const slot = overlayContenu?.querySelector?.(".pc3d-slot");
  if (!slot) {
    cacherModelePc3D();
    return;
  }
  // Garder le modèle 3D DANS le slot (même contexte d'empilement que vis/bouton)
  if (pc3dLayer.parentElement !== slot) {
    slot.insertBefore(pc3dLayer, slot.firstChild);
  }
  pc3dLayer.style.position = "absolute";
  pc3dLayer.style.left = "0";
  pc3dLayer.style.top = "0";
  pc3dLayer.style.width = "100%";
  pc3dLayer.style.height = "100%";
  pc3dLayer.style.zIndex = "1";
  pc3dLayer.style.pointerEvents = "none";
  if (modele3dPc) {
    modele3dPc.style.pointerEvents = "none";
    modele3dPc.removeAttribute("camera-controls");
    const modele = etat?.reparation?.modele || identifiantModele(etat?.reparation?.commande);
    const groupe = groupeModelePc(modele);
    // PC portable : fermé et retourné (vue dessous) pour ouvrir par le bas.
    // Tours / autres : vue côté composants.
    if (groupe === "portables") {
      modele3dPc.setAttribute("camera-orbit", "0deg 160deg 92%");
      modele3dPc.setAttribute("field-of-view", "28deg");
      modele3dPc.setAttribute("camera-target", "auto auto auto");
      modele3dPc.style.transform = "rotate(180deg)";
      modele3dPc.style.transformOrigin = "50% 50%";
    } else {
      modele3dPc.setAttribute("camera-orbit", "90deg 76deg 96%");
      modele3dPc.setAttribute("field-of-view", "auto");
      modele3dPc.setAttribute("camera-target", "auto auto auto");
      modele3dPc.style.transform = "";
      modele3dPc.style.transformOrigin = "";
    }
  }
}

function placerModelePc3D(modele) {
  if (!pc3dLayer || !modele3dPc) return;
  const slot = overlayContenu?.querySelector?.(".pc3d-slot");
  if (!slot) {
    cacherModelePc3D();
    return;
  }
  pc3dLayer.classList.remove("cache");
  const src = SOURCES_3D_PC[modele];
  if (src && modele3dPc.getAttribute("src") !== src) {
    modele3dPc.setAttribute("src", src);
  }
  if (src) {
    pc3dLayer.classList.remove("echec");
  }
  // Forcer la bonne orientation selon le groupe (portable retourné / tour côté composants).
  positionnerModelePc3D();
  requestAnimationFrame(positionnerModelePc3D);
}


function actualiserVue3D() {
  if (!vue3d || !modele3d) return;
  const desc = descripteur3D(vue3dEtat.cible);
  const vide = document.getElementById("vue3d-vide");
  const titre = document.getElementById("vue3d-titre");
  const legende = document.getElementById("vue3d-legende");
  const credit = document.getElementById("vue3d-credit");

  if (titre && desc) titre.textContent = desc.titre;
  if (legende) legende.textContent = desc ? desc.legende : "";
  if (vide && vide.classList) {
    if (desc) vide.classList.add("cache");
    else vide.classList.remove("cache");
  }
  if (!desc) {
    if (typeof modele3d.removeAttribute === "function") modele3d.removeAttribute("src");
    if (credit) credit.textContent = "";
    return;
  }

  const infos = CREDITS_3D[desc.src];
  if (credit) {
    credit.innerHTML = infos
      ? `${infos.auteur} · <a href="${infos.url}" target="_blank" rel="noopener">${infos.site}</a> · ${infos.licence}`
      : "";
  }

  if (typeof modele3d.setAttribute === "function") {
    if (modele3d.getAttribute("src") !== desc.src) {
      modele3d.setAttribute("src", desc.src);
      modele3d.setAttribute("alt", `Modèle 3D : ${desc.titre}`);
    }
  }
}

function marquerOnglets3D() {
  if (!vue3d || typeof vue3d.querySelectorAll !== "function") return;
  vue3d.querySelectorAll("[data-vue3d]").forEach((bouton) => {
    const cible = bouton.dataset.vue3d;
    if (cible === "fermer") return;
    const actif = cible === vue3dEtat.cible;
    bouton.classList.toggle("actif", actif);
    bouton.setAttribute("aria-selected", actif ? "true" : "false");
  });
}

function ouvrirVue3D(cible) {
  if (!vue3d) return;
  vue3dEtat.cible = ["outil", "piece", "pc"].includes(cible) ? cible : "pc";
  if (vue3d.classList) vue3d.classList.remove("cache");
  marquerOnglets3D();
  actualiserVue3D();
}

function fermerVue3D() {
  if (vue3d?.classList) vue3d.classList.add("cache");
  if (modele3d && typeof modele3d.removeAttribute === "function") modele3d.removeAttribute("src");
}

// Contrôles visibles : recentrer la caméra, couper la rotation automatique et
// agrandir l'inspecteur. On reste tolérant si l'API model-viewer n'est pas prête.
function recentrerVue3D() {
  if (!modele3d) return;
  try {
    if (typeof modele3d.setAttribute === "function") {
      modele3d.setAttribute("camera-orbit", "auto auto auto");
      modele3d.setAttribute("camera-target", "auto auto auto");
    }
    if (typeof modele3d.removeAttribute === "function") modele3d.removeAttribute("field-of-view");
    if (typeof modele3d.resetTurntableRotation === "function") modele3d.resetTurntableRotation(0);
    if (typeof modele3d.jumpCameraToGoal === "function") modele3d.jumpCameraToGoal();
  } catch (_) {
    /* API indisponible : la vue reste utilisable à la souris. */
  }
}

function basculerRotationAuto() {
  if (!modele3d) return;
  let actif = false;
  if (typeof modele3d.toggleAttribute === "function") {
    actif = modele3d.toggleAttribute("auto-rotate");
  } else if (typeof modele3d.hasAttribute === "function") {
    actif = !modele3d.hasAttribute("auto-rotate");
    if (actif) modele3d.setAttribute?.("auto-rotate", "");
    else modele3d.removeAttribute?.("auto-rotate");
  }
  const bouton = vue3d?.querySelector?.('[data-vue3d-action="rotation"]');
  if (bouton) {
    bouton.setAttribute("aria-pressed", actif ? "true" : "false");
    bouton.textContent = actif ? "⏸ Rotation auto" : "▶ Rotation auto";
  }
}

function basculerAgrandissementVue3D() {
  if (!vue3d?.classList || typeof vue3d.classList.toggle !== "function") return;
  const avant = typeof vue3d.classList.contains === "function" && vue3d.classList.contains("agrandi");
  vue3d.classList.toggle("agrandi");
  const agrandi = typeof vue3d.classList.contains === "function" ? vue3d.classList.contains("agrandi") : !avant;
  const bouton = vue3d.querySelector?.('[data-vue3d-action="agrandir"]');
  if (bouton) {
    bouton.setAttribute("aria-pressed", agrandi ? "true" : "false");
    bouton.textContent = agrandi ? "⤡ Réduire" : "⛶ Agrandir";
  }
}

function synchroniserVue3D() {
  if (!vue3d || !vue3d.classList || vue3d.classList.contains("cache")) return;
  marquerOnglets3D();
  actualiserVue3D();
}

// Toutes les pièces présentes dans un PC, selon sa famille. La pièce en panne
// est mise en évidence dans le boîtier ouvert.
const COMPOSANTS_PAR_FAMILLE = {
  tour: ["Carte mère", "CPU", "RAM", "SSD", "Carte graphique", "Alimentation", "Ventilateur", "Câbles"],
  portable: ["Carte mère", "CPU", "RAM", "SSD", "Batterie", "Ventilateur", "Écran", "Câbles"],
  aio: ["Carte mère", "CPU", "RAM", "SSD", "Alimentation", "Ventilateur", "Écran", "Câbles"],
  mini: ["Carte mère", "CPU", "RAM", "SSD", "Alimentation", "Ventilateur", "Câbles"],
};

function reparationsEssentiellesManquantes(r) {
  const manquants = [];
  if (!r.ouvertureFaite) manquants.push("ouvrir");
  if (r.cause !== "Pâte thermique" && !(r.ancienneRetiree && r.pieceInstallee)) manquants.push("remplacer");
  if (["ventilateur", "pate"].includes(r.mission?.id) && !r.pateAppliquee) manquants.push("pâte thermique");
  if ((r.poussiereZones || []).some((z) => !z.nettoyee)) manquants.push("dépoussiérer");
  if (!r.fermetureFaite) manquants.push("refermer");
  if ((r.visRemises?.length || 0) < 4) manquants.push("revisser");
  if (!r.rebranchementFait) manquants.push("rebrancher");
  return manquants;
}

function composantsPourModele(modele, piece) {
  const famille = MODELLES_PC[modele]?.famille || "tour";
  const noms = [...(COMPOSANTS_PAR_FAMILLE[famille] || COMPOSANTS_PAR_FAMILLE.tour)];
  const cible = piece === "Pâte thermique" ? "CPU" : piece;
  if (cible && !noms.includes(cible)) noms.push(cible);
  return noms.map((nom) => {
    const defectueux = nom === cible;
    return { nom, etat: defectueux ? "defectueux" : "ok", defectueux, retire: false, remplace: false };
  });
}

function estTournevis(cle) {
  return typeof cle === "string" && cle.startsWith("tournevis");
}

function outilPourPiece(piece) {
  if (piece === "Pâte thermique") return "pate";
  if (piece === "RAM" || piece === "Câbles") return "pince";
  if (["SSD", "Alimentation", "Carte graphique", "Ventilateur"].includes(piece)) return "tournevis";
  return "pince";
}

// Gestes possibles sur le poste, utilisables dans n'importe quel ordre.
const GESTES_REPARATION = {
  power: { label: "Bouton power", outil: null, icone: "interrupteur" },
  cable: { label: "Câble secteur", outil: null, icone: "cable" },
  sauvegarde: { label: "Clé USB", outil: null, icone: "sauvegarde_usb" },
  test: { label: "Écran test", outil: null, icone: "verifier" },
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
      <linearGradient id="${id}-manche" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${clair}"/><stop offset="0.5" stop-color="${manche}"/><stop offset="1" stop-color="#1b2530"/>
      </linearGradient>
      <linearGradient id="${id}-tige" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f4f7fa"/><stop offset="0.45" stop-color="#c9d3df"/><stop offset="1" stop-color="#7f93a6"/>
      </linearGradient>
    </defs>
    <ellipse cx="12" cy="24" rx="11" ry="7" fill="url(#${id}-manche)" stroke="#10151c" stroke-width="0.8"/>
    <path d="M5 20c4-3 10-3 14 0" stroke="rgba(255,255,255,0.25)" stroke-width="1.2" fill="none"/>
    ${[6,9,12,15,18].map(x=>`<path d="M${x} 17.5v13" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>`).join('')}
    <rect x="20" y="20.5" width="18" height="7" rx="2" fill="url(#${id}-tige)" stroke="#7f93a6" stroke-width="0.6"/>
    <rect x="21" y="22" width="15" height="1.2" fill="rgba(255,255,255,0.45)"/>
    <rect x="35" y="21.8" width="4" height="4.4" rx="1" fill="#7ee787" opacity="0.85"/>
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
  const sprite = SPRITES_OUTILS[cle];
  if (sprite) {
    const label = OUTILS_INFO[cle]?.label || cle;
    return `<img src="${sprite}" alt="${label}" class="sprite-outil modele-2d" draggable="false" style="width:100%;height:100%;object-fit:contain;pointer-events:none;display:block;filter:drop-shadow(0 6px 6px rgba(0,0,0,.45));">`;
  }
  const src = SOURCES_3D_OUTILS[cle];
  if (!src) {
    // Fallback 2D visible pour les gestes/icônes sans modèle 3D dédié.
    const fallback = {
      cable: `<svg viewBox="0 0 48 48" class="modele-2d" aria-hidden="true"><path d="M10 10c8 0 8 28 16 28h12" fill="none" stroke="#111" stroke-width="6" stroke-linecap="round"/><path d="M10 10c8 0 8 28 16 28h12" fill="none" stroke="#7ee787" stroke-width="3" stroke-linecap="round"/><rect x="34" y="33" width="8" height="10" rx="2" fill="#dfe8f1" stroke="#8d9bab"/><path d="M36 36h1.5M40.5 36H42" stroke="#8d9bab"/></svg>`,
      sauvegarde_usb: `<svg viewBox="0 0 48 48" class="modele-2d" aria-hidden="true"><rect x="14" y="10" width="20" height="28" rx="3" fill="#2f7df6" stroke="#d7e8ff"/><rect x="17" y="6" width="14" height="8" rx="1.5" fill="#cfd8e3" stroke="#8d9bab"/><path d="M20 8.5h2M26 8.5h2" stroke="#607080" stroke-width="1.5"/><path d="M24 18v10m-4-4 4 4 4-4" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
      verifier: `<svg viewBox="0 0 48 48" class="modele-2d" aria-hidden="true"><rect x="6" y="8" width="36" height="26" rx="2" fill="#1f2a36" stroke="#8d9bab"/><rect x="9" y="11" width="30" height="18" rx="1" fill="#163a2a"/><path d="M12 25l6-5 5 4 7-8 6 5" fill="none" stroke="#7ee787" stroke-width="2"/><rect x="20" y="34" width="8" height="4" fill="#8d9bab"/><rect x="14" y="38" width="20" height="2" rx="1" fill="#8d9bab"/></svg>`,
      interrupteur: `<svg viewBox="0 0 48 48" class="modele-2d" aria-hidden="true"><circle cx="24" cy="24" r="14" fill="#2b3948" stroke="#dfe8f1" stroke-width="2"/><path d="M24 16v8" stroke="#7ee787" stroke-width="2.5" stroke-linecap="round"/><path d="M18 20a8 8 0 1 0 12 0" fill="none" stroke="#7ee787" stroke-width="2.2" stroke-linecap="round"/></svg>`,
      test: `<svg viewBox="0 0 48 48" class="modele-2d" aria-hidden="true"><rect x="6" y="8" width="36" height="26" rx="2" fill="#1f2a36" stroke="#8d9bab"/><rect x="9" y="11" width="30" height="18" rx="1" fill="#163a2a"/><path d="M12 25l6-5 5 4 7-8 6 5" fill="none" stroke="#7ee787" stroke-width="2"/><rect x="20" y="34" width="8" height="4" fill="#8d9bab"/><rect x="14" y="38" width="20" height="2" rx="1" fill="#8d9bab"/></svg>`,
    };
    return fallback[cle] || `<svg viewBox="0 0 48 48" class="modele-2d" aria-hidden="true"><rect x="8" y="8" width="32" height="32" rx="6" fill="#2b3948" stroke="#9db4cc"/><text x="24" y="29" text-anchor="middle" font-size="18" fill="#ffd166">?</text></svg>`;
  }
  // Framing safe par outil (évite les modèles invisibles / trop zoomés).
  const cadrage = {
    tournevis: "0deg 75deg 85%",
    pince: "0deg 75deg 90%",
    air: "0deg 75deg 90%",
    pate: "0deg 75deg 95%",
    piece: "0deg 75deg 85%",
    cable: "0deg 75deg 90%",
    test: "0deg 70deg 95%",
    sauvegarde: "0deg 75deg 95%",
  };
  const orbit = cadrage[cle] || "0deg 75deg 90%";
  return `<model-viewer
    src="${src}"
    alt="Outil : ${cle}"
    interaction-prompt="none"
    camera-orbit="${orbit}"
    field-of-view="30deg"
    loading="eager"
    reveal="auto"
    style="width:100%;height:100%;--poster-color:transparent;background:transparent;pointer-events:none;display:block;"
  ></model-viewer>`;
}

function svgPiece(type, modele) {
  const famille = modele ? (MODELLES_PC[modele]?.famille || "tour") : "";
  const compact = famille === "portable" || famille === "aio" || famille === "mini";

  // Les portables, tout-en-un et mini-PC utilisent de la RAM SO-DIMM et du M.2,
  // pas les barrettes DIMM et le SSD 2,5" d'une tour.
  if (type === "RAM") {
    if (compact) {
      return modele2d(`
        <defs><linearGradient id="ram-so-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f8a5f"/><stop offset="1" stop-color="#0f5a3a"/></linearGradient></defs>
        <rect x="4" y="16" width="40" height="15" rx="1" fill="url(#ram-so-pcb)" stroke="#0a3d28"/>
        <g fill="#1a2330">
          <rect x="6" y="18.5" width="8" height="8" rx="0.6"/>
          <rect x="15" y="18.5" width="8" height="8" rx="0.6"/>
          <rect x="24" y="18.5" width="8" height="8" rx="0.6"/>
          <rect x="33" y="18.5" width="6" height="8" rx="0.6"/>
        </g>
        <g fill="#dfe8f1" opacity="0.8">
          <rect x="6.8" y="19.3" width="6.4" height="6.4" rx="0.4"/>
          <rect x="15.8" y="19.3" width="6.4" height="6.4" rx="0.4"/>
          <rect x="24.8" y="19.3" width="6.4" height="6.4" rx="0.4"/>
          <rect x="33.7" y="19.3" width="4.6" height="6.4" rx="0.4"/>
        </g>
        <rect x="38.5" y="16" width="1.8" height="15" fill="#0a3d28"/>
        <g fill="#d4af37">${Array.from({ length: 19 }, (_, i) => `<rect x="${5 + i * 2}" y="31" width="1.1" height="3.2" rx="0.2"/>`).join("")}</g>
        <text x="7" y="28.2" font-size="3.2" fill="#b8ffc9" font-family="sans-serif">8GB SO-DIMM</text>
        <path d="M5 20h4M21 17.5h3" stroke="#7ee787" stroke-width="0.4" opacity="0.7"/>
      `, "piece-modele");
    }
    if (modele === "tour-gamer" || modele === "station-travail") {
      const accent = modele === "tour-gamer" ? "#ff6b9d" : "#ffd166";
      return modele2d(`
        <rect x="2" y="12" width="44" height="22" rx="1.5" fill="#1a2330" stroke="#5c6773"/>
        <g stroke="#34495e" stroke-width="0.5">
          ${[4, 7, 10, 13, 16, 19, 25, 28, 31, 34, 37, 40, 43].map((x) => `<path d="M${x} 14v12"/>`).join("")}
        </g>
        <rect x="22.5" y="12" width="2" height="22" fill="#0f151c"/>
        <rect x="3" y="15" width="18" height="7" rx="0.8" fill="#0d1218" opacity="0.85"/>
        <text x="5" y="20" font-size="4" fill="${accent}" font-family="sans-serif" font-weight="bold">DDR4</text>
        <text x="27" y="20" font-size="3.4" fill="#c9d3df" font-family="sans-serif">16GB</text>
        <rect x="3" y="26" width="18" height="2.4" rx="1" fill="${accent}" opacity="0.7"/>
        <g fill="#d4af37">${Array.from({ length: 20 }, (_, i) => `<rect x="${3 + i * 2.1}" y="34" width="1.1" height="3.4" rx="0.2"/>`).join("")}</g>
        <rect x="22.6" y="34" width="1.8" height="3.4" fill="#0a3d28"/>
      `, "piece-modele");
    }
  }

  if (type === "SSD" && (compact || modele === "tour-gamer")) {
    return modele2d(`
      <defs><linearGradient id="ssd-m2-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f8a5f"/><stop offset="1" stop-color="#0f5a3a"/></linearGradient></defs>
      <rect x="3" y="18" width="39" height="12" rx="1" fill="url(#ssd-m2-pcb)" stroke="#0a3d28"/>
      <rect x="5" y="20" width="18" height="8" rx="0.8" fill="#263744" stroke="#5c6773" stroke-width="0.5"/>
      <rect x="8" y="22" width="12" height="4" rx="0.4" fill="#1a2330"/>
      <g fill="#1a2330" stroke="#5c6773" stroke-width="0.3">
        <rect x="25" y="20" width="6" height="8" rx="0.5"/>
        <rect x="32" y="20" width="6" height="8" rx="0.5"/>
      </g>
      <circle cx="6.5" cy="27" r="1.4" fill="#0a3d28" stroke="#7ee787" stroke-width="0.5"/>
      <rect x="41" y="20.5" width="4" height="7" rx="0.5" fill="#d4af37" stroke="#8a6a2b" stroke-width="0.3"/>
      <path d="M42 22.5h2M42 25.5h2" stroke="#8a6a2b" stroke-width="0.4"/>
      <text x="25" y="27" font-size="3.2" fill="#9adfb0" font-family="sans-serif">NVMe</text>
    `, "piece-modele");
  }

  if (type === "Ventilateur" && compact) {
    return modele2d(`
      <rect x="5" y="6" width="38" height="36" rx="4" fill="#2f3e50" stroke="#5c6773" stroke-width="1.4"/>
      <path d="M10 34 C6 26 10 14 20 10 C30 6 38 12 39 22 L34 26 C34 18 28 14 21 17 C14 20 13 28 18 33 Z" fill="#263744" stroke="#4a5563"/>
      <circle cx="24" cy="23" r="8" fill="#1f2933" stroke="#4a5563"/>
      <g fill="#b8c7d9">
        ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => `<path d="M24 23 L24 15 A8 8 0 0 1 29 16 Z" transform="rotate(${a} 24 23)" opacity="0.8"/>`).join("")}
      </g>
      <circle cx="24" cy="23" r="3.4" fill="#34495e" stroke="#9db4cc"/>
      <circle cx="24" cy="23" r="1.2" fill="#dfe8f1"/>
      <path d="M34 34h7v5h-7z" fill="#1a2330" stroke="#5c6773" stroke-width="0.5"/>
      ${[[9, 9], [39, 9], [9, 39], [39, 39]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#8d9bab" stroke="#5c6773"/>`).join("")}
    `, "piece-modele");
  }

  if (type === "Ventilateur" && modele === "tour-gamer") {
    return modele2d(`
      <rect x="4" y="4" width="40" height="40" rx="4" fill="#1b2530" stroke="#ff6b9d" stroke-width="1.4"/>
      <circle cx="24" cy="24" r="16" fill="none" stroke="#ff6b9d" stroke-width="2" opacity="0.9"/>
      <circle cx="24" cy="24" r="13" fill="#1f2933"/>
      <g fill="#ff9ec4" opacity="0.85">
        ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M24 24 C20 18 20 12 24 10 C28 12 28 18 24 24 Z" transform="rotate(${a} 24 24)"/>`).join("")}
      </g>
      <circle cx="24" cy="24" r="5" fill="#2b3745" stroke="#dfe8f1"/>
      <circle cx="24" cy="24" r="1.6" fill="#ff6b9d"/>
      ${[[8, 8], [40, 8], [8, 40], [40, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#8d9bab" stroke="#5c6773"/>`).join("")}
    `, "piece-modele");
  }

  if (type === "Alimentation" && modele === "tour-gamer") {
    return modele2d(`
      <rect x="3" y="8" width="42" height="32" rx="2" fill="#151d26" stroke="#ff6b9d" stroke-width="1"/>
      <rect x="5" y="10" width="21" height="21" rx="1" fill="#0d1218" stroke="#40546a" stroke-width="0.5"/>
      <circle cx="15.5" cy="20.5" r="7.5" fill="#1a2330" stroke="#5c6773"/>
      <path d="M15.5 14v13M9 20.5h13M11 16l9 9M20 16l-9 9" stroke="#4a5563" stroke-width="0.9"/>
      <circle cx="15.5" cy="20.5" r="2.2" fill="#34495e"/>
      <rect x="29" y="10" width="14" height="9" rx="1" fill="#263744" stroke="#5c6773" stroke-width="0.5"/>
      <g fill="#0f151c">
        ${[12, 14.5, 17].map((y) => `<rect x="31" y="${y}" width="10" height="1.6" rx="0.3"/>`).join("")}
      </g>
      <rect x="29" y="22" width="14" height="5" rx="0.8" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <g fill="#ff6b9d" opacity="0.85">
        <rect x="31" y="23.2" width="2" height="2.6" rx="0.3"/>
        <rect x="35" y="23.2" width="2" height="2.6" rx="0.3"/>
        <rect x="39" y="23.2" width="2" height="2.6" rx="0.3"/>
      </g>
      <rect x="6" y="34" width="36" height="3" rx="1" fill="#ff6b9d" opacity="0.8"/>
      <text x="7" y="37.4" font-size="2.8" fill="#0d1218" font-family="sans-serif" font-weight="bold">ROG 750W</text>
    `, "piece-modele");
  }

  if (type === "Alimentation" && modele === "station-travail") {
    return modele2d(`
      <rect x="3" y="8" width="42" height="32" rx="2" fill="#4a5563" stroke="#8d9bab" stroke-width="1"/>
      <rect x="5" y="10" width="22" height="22" rx="1" fill="#263744" stroke="#5c6773" stroke-width="0.5"/>
      <circle cx="16" cy="21" r="8" fill="#1a2330" stroke="#5c6773"/>
      <path d="M16 13v16M8 21h16M10.5 15.5l11 11M21.5 15.5l-11 11" stroke="#4a5563" stroke-width="1"/>
      <circle cx="16" cy="21" r="2.4" fill="#34495e"/>
      <rect x="30" y="11" width="12" height="7" rx="0.8" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <text x="31" y="16" font-size="3" fill="#ffd166" font-family="sans-serif" font-weight="bold">HP</text>
      <g fill="#ffd166">${[12, 14.5, 17, 19.5].map((y) => `<rect x="30" y="${y}" width="12" height="1.3" rx="0.3"/>`).join("")}</g>
      <g stroke="#10151c" stroke-width="2" fill="none" stroke-linecap="round">
        <path d="M6 34 C14 32 18 38 26 35"/>
        <path d="M6 37 C15 35 19 40 28 37"/>
      </g>
      <path d="M26 34h14v5H26z" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
    `, "piece-modele");
  }

  if (type === "Carte graphique" && modele === "tour-gamer") {
    return modele2d(`
      <rect x="1" y="12" width="41" height="24" rx="2" fill="#151d26" stroke="#ff6b9d" stroke-width="0.8"/>
      <g fill="none" stroke="#ff6b9d" stroke-width="1.1">
        ${[10, 24, 38].map((x) => `<circle cx="${x}" cy="23" r="5.6"/>`).join("")}
      </g>
      <g fill="#263744" stroke="#4a5563" stroke-width="0.4">
        ${[10, 24, 38].map((x) => `<circle cx="${x}" cy="23" r="4.4"/>`).join("")}
      </g>
      <g stroke="#b8c7d9" stroke-width="0.5">
        ${[10, 24, 38].map((x) => `<path d="M${x} 18v10M${x - 5} 23h10M${x - 3.5} 19.5l7 7M${x + 3.5} 19.5l-7 7"/>`).join("")}
      </g>
      <rect x="3" y="31" width="37" height="2.2" rx="1" fill="#ff6b9d" opacity="0.85"/>
      <text x="4" y="30" font-size="3.4" fill="#ff6b9d" font-family="sans-serif" font-weight="bold">ROG STRIX</text>
      <rect x="41" y="10" width="6" height="28" rx="1" fill="#9db4cc" stroke="#7f93a6"/>
      ${[13, 18, 23, 28, 33].map((y) => `<rect x="42.5" y="${y}" width="3" height="2.5" rx="0.3" fill="#5c6773"/>`).join("")}
      <g fill="#d4af37">${Array.from({ length: 14 }, (_, i) => `<rect x="${4 + i * 2.4}" y="36" width="1.2" height="4" rx="0.2"/>`).join("")}</g>
    `, "piece-modele");
  }

  if (type === "Carte graphique" && modele === "station-travail") {
    return modele2d(`
      <rect x="1" y="12" width="40" height="22" rx="1.5" fill="#263744" stroke="#5c6773" stroke-width="0.8"/>
      <rect x="4" y="14" width="30" height="18" rx="1" fill="#1f2933" stroke="#4a5563" stroke-width="0.5"/>
      <circle cx="12" cy="23" r="6.5" fill="#1a2330" stroke="#5c6773"/>
      <g fill="#b8c7d9" opacity="0.75">
        ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M12 23 C9 18 9 15 12 14 C15 15 15 18 12 23 Z" transform="rotate(${a} 12 23)"/>`).join("")}
      </g>
      <circle cx="12" cy="23" r="2.4" fill="#34495e" stroke="#9db4cc"/>
      <text x="23" y="21" font-size="3.4" fill="#ffd166" font-family="sans-serif" font-weight="bold">QUADRO</text>
      <text x="23" y="25" font-size="2.8" fill="#c9d3df" font-family="sans-serif">PRO</text>
      <rect x="23" y="27" width="10" height="3" rx="0.5" fill="#ffd166" opacity="0.55"/>
      <rect x="41" y="10" width="6" height="26" rx="1" fill="#9db4cc" stroke="#7f93a6"/>
      ${[13, 18, 23, 28].map((y) => `<rect x="42.5" y="${y}" width="3" height="2.5" rx="0.3" fill="#5c6773"/>`).join("")}
      <g fill="#d4af37">${Array.from({ length: 10 }, (_, i) => `<rect x="${4 + i * 2.4}" y="34" width="1.2" height="4" rx="0.2"/>`).join("")}</g>
    `, "piece-modele");
  }

  const formes = {
    RAM: `
      <defs><linearGradient id="ram-pcb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f8a5f"/><stop offset="1" stop-color="#0f5a3a"/></linearGradient></defs>
      <rect x="2" y="13" width="44" height="20" rx="1.5" fill="url(#ram-pcb)" stroke="#0a3d28"/>
      <g fill="#1a2330">${[5,12,19,26,33].map(x=>`<rect x="${x}" y="8" width="7" height="6" rx="0.8"/>`).join('')}</g>
      <g fill="#dfe8f1">${[5.5,12.5,19.5,26.5,33.5].map(x=>`<rect x="${x}" y="9" width="6" height="4" rx="0.5"/>`).join('')}</g>
      <rect x="22" y="13" width="3" height="20" fill="#0a3d28"/>
      <rect x="3" y="17" width="18" height="12" rx="1" fill="#145246" stroke="#0a3d28"/>
      <text x="5" y="24" font-size="4.5" fill="#7ee787" font-family="sans-serif">DDR4</text>
      <text x="5" y="28" font-size="3" fill="#9adfb0" font-family="sans-serif">8GB</text>
      <g fill="#d4af37">${Array.from({length:20},(_,i)=>`<rect x="${3+i*2.1}" y="33" width="1.2" height="4" rx="0.2"/>`).join('')}</g>
      <rect x="22.5" y="33" width="2" height="4" fill="#0a3d28"/>
      <path d="M4 16h16M4 30h16" stroke="#7ee787" stroke-width="0.5" opacity="0.6"/>
    `,
    SSD: `
      <defs><linearGradient id="ssd-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b7c8f"/><stop offset="1" stop-color="#3a4652"/></linearGradient></defs>
      <rect x="3" y="9" width="42" height="30" rx="2" fill="url(#ssd-body)" stroke="#2b3745"/>
      <rect x="5" y="11" width="38" height="26" rx="1.5" fill="#2f3e50"/>
      <rect x="7" y="13" width="12" height="8" rx="1" fill="#1a2330" stroke="#4a5563"/>
      <rect x="21" y="13" width="10" height="8" rx="1" fill="#1a2330" stroke="#4a5563"/>
      <rect x="7" y="23" width="24" height="12" rx="1" fill="#1a2330" stroke="#4a5563"/>
      <text x="10" y="30" font-size="4.5" fill="#9db4cc" font-family="sans-serif">SATA SSD</text>
      <rect x="33" y="13" width="8" height="22" rx="1" fill="#c9d3df" stroke="#8d9bab"/>
      <g fill="#7f93a6">${[15,18,21,24,27,30].map(y=>`<rect x="34.5" y="${y}" width="5" height="1.2" rx="0.3"/>`).join('')}</g>
      <circle cx="37" cy="33" r="0.8" fill="#8d9bab"/>
    `,
    Ventilateur: `
      <defs><radialGradient id="fan-hub"><stop offset="0" stop-color="#7f93a6"/><stop offset="1" stop-color="#2b3745"/></radialGradient></defs>
      <rect x="4" y="4" width="40" height="40" rx="4" fill="#2f3e50" stroke="#5c6773" stroke-width="1.5"/>
      <rect x="6" y="6" width="36" height="36" rx="3" fill="#263744"/>
      <circle cx="24" cy="24" r="15" fill="none" stroke="#4a5563" stroke-width="2"/>
      <circle cx="24" cy="24" r="14" fill="#1f2933"/>
      <g fill="#b8c7d9">
        <path d="M24 10c2.5 0 4 3 2 7l-2 3 3 1c4 1 7 0 7-2 3 5-2 11-8 8l-2-2-1 3c-1 4 0 7 2 7-5 3-11-2-8-8l2-2-3-1c-4-1-7 0-7 2-3-5 2-11 8-8l2 2 1-3c1-4 0-7 2-7z"/>
      </g>
      <circle cx="24" cy="24" r="5" fill="url(#fan-hub)" stroke="#9db4cc"/>
      <circle cx="24" cy="24" r="1.8" fill="#dfe8f1"/>
      ${[[8,8],[40,8],[8,40],[40,40]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8" fill="#8d9bab" stroke="#5c6773"/>`).join('')}
    `,
    Alimentation: `
      <defs><linearGradient id="psu-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8d9bab"/><stop offset="1" stop-color="#4a5563"/></linearGradient></defs>
      <rect x="3" y="7" width="42" height="34" rx="3" fill="url(#psu-body)" stroke="#2b3745"/>
      <rect x="5" y="9" width="26" height="26" rx="2" fill="#2b3745"/>
      <circle cx="18" cy="22" r="9" fill="#1a2330" stroke="#5c6773"/>
      <path d="M18 13v18M9 22h18M11.5 15.5l13 13M24.5 15.5l-13 13" stroke="#4a5563" stroke-width="1.2"/>
      <circle cx="18" cy="22" r="2.5" fill="#34495e"/>
      <rect x="33" y="10" width="10" height="9" rx="1" fill="#1a2330" stroke="#5c6773"/>
      <rect x="35" y="12" width="6" height="5" fill="#10151c"/>
      <rect x="33" y="22" width="10" height="2" rx="1" fill="#ffd166"/>
      <rect x="33" y="26" width="10" height="2" rx="1" fill="#ffd166"/>
      <rect x="33" y="30" width="10" height="2" rx="1" fill="#ffd166"/>
      <path d="M36 35h4M38 33v4" stroke="#7ee787" stroke-width="1.5"/>
    `,
    "Carte graphique": `
      <defs><linearGradient id="gpu-body" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a4652"/><stop offset="1" stop-color="#5c6773"/></linearGradient></defs>
      <rect x="1" y="12" width="40" height="22" rx="2" fill="url(#gpu-body)" stroke="#1b2530"/>
      <rect x="41" y="10" width="6" height="26" rx="1" fill="#9db4cc" stroke="#7f93a6"/>
      ${[13,18,23,28,33].map(y=>`<rect x="42.5" y="${y}" width="3" height="2.5" rx="0.3" fill="#5c6773"/>`).join('')}
      <circle cx="12" cy="23" r="7.5" fill="#1a2330" stroke="#5c6773"/>
      <circle cx="12" cy="23" r="5.5" fill="#263744"/>
      <path d="M12 16v14M5 23h14M7 18l10 10M17 18l-10 10" stroke="#7ee787" stroke-width="1.1"/>
      <circle cx="28" cy="23" r="5.5" fill="#1a2330" stroke="#5c6773"/>
      <circle cx="28" cy="23" r="3.8" fill="#263744"/>
      <path d="M28 18v10M23 23h10M24.5 19.5l7 7M31.5 19.5l-7 7" stroke="#7ee787" stroke-width="1"/>
      <rect x="4" y="34" width="32" height="2" fill="#1b2530"/>
      <g fill="#d4af37">${Array.from({length:12},(_,i)=>`<rect x="${5+i*2.5}" y="36" width="1.2" height="4" rx="0.2"/>`).join('')}</g>
    `,
    "Câbles": `
      <path d="M5 35 C10 10 18 40 26 15 C30 2 38 10 43 12" stroke="#d94f3d" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M6 38 C14 20 22 44 30 24 C34 14 38 18 43 20" stroke="#1b2530" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <path d="M4 30 C12 22 20 34 28 26 C33 20 37 22 42 28" stroke="#f0c04a" stroke-width="2.8" fill="none" stroke-linecap="round"/>
      <rect x="39" y="8" width="7" height="8" rx="1.5" fill="#dfe8f1" stroke="#8d9bab"/>
      <rect x="40.5" y="5.5" width="1.5" height="3" fill="#8d9bab"/><rect x="43.5" y="5.5" width="1.5" height="3" fill="#8d9bab"/>
      <rect x="39" y="24" width="7" height="6" rx="1" fill="#dfe8f1" stroke="#8d9bab"/>
    `,
    "Carte mère": `
      <rect x="3" y="4" width="42" height="40" rx="2" fill="#1e6b50" stroke="#0f3d33"/>
      <path d="M5 8h38M5 40h38M7 6v36M41 6v36" stroke="#2a8a68" stroke-width="0.5" opacity="0.5"/>
      <rect x="7" y="8" width="14" height="14" rx="1" fill="#2b3745" stroke="#8d9bab"/>
      <rect x="9" y="10" width="10" height="10" rx="0.5" fill="#34495e"/>
      <rect x="25" y="8" width="16" height="4" rx="0.5" fill="#145246" stroke="#7ee787"/>
      <rect x="25" y="14" width="16" height="4" rx="0.5" fill="#145246" stroke="#7ee787"/>
      ${[9,11,13,15,17,19].map(y=>`<rect x="26" y="${y}" width="14" height="0.8" fill="#0f3d33"/>`).join('')}
      <rect x="25" y="22" width="16" height="10" rx="1" fill="#263744" stroke="#5c6773"/>
      <circle cx="12" cy="30" r="4" fill="#263744" stroke="#ffd166"/>
      <circle cx="12" cy="30" r="2" fill="#34495e"/>
      <path d="M6 38h36" stroke="#d4af37" stroke-width="1.5"/>
      ${[10,16,22,28,34].map(x=>`<rect x="${x}" y="36" width="2" height="5" fill="#d4af37"/>`).join('')}
    `,
    CPU: `
      <defs><linearGradient id="cpu-ihs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe8f1"/><stop offset="1" stop-color="#9db4cc"/></linearGradient></defs>
      <rect x="7" y="7" width="34" height="34" rx="2" fill="#2b3745" stroke="#5c6773"/>
      <rect x="10" y="10" width="28" height="28" rx="2" fill="url(#cpu-ihs)" stroke="#7f93a6"/>
      <rect x="14" y="14" width="20" height="20" rx="1" fill="#e8eef5"/>
      <text x="24" y="26" font-size="6" text-anchor="middle" fill="#34495e" font-family="sans-serif" font-weight="bold">CPU</text>
      <g fill="#d4af37">${Array.from({length:10},(_,i)=>`<rect x="${9+i*3}" y="41" width="1.5" height="3"/><rect x="${9+i*3}" y="4" width="1.5" height="3"/><rect x="4" y="${9+i*3}" width="3" height="1.5"/><rect x="41" y="${9+i*3}" width="3" height="1.5"/>`).join('')}</g>
    `,
    Batterie: `
      <rect x="4" y="10" width="40" height="28" rx="3" fill="#2f3e50" stroke="#5c6773"/>
      <rect x="6" y="12" width="36" height="24" rx="2" fill="#263744"/>
      ${[8,14,20,26,32].map(x=>`<rect x="${x}" y="14" width="4" height="20" rx="1" fill="#34495e" stroke="#4a5563"/>`).join('')}
      <rect x="10" y="18" width="28" height="8" rx="1" fill="#1a2330" opacity="0.6"/>
      <text x="24" y="24" font-size="5" text-anchor="middle" fill="#ffd166" font-family="sans-serif">Li-ion</text>
    `,
    "Pâte thermique": `
      <defs><linearGradient id="tube-pate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset="1" stop-color="#b8c7d9"/></linearGradient></defs>
      <rect x="16" y="3" width="16" height="5" rx="1.5" fill="#5c6773"/>
      <rect x="15" y="7" width="18" height="30" rx="3" fill="url(#tube-pate)" stroke="#7f93a6"/>
      <rect x="17" y="20" width="14" height="12" rx="1" fill="#d94f3d"/>
      <text x="24" y="28" font-size="4" text-anchor="middle" fill="#fff" font-family="sans-serif">THERMAL</text>
      <path d="M20 37h8l-1.5 5h-5z" fill="#c9d3df" stroke="#8d9bab"/>
    `,
    "Écran": `
      <rect x="3" y="5" width="42" height="32" rx="2" fill="#2b3745" stroke="#5c6773"/>
      <rect x="5" y="7" width="38" height="26" rx="1" fill="#4f9ed6"/>
      <path d="M8 29l8-9 6 6 5-5 8 8z" fill="#2f6ea5" opacity="0.7"/>
      <rect x="21" y="37" width="6" height="4" fill="#8d9bab"/>
      <rect x="14" y="41" width="20" height="3" rx="1.5" fill="#b8c7d9"/>
    `,
  };
  return modele2d(formes[type] || formes["Carte mère"], "piece-modele");
}

// Carte mère vue de dessus, propre au modèle : le fond du châssis n'est plus un
// PCB générique répété d'une machine à l'autre.
function svgCarteMere(modele, famille) {
  const f = famille || MODELLES_PC[modele]?.famille || "tour";
  const id = `cm-${(modele || f).replace(/[^a-z0-9-]/g, "")}`;
  const defs = `
    <defs>
      <pattern id="${id}-vias" width="4" height="4" patternUnits="userSpaceOnUse">
        <circle cx="1" cy="1" r="0.28" fill="#07281d"/>
        <circle cx="3.1" cy="2.7" r="0.2" fill="#07281d" opacity="0.75"/>
      </pattern>
    </defs>`;
  let board = "";

  if (modele === "tour-gamer") { // ASUS ROG Strix GT15
    board = `
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="#12161d" stroke="#2b3745"/>
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="url(#${id}-vias)" opacity="0.7"/>
      <g stroke="#ff6b9d" stroke-width="0.28" fill="none" opacity="0.55">
        <path d="M2 26h10v6h12M2 30h8v8h10M30 4v8h10M12 42h14v-6"/>
      </g>
      <g fill="#1a1118" stroke="#ff6b9d" stroke-width="0.3">
        <rect x="3" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="6.6" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="10.2" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="13.8" y="4" width="2.6" height="19" rx="0.4"/>
      </g>
      <g fill="#ff6b9d"><rect x="3" y="22.5" width="13.4" height="0.8"/><rect x="3" y="3.4" width="13.4" height="0.8"/></g>
      <rect x="19" y="4" width="12" height="14" rx="1" fill="#0d1218" stroke="#8d9bab" stroke-width="0.5"/>
      <rect x="20.5" y="5.5" width="9" height="11" rx="0.5" fill="#34495e"/>
      <path d="M22 5.5v11M25 5.5v11M28 5.5v11" stroke="#5c6773" stroke-width="0.25"/>
      <g fill="#263744" stroke="#5c6773" stroke-width="0.2">
        <rect x="19" y="19" width="3" height="1.6"/><rect x="23" y="19" width="3" height="1.6"/>
        <rect x="27" y="19" width="3" height="1.6"/>
      </g>
      <rect x="33" y="4" width="11" height="12" rx="1" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <g fill="none" stroke="#ff6b9d" stroke-width="0.6">
        <path d="M38.5 6.5l3 3.5-3 3.5-3-3.5z"/>
        <circle cx="38.5" cy="10" r="1" fill="#ff6b9d" stroke="none"/>
      </g>
      <rect x="33" y="18" width="11" height="4" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <rect x="13" y="27" width="34" height="4" rx="0.6" fill="#0d1218" stroke="#c9d3df" stroke-width="0.4"/>
      <rect x="13" y="33" width="24" height="3.4" rx="0.5" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="13" y="38" width="34" height="3.4" rx="0.5" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="16" y="22.5" width="26" height="3" rx="0.5" fill="#263744" stroke="#ff6b9d" stroke-width="0.3"/>
      <path d="M17 24h24" stroke="#ff6b9d" stroke-width="0.5" opacity="0.7"/>
      <rect x="45" y="4" width="1.6" height="38" rx="0.8" fill="#ff6b9d" opacity="0.6"/>
      <text x="2" y="46.5" font-size="3.2" fill="#ff6b9d" font-family="sans-serif" font-weight="bold">ROG</text>
    `;
  } else if (modele === "station-travail") { // HP Z2 Tower G5
    board = `
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="#123a2c" stroke="#0a2b20"/>
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="url(#${id}-vias)" opacity="0.85"/>
      <g stroke="#7ee787" stroke-width="0.3" fill="none" opacity="0.55">
        <path d="M2 26h9v10h12M2 30h8v12h13M28 4v8h12M14 42h18v-4"/>
      </g>
      <g fill="#0d2f24" stroke="#7ee787" stroke-width="0.3">
        <rect x="3" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="6.6" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="10.2" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="13.8" y="4" width="2.6" height="19" rx="0.4"/>
      </g>
      <rect x="18" y="4" width="12" height="14" rx="1" fill="#0f151c" stroke="#c9d3df" stroke-width="0.5"/>
      <rect x="19.5" y="5.5" width="9" height="11" rx="0.5" fill="#34495e"/>
      <g fill="#263744" stroke="#5c6773" stroke-width="0.2">
        <rect x="18" y="19" width="3" height="1.6"/><rect x="22" y="19" width="3" height="1.6"/>
        <rect x="26" y="19" width="3" height="1.6"/>
      </g>
      <rect x="32" y="4" width="12" height="10" rx="1" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <text x="34" y="10.5" font-size="3.2" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.8">HP</text>
      <rect x="12" y="27" width="34" height="4" rx="0.6" fill="#0d1218" stroke="#c9d3df" stroke-width="0.4"/>
      <rect x="12" y="33" width="26" height="3.2" rx="0.5" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="12" y="38" width="34" height="3.2" rx="0.5" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="12" y="43" width="20" height="2.6" rx="0.4" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="33" y="16" width="11" height="8" rx="0.5" fill="#263744" stroke="#5c6773" stroke-width="0.3"/>
      <path d="M34 18h9M34 20h9M34 22h9" stroke="#4a5563" stroke-width="0.3"/>
      <text x="2" y="46.5" font-size="3.2" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.6">Z2</text>
    `;
  } else if (f === "portable") { // Lenovo ThinkPad T480
    board = `
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="#15664c" stroke="#083d2b"/>
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="url(#${id}-vias)" opacity="0.8"/>
      <g stroke="#7ee787" stroke-width="0.26" fill="none" opacity="0.5">
        <path d="M3 20h20v8h10M3 34h14v8M28 6v10h12"/>
      </g>
      <g fill="#0d2f24" stroke="#7ee787" stroke-width="0.28">
        <rect x="3" y="3.5" width="18" height="3.2" rx="0.4"/>
        <rect x="3" y="8.2" width="18" height="3.2" rx="0.4"/>
      </g>
      <g fill="#0f151c" stroke="#8d9bab" stroke-width="0.3">
        <rect x="23" y="4" width="13" height="13" rx="1"/>
        <rect x="24.5" y="5.5" width="10" height="10" rx="0.5" fill="#34495e"/>
      </g>
      <rect x="38" y="5" width="8" height="8" rx="0.6" fill="#263744" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="3" y="15" width="19" height="4" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <rect x="3" y="22" width="22" height="5" rx="0.6" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <path d="M5 24.5h18" stroke="#7ee787" stroke-width="0.4" opacity="0.6"/>
      <rect x="3" y="31" width="10" height="4" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <rect x="3" y="38" width="12" height="5" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <g stroke="#c9d3df" stroke-width="0.4" opacity="0.7">
        <path d="M27 28v8M29 28v8M31 28v8M33 28v8"/>
        <path d="M16 42h22"/>
      </g>
      <rect x="30" y="40" width="15" height="5" rx="0.6" fill="#1a2330" stroke="#8d9bab" stroke-width="0.4"/>
      <text x="2" y="46.5" font-size="3" fill="#dfe8f1" font-family="sans-serif" opacity="0.75">ThinkPad</text>
    `;
  } else if (f === "aio") { // HP Pavilion 24 All-in-One
    board = `
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="#17654b" stroke="#093d2b"/>
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="url(#${id}-vias)" opacity="0.8"/>
      <g stroke="#7ee787" stroke-width="0.26" fill="none" opacity="0.5">
        <path d="M10 16h12v12h8M4 30h14v10M30 8v10h12"/>
      </g>
      <g fill="#0d2f24" stroke="#7ee787" stroke-width="0.28">
        <rect x="3" y="4" width="3.2" height="18" rx="0.4"/>
        <rect x="7.8" y="4" width="3.2" height="18" rx="0.4"/>
      </g>
      <g fill="#0f151c" stroke="#8d9bab" stroke-width="0.3">
        <rect x="15" y="4" width="13" height="13" rx="1"/>
        <rect x="16.5" y="5.5" width="10" height="10" rx="0.5" fill="#34495e"/>
      </g>
      <rect x="31" y="4" width="12" height="9" rx="0.6" fill="#263744" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="3" y="24" width="22" height="5" rx="0.6" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <path d="M5 26.5h18" stroke="#7ee787" stroke-width="0.4" opacity="0.6"/>
      <rect x="29" y="18" width="16" height="9" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <g stroke="#c9d3df" stroke-width="0.35" opacity="0.75">
        <path d="M31 20h12M31 22.5h12M31 25h12"/>
      </g>
      <rect x="4" y="34" width="13" height="5" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <circle cx="36" cy="36" r="3.6" fill="#1a2330" stroke="#8d9bab" stroke-width="0.4"/>
      <path d="M36 33.5v5" stroke="#8d9bab" stroke-width="0.4"/>
      <text x="2" y="46.5" font-size="3.2" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.7">HP</text>
    `;
  } else if (f === "mini") { // Intel NUC 11 Pro
    board = `
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="#15664c" stroke="#083d2b"/>
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="url(#${id}-vias)" opacity="0.85"/>
      <g stroke="#7ee787" stroke-width="0.26" fill="none" opacity="0.55">
        <path d="M3 18h19v10h8M3 34h14v8M28 7v9h12"/>
      </g>
      <g fill="#0d2f24" stroke="#7ee787" stroke-width="0.28">
        <rect x="3" y="3.5" width="18" height="3.2" rx="0.4"/>
        <rect x="3" y="8.2" width="18" height="3.2" rx="0.4"/>
      </g>
      <g fill="#0f151c" stroke="#8d9bab" stroke-width="0.3">
        <rect x="24" y="4" width="13" height="13" rx="1"/>
        <rect x="25.5" y="5.5" width="10" height="10" rx="0.5" fill="#34495e"/>
      </g>
      <rect x="3" y="20" width="22" height="5" rx="0.6" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <path d="M5 22.5h18" stroke="#7ee787" stroke-width="0.4" opacity="0.6"/>
      <rect x="29" y="19" width="15" height="9" rx="0.5" fill="#263744" stroke="#8d9bab" stroke-width="0.3"/>
      <path d="M31 21.5h11M31 24h11" stroke="#c9d3df" stroke-width="0.35" opacity="0.7"/>
      <circle cx="8" cy="34" r="4" fill="#2b3745" stroke="#8d9bab" stroke-width="0.5"/>
      <path d="M11 34h4" stroke="#8d9bab" stroke-width="0.5"/>
      <rect x="28" y="34" width="16" height="5" rx="0.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <g fill="#8d9bab">${[30, 33, 36, 39, 42].map((x) => `<rect x="${x}" y="35.5" width="1.4" height="2" rx="0.2"/>`).join("")}</g>
      <text x="2" y="46.5" font-size="3.2" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.7">NUC</text>
    `;
  } else { // Dell OptiPlex 7010 et tours ATX
    board = `
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="#17654b" stroke="#093d2b"/>
      <rect x="0.5" y="0.5" width="47" height="47" rx="1.5" fill="url(#${id}-vias)" opacity="0.85"/>
      <g stroke="#7fa9c9" stroke-width="0.3" fill="none" opacity="0.6">
        <path d="M2 26h10v8h12M2 30h8v10h11M29 4v8h12M14 42h18v-5"/>
      </g>
      <g fill="#0d2f24" stroke="#7fa9c9" stroke-width="0.3">
        <rect x="3" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="6.6" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="10.2" y="4" width="2.6" height="19" rx="0.4"/>
        <rect x="13.8" y="4" width="2.6" height="19" rx="0.4"/>
      </g>
      <g fill="#125c8a"><rect x="3" y="22.5" width="13.4" height="0.8"/><rect x="3" y="3.4" width="13.4" height="0.8"/></g>
      <g fill="#0f151c" stroke="#c9d3df" stroke-width="0.3">
        <rect x="18" y="4" width="13" height="14" rx="1"/>
        <rect x="19.5" y="5.5" width="10" height="11" rx="0.5" fill="#34495e"/>
      </g>
      <g fill="#263744" stroke="#5c6773" stroke-width="0.2">
        <rect x="18" y="19" width="3" height="1.6"/><rect x="22" y="19" width="3" height="1.6"/>
        <rect x="26" y="19" width="3" height="1.6"/>
      </g>
      <rect x="33" y="4" width="11" height="14" rx="1" fill="#1a2330" stroke="#5c6773" stroke-width="0.3"/>
      <g fill="#0f151c">${[6, 8.2, 10.4, 12.6, 14.8].map((y) => `<rect x="34.5" y="${y}" width="8" height="1.3" rx="0.2"/>`).join("")}</g>
      <rect x="33" y="20" width="11" height="8" rx="0.5" fill="#263744" stroke="#8d9bab" stroke-width="0.3"/>
      <path d="M34 22h9M34 24h9M34 26h9" stroke="#4a5563" stroke-width="0.3"/>
      <rect x="12" y="27" width="34" height="4" rx="0.6" fill="#0d1218" stroke="#c9d3df" stroke-width="0.4"/>
      <rect x="12" y="33" width="24" height="3.2" rx="0.5" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <rect x="12" y="38" width="34" height="3.2" rx="0.5" fill="#0d1218" stroke="#8d9bab" stroke-width="0.3"/>
      <text x="2" y="46.5" font-size="3.2" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.65">DELL</text>
    `;
  }
  const fixations = `
    <g fill="#0b0f14" stroke="#5c6773" stroke-width="0.35">
      ${[[3, 3], [45, 3], [3, 45], [45, 45]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1"/>`).join("")}
    </g>
    <g fill="#263744" stroke="#5c6773" stroke-width="0.15" opacity="0.8">
      <rect x="30" y="1.4" width="2" height="1.2" rx="0.2"/>
      <rect x="35" y="1.4" width="1.4" height="1.2" rx="0.2"/>
      <rect x="1.4" y="30" width="1.2" height="2" rx="0.2"/>
      <rect x="1.4" y="35" width="1.2" height="1.4" rx="0.2"/>
      <rect x="44" y="30" width="2.2" height="1.2" rx="0.2"/>
      <rect x="44" y="35" width="1.6" height="1.2" rx="0.2"/>
    </g>`;
  return modele2d(`${defs}${board}${fixations}`, "piece-modele");
}

function svgModelePC(modele) {
  const info = MODELLES_PC[modele] || MODELLES_PC["tour-bureau"];
  const id = modele.replace(/[^a-z0-9-]/g, "");
  const couleur = info.couleur;
  const accent = info.accent;
  let formes;

  if (info.famille === "portable") {
    formes = `
      <defs><linearGradient id="pc-${id}-ecran" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fc5f8"/><stop offset="1" stop-color="#2f6ea5"/></linearGradient></defs>
      <rect x="4" y="3" width="40" height="27" rx="2" fill="#1b1f23" stroke="#000"/>
      <rect x="6.5" y="5.5" width="35" height="21" rx="1" fill="url(#pc-${id}-ecran)"/>
      <circle cx="24" cy="4.5" r="0.6" fill="#8d9bab"/>
      <text x="24" y="29" font-size="2.3" fill="#c9d3df" text-anchor="middle" font-family="sans-serif">ThinkPad</text>
      <path d="M1 31h46l-3 9H4z" fill="#20262d" stroke="#10151c"/>
      <rect x="6" y="33" width="25" height="5" rx="0.5" fill="#2b343d"/>
      <rect x="34" y="33.5" width="7" height="4" rx="0.5" fill="#2b343d"/>
      <circle cx="20" cy="36.5" r="0.8" fill="#d94f3d"/>
      <rect x="16" y="39.5" width="16" height="0.8" rx="0.4" fill="#3a4652"/>
    `;
  } else if (info.famille === "aio") {
    formes = `
      <defs><linearGradient id="pc-${id}-ecran" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8d0ff"/><stop offset="1" stop-color="#3a78b8"/></linearGradient></defs>
      <rect x="2" y="4" width="44" height="30" rx="2" fill="#e8edf2" stroke="#9db4cc"/>
      <rect x="4.5" y="6.5" width="39" height="23" rx="1" fill="url(#pc-${id}-ecran)"/>
      <rect x="4.5" y="27" width="39" height="5" rx="0 0 1 1" fill="#dfe8f1"/>
      <circle cx="24" cy="29.5" r="0.8" fill="#8d9bab"/>
      <rect x="21" y="34" width="6" height="7" rx="1" fill="#b8c7d9"/>
      <path d="M12 41h24l3 3H9z" fill="#cfd9e3" stroke="#9db4cc"/>
    `;
  } else if (info.famille === "mini") {
    formes = `
      <rect x="8" y="12" width="32" height="24" rx="3" fill="#2b333b" stroke="#10151c"/>
      <rect x="10" y="14" width="28" height="20" rx="2" fill="#1f2730"/>
      <rect x="12" y="17" width="10" height="2" rx="1" fill="#4a5563"/>
      <rect x="12" y="21" width="10" height="2" rx="1" fill="#4a5563"/>
      <circle cx="34" cy="28" r="2.2" fill="${accent}"/>
      <rect x="28" y="27.2" width="3" height="1.6" rx="0.5" fill="#8d9bab"/>
      <rect x="12" y="27" width="8" height="1.2" rx="0.6" fill="#8d9bab"/>
      <text x="24" y="11" font-size="2.2" fill="#c9d3df" text-anchor="middle" font-family="sans-serif">NUC</text>
    `;
  } else if (modele === "tour-gamer") {
    formes = `
      <defs><linearGradient id="pc-${id}-rgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6b9d"/><stop offset="1" stop-color="#7c4dff"/></linearGradient></defs>
      <rect x="10" y="3" width="28" height="43" rx="3" fill="#171d25" stroke="#10151c"/>
      <rect x="12" y="5" width="24" height="39" rx="2" fill="#0f141b" stroke="#2b3745"/>
      <rect x="13" y="7" width="2.5" height="33" rx="1" fill="url(#pc-${id}-rgb)"/>
      <rect x="17" y="8" width="17" height="12" rx="1" fill="#1b2530" stroke="#3a4652"/>
      <circle cx="25.5" cy="14" r="4.5" fill="#263744" stroke="${accent}" stroke-width="1.2"/>
      <path d="M25.5 9.5v9M21 14h9M22.3 10.8l6.4 6.4M28.7 10.8l-6.4 6.4" stroke="${accent}" stroke-width="0.9"/>
      <rect x="17" y="22" width="17" height="14" rx="1" fill="#1b2530" stroke="#3a4652"/>
      <path d="M18 24h15M18 27h15M18 30h15M18 33h15" stroke="#2f3e50" stroke-width="1.2"/>
      <rect x="17" y="38" width="17" height="3" rx="1" fill="#263744"/>
      <circle cx="32" cy="39.5" r="0.9" fill="${accent}"/>
    `;
  } else if (modele === "station-travail") {
    formes = `
      <rect x="9" y="4" width="30" height="41" rx="2" fill="#4f5963" stroke="#1b2530"/>
      <rect x="11" y="6" width="26" height="37" rx="1" fill="#3f4953"/>
      <rect x="13" y="8" width="22" height="6" rx="1" fill="#2b343d"/>
      <rect x="14" y="9.5" width="10" height="1.2" rx="0.6" fill="#8d9bab"/>
      <circle cx="31.5" cy="11" r="1.2" fill="${accent}"/>
      ${[16, 20, 24, 28].map((y) => `<rect x="13" y="${y}" width="22" height="2.8" rx="0.5" fill="#2b343d" stroke="#5c6773" stroke-width="0.6"/>`).join("")}
      <rect x="13" y="33" width="22" height="8" rx="1" fill="#2b343d"/>
      <path d="M15 35h18M15 37h18M15 39h12" stroke="#6b7785" stroke-width="1"/>
    `;
  } else {
    formes = `
      <defs><linearGradient id="pc-${id}-case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a6b7c"/><stop offset="1" stop-color="#2b3745"/></linearGradient></defs>
      <rect x="11" y="3" width="26" height="43" rx="2" fill="url(#pc-${id}-case)" stroke="#10151c"/>
      <rect x="13" y="6" width="22" height="8" rx="1" fill="#1b2430"/>
      <rect x="14.5" y="7.5" width="19" height="5" rx="0.5" fill="#111922"/>
      <rect x="13" y="16" width="22" height="3" rx="0.5" fill="#8d9bab"/>
      <rect x="13" y="21" width="22" height="11" rx="1" fill="#263744"/>
      <path d="M15 23h18M15 25h18M15 27h18M15 29h18" stroke="#3a4652" stroke-width="1"/>
      <circle cx="24" cy="36.5" r="3.2" fill="#1b2430" stroke="#5c6773"/>
      <circle cx="24" cy="36.5" r="1.2" fill="${accent}"/>
      <rect x="29" y="35.5" width="4" height="1.2" rx="0.6" fill="#8d9bab"/>
      <rect x="29" y="38" width="4" height="1.2" rx="0.6" fill="#8d9bab"/>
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
    ? modele2d(`<circle cx="24" cy="24" r="16" fill="#0f151c" stroke="#5c6773" stroke-width="2.5"/><circle cx="24" cy="24" r="10" fill="#1b2530" stroke="#3a4652"/><circle cx="24" cy="24" r="4" fill="#10151c"/>`, "vis-modele")
    : modele2d(`<defs><radialGradient id="vis-head" cx="35%" cy="35%"><stop offset="0" stop-color="#f4f7fa"/><stop offset="1" stop-color="#8d9bab"/></radialGradient></defs><circle cx="24" cy="24" r="16" fill="url(#vis-head)" stroke="#7f93a6" stroke-width="2"/><circle cx="24" cy="24" r="11" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1"/><path d="M14 24h20M24 14v20" stroke="#4a5563" stroke-width="3.2" stroke-linecap="round"/><circle cx="24" cy="24" r="2" fill="#5c6773"/>`, "vis-modele");
}

function svgPoussiere() {
  return modele2d(`
    <g opacity="0.95">
      <ellipse cx="16" cy="30" rx="9" ry="5.5" fill="#bfb7a6"/>
      <ellipse cx="28" cy="26" rx="10" ry="6.5" fill="#d6ccba"/>
      <ellipse cx="36" cy="32" rx="7.5" ry="4.8" fill="#c9c0ae"/>
      <ellipse cx="22" cy="35" rx="8" ry="4.5" fill="#a79f90" opacity="0.75"/>
      <circle cx="12" cy="24" r="2.2" fill="#d8d0c0"/>
      <circle cx="38" cy="24" r="1.8" fill="#d8d0c0"/>
      <circle cx="24" cy="20" r="1.5" fill="#e3dbcb"/>
      <circle cx="31" cy="36" r="1.3" fill="#cfc6b5"/>
      <circle cx="9" cy="33" r="1.1" fill="#cfc6b5"/>
      <path d="M10 28c3-4 8-5 13-3M22 22c4-3 10-2 14 1M14 36c5 2 12 2 18-1" stroke="#8f8779" stroke-width="0.8" fill="none" stroke-linecap="round" opacity="0.7"/>
    </g>
  `, "poussiere-modele");
}

function svgEmplacement() {
  return modele2d(`
    <rect x="5" y="10" width="38" height="28" rx="2" fill="#141c24" stroke="#7ee787" stroke-width="1.5" stroke-dasharray="4 3"/>
    <rect x="8" y="14" width="32" height="20" rx="1" fill="#1b2530"/>
    <g fill="#2f6ea5">${[12,18,24,30,36].map(x=>`<rect x="${x}" y="30" width="2" height="4" rx="0.3"/>`).join('')}</g>
    <path d="M10 18h28M10 22h28M10 26h28" stroke="#304050" stroke-width="0.8"/>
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
  journaliserJeu("message", { texte: String(texte) });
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
    groupePc: groupeModelePc(mission.modele || MODELLES_PAR_TYPE[mission.ordinateur] || "tour-bureau"),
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
  journaliserJeu("partie_demarree", { jour: etat.jour, record: etat.record });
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
  journaliserJeu("jour_demarre", { jour: etat.jour, objectifs: { ...etat.objectifs } });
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
  journaliserJeu("jour_termine", { jour: etat.jour, score: etat.score, scoreJour: etat.scoreJour, reputation: etat.reputation, comptages: { ...etat.comptages } });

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
  journaliserJeu("jour_echec", { jour: etat.jour, scoreJour: etat.scoreJour, reputation: etat.reputation, comptages: { ...etat.comptages } }, "warning");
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
    journaliserJeu("pause", { jour: etat.jour });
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
  // Sauver le calque 3D avant de remplacer le contenu (il peut avoir été déplacé dans le slot)
  if (pc3dLayer && pc3dLayer.parentElement && pc3dLayer.parentElement !== overlay) {
    overlay.insertBefore(pc3dLayer, overlay.firstChild);
  }
  const cible = overlayContenu || overlay;
  cible.innerHTML = `<div class="carte ${classe}">${html}</div>`;
  overlay.classList.remove("cache");
}

function cacherOverlay() {
  if (pc3dLayer && pc3dLayer.parentElement && pc3dLayer.parentElement !== overlay) {
    overlay.insertBefore(pc3dLayer, overlay.firstChild);
  }
  const cible = overlayContenu || overlay;
  cible.innerHTML = "";
  overlay.classList.add("cache");
  fermerVue3D();
  cacherModelePc3D();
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
    ? etat.commandes.map((cmd) => {
        const g = GROUPES_PC[groupeModelePc(cmd.modele)]?.label || "PC";
        return `
        <li data-cmd="${cmd.id}" class="${cmd.id === etat.commandeActiveId ? "active" : ""}">
          <strong>${cmd.nom}</strong> <span class="groupe-pc-tag">${g}</span><br>
          ${cmd.ordinateur} · ${cmd.mission.label}
        </li>`;
      }).join("")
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
      `Bonjour. Je vous amène mon ${client.ordinateur}, il me pose problème depuis hier.`,
      `Ce que je remarque : ${client.indice}`,
      "Vous pensez pouvoir regarder ça aujourd'hui ?",
    ],
    [
      {
        label: "Oui, je prends le PC",
        lignes: ["Merci. Je vous laisse faire, dites-moi quand vous avez trouvé la cause."],
      },
      {
        label: "Je vous pose une question",
        lignes: [
          "Bien sûr. Je n'ai rien ouvert moi-même, je préfère éviter d'aggraver la panne.",
          `Le symptôme principal, c'est bien ça : ${client.mission.symptome}`,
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
  journaliserJeu("client_accueilli", { client: client.nom, mission: client.mission?.id, piece: client.piece, modele: client.modele, bonusPatience });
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
    [
      "Désolé, je dois filer au travail, je ne peux pas attendre davantage.",
      "Je repasserai demain si vous avez un créneau.",
    ],
    null,
    () => message(`${client.nom} est parti faute d'attente. Réputation -5.`)
  );
}

function parlerHabitant(maison) {
  const intervention = etat.interventions.find((i) => i.maison === maison && !i.faite);
  const options = [];
  if (intervention) {
    options.push({
      label: "Regarder le PC sur place (+bonus)",
      lignes: [
        "Merci, ça m'arrange vraiment. Il est posé sur la table, je te le montre.",
        "Je te laisse travailler, dis-moi juste ce que tu trouves.",
      ],
      apres: () => ouvrirIntervention(maison),
    });
  }
  options.push({
    label: "Prendre des nouvelles",
    lignes: ["Ça va bien, merci. Bon courage pour la journée au garage !"],
  });
  options.push({ label: "Je repasserai", lignes: ["Pas de souci, à plus tard !"] });

  ouvrirDialogue(
    maison.nom,
    [
      `Salut ! D'habitude c'est moi qui dépose des pièces ${maison.type} au garage.`,
      intervention
        ? "Là, par contre, c'est mon ordi qui fait des siennes. Tu aurais deux minutes pour jeter un œil ?"
        : "Aujourd'hui je n'ai pas de panne, mais je passerai déposer un don au garage si besoin.",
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
      `Bonjour ! Je passe vous déposer une pièce ${donateur.piece}, elle traînait dans mon atelier.`,
      "Je ne peux pas rester longtemps, vous pouvez la prendre maintenant ?",
    ],
    [
      {
        label: "Merci, je la prends",
        lignes: ["Super, j'espère qu'elle vous dépannera. Bonne journée !"],
        apres: () => finaliserDon(donateur),
      },
      {
        label: "Attendez une minute",
        lignes: ["D'accord, mais je dois repartir bientôt."],
      },
    ]
  );
}

function finaliserDon(donateur) {
  if (!etat.donateurEnAttente || etat.donateurEnAttente.id !== donateur.id) return;
  etat.aRanger[donateur.piece]++;
  journaliserJeu("don_recu", { donateur: donateur.nom, piece: donateur.piece });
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
      "Ici, on stocke les pièces. Pense à ranger les dons reçus avant de les utiliser en réparation.",
      enAttente.length
        ? `Pièces à ranger : ${enAttente.map((t) => `${t} ×${etat.aRanger[t]}`).join(", ")}.`
        : "Rien à ranger pour l'instant. Tu peux aussi acheter une pièce pour 10 points, mais elle ne comptera pas comme don reçu.",
    ],
    [
      ...enAttente.map((type) => ({
        label: `Ranger ${type} ×${etat.aRanger[type]} (+5 points/pièce)`,
        apres: () => rangerPieces(type),
      })),
      ...TYPES_PIECES.map((type) => ({
        label: `Acheter ${type} (−10 points, sans comptage)`,
        apres: () => prendreReserve(type),
      })),
      { label: "Fermer la réserve" },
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
  journaliserJeu("pieces_rangees", { type, quantite, stock: etat.stock[type] });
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

function svgMain() {
  return `<svg viewBox="0 0 56 52" class="main-3d">
    <defs>
      <linearGradient id="main-skin" x1="0" y1="0" x2="0.25" y2="1">
        <stop offset="0" stop-color="#f2cfa9"/><stop offset="0.55" stop-color="#dfb187"/><stop offset="1" stop-color="#c69366"/>
      </linearGradient>
      <linearGradient id="main-manche" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a4b60"/><stop offset="1" stop-color="#1b2733"/>
      </linearGradient>
    </defs>
    <!-- manche de veste et poignet -->
    <path d="M0 48 L14 52 L25 43 L9 39 Z" fill="url(#main-manche)" stroke="#101820" stroke-width="1"/>
    <path d="M9 39 L25 43 L23 46 L6 43 Z" fill="#dfe8f1" opacity="0.16"/>
    <path d="M10 41 C12 36 15 33 19 32 L28 36 C25 41 20 44 14 45 Z" fill="url(#main-skin)" stroke="#a97d54" stroke-width="0.8"/>
    <!-- paume -->
    <path d="M11 38 C7 31 9 24 15 21 L28 17 C37 15 44 20 44 27 L43 37 C42 43 36 46 29 45 L18 43 Z" fill="url(#main-skin)" stroke="#a97d54" stroke-width="1"/>
    <!-- quatre doigts repliés autour du manche de l'outil -->
    <g fill="#e9bf96" stroke="#a97d54" stroke-width="0.8">
      <path d="M29 19 C28 13 32 10 36 11 C40 12 41 16 39 20 C38 23 34 24 31 23 Z"/>
      <path d="M35 21 C35 15 39 12 43 13 C47 14 48 18 46 22 C44 25 40 26 37 25 Z"/>
      <path d="M39 25 C40 20 44 18 47 19 C51 20 52 24 50 27 C48 30 44 30 41 29 Z"/>
      <path d="M41 30 C43 26 47 25 50 27 C53 29 53 32 50 34 C48 36 44 35 42 33 Z"/>
    </g>
    <g fill="#f6dcc1" stroke="#c9a07b" stroke-width="0.4">
      <ellipse cx="35" cy="14" rx="2.6" ry="1.8" transform="rotate(-20 35 14)"/>
      <ellipse cx="42" cy="16" rx="2.4" ry="1.7" transform="rotate(-18 42 16)"/>
      <ellipse cx="47" cy="21" rx="2.2" ry="1.6" transform="rotate(-12 47 21)"/>
      <ellipse cx="49" cy="29" rx="2" ry="1.5" transform="rotate(-8 49 29)"/>
    </g>
    <!-- pouce appuyé sur le manche -->
    <path d="M17 28 C13 26 12 22 15 19 C18 16 23 17 25 20 L30 25 C27 30 21 31 17 28 Z" fill="url(#main-skin)" stroke="#a97d54" stroke-width="0.9"/>
    <g stroke="#b2855c" stroke-width="0.7" fill="none" opacity="0.65">
      <path d="M15 30 C17 34 21 36 25 36"/>
      <path d="M18 35 C21 38 25 40 29 40"/>
      <path d="M30 22l4 2M36 24l4 2M41 28l4 2"/>
      <path d="M14 22 C16 24 18 25 20 25"/>
    </g>
  </svg>`;
}

function iconeOutil(cle, commande, cause) {
  if (cle === "piece") {
    const pieceNom = cause || commande?.piece || "RAM";
    const pieceSrc = SOURCES_3D_COMPOSANTS[pieceNom] || SOURCES_3D_COMPOSANTS["RAM"];
    if (pieceSrc) {
      return `<model-viewer src="${pieceSrc}" alt="Pièce : ${pieceNom}"
        interaction-prompt="none"
        style="width:100%;height:100%;--poster-color:transparent;background:transparent;pointer-events:none"></model-viewer>`;
    }
    return svgPiece(pieceNom, identifiantModele(commande));
  }
  return svgOutil(cle);
}

function mainTenantOutil(cle, commande, cause) {
  return `<span class="main-outil-wrap">${svgMain()}<span class="main-outil-objet">${iconeOutil(cle, commande, cause)}</span></span>`;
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

function genererPoussiereZones(modele, mission) {
  const famille = MODELLES_PC[modele]?.famille || "tour";
  const base = {
    tour:    { minX: 18, maxX: 82, minY: 20, maxY: 78, count: 4 },
    portable:{ minX: 18, maxX: 82, minY: 22, maxY: 76, count: 4 },
    aio:     { minX: 20, maxX: 80, minY: 22, maxY: 76, count: 4 },
    mini:    { minX: 20, maxX: 80, minY: 24, maxY: 74, count: 3 },
  }[famille] || { minX: 20, maxX: 80, minY: 22, maxY: 76, count: 4 };
  let count = base.count + Math.floor(Math.random() * 2); // +0..1
  if (mission?.id === "ventilateur") count += 1;
  const zones = [];
  const minDist = 12;
  for (let i = 0; i < count; i++) {
    let place = null;
    for (let essai = 0; essai < 30; essai++) {
      const x = base.minX + Math.random() * (base.maxX - base.minX);
      const y = base.minY + Math.random() * (base.maxY - base.minY);
      const tropPres = zones.some((z) => Math.hypot(z.x - x, z.y - y) < minDist);
      if (!tropPres) {
        place = { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), rot: Number((Math.random() * 24 - 12).toFixed(1)), scale: Number((0.8 + Math.random() * 0.45).toFixed(2)), nettoyee: false };
        break;
      }
    }
    if (!place) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      place = {
        x: base.minX + 12 + col * ((base.maxX - base.minX - 24) / 2),
        y: base.minY + 12 + row * 18,
        rot: Number((Math.random() * 24 - 12).toFixed(1)),
        scale: Number((0.85 + Math.random() * 0.3).toFixed(2)),
        nettoyee: false,
      };
    }
    zones.push(place);
  }
  return zones;
}

// Outils posés autour du PC, comme sur un vrai bureau : colonnes à gauche et à
// droite, petits gestes alignés devant. `a` donne l'angle de pose (degrés).
function positionsOutilsDefaut(mission) {
  const cles = Object.values(OUTILS_PAR_CATEGORIE).flat();
  const gestes = ["cable", "test"];
  if (mission?.id === "ssd") gestes.push("sauvegarde");
  const pos = {};

  const coins = [
    { x: 9, y: 24, a: -10 },
    { x: 9, y: 58, a: 8 },
    { x: 91, y: 24, a: 10 },
    { x: 91, y: 58, a: -8 },
    { x: 24, y: 90, a: 3 },
  ];
  cles.forEach((cle, i) => {
    pos[cle] = coins[i % coins.length];
  });

  const ligneGestes = [44, 56, 68, 80, 90];
  gestes.forEach((cle, i) => {
    pos[cle] = { x: ligneGestes[i % ligneGestes.length], y: 92, a: i % 2 ? -5 : 4 };
  });
  return pos;
}

function preparerMiniJeu(donnees) {
  const modele = identifiantModele(donnees.commande);
  const diagnostic = diagnosticMission(donnees.mission);
  const poussiereZones = genererPoussiereZones(modele, donnees.mission);
  etat.reparation = {
    ...donnees,
    modele,
    diagnostic,
    cause: diagnostic.cause,
    cible: diagnostic.cause === "Pâte thermique" ? "CPU" : diagnostic.cause,
    composants: composantsPourModele(modele, diagnostic.cause),
    outil: null,
    curseur: null,
    positionsOutils: positionsOutilsDefaut(donnees.mission),
    allume: false,
    branche: false,
    arretFait: true,
    debranchementFait: true,
    rebranchementFait: false,
    diagnosticFait: false,
    sauvegardeFaite: false,
    mesureFaite: false,
    visRetirees: [],
    visRemises: [],
    ouvertureFaite: false,
    fermetureFaite: false,
    capotOuvert: false,
    poussiereZones,
    poussiere: poussiereZones.length,
    pateAppliquee: false,
    ancienneRetiree: false,
    pieceInstallee: false,
    verifFaite: false,
    journal: [],
    erreur: "",
    info: "Le PC est déjà éteint et débranché. Écoutez le symptôme, ouvrez le PC, réparez, puis rebranchez-le uniquement avant le test final.",
  };
  etat.mode = "reparation";
  journaliserJeu("reparation_ouverte", {
    mission: etat.reparation.mission?.id,
    modele: etat.reparation.modele,
    client: etat.reparation.commande?.nom,
    piece: etat.reparation.commande?.piece,
    intervention: !!etat.reparation.intervention,
  });
  rendreReparation();
}

// Positions des pièces dans le boîtier ouvert, en pourcentages du châssis.
// Layouts par modèle réel (fallback par famille).
const EMPLACEMENTS_COMPOSANTS = {
  "tour-bureau": { // Dell OptiPlex 7010 (SFF/tour business)
    "Carte mère": { x: 6, y: 10, w: 58, h: 62, fond: true },
    CPU: { x: 28, y: 18, w: 12, h: 12 },
    RAM: { x: 14, y: 18, w: 10, h: 16 },
    SSD: { x: 72, y: 20, w: 16, h: 10 },
    "Carte graphique": { x: 28, y: 46, w: 30, h: 10 },
    Ventilateur: { x: 44, y: 16, w: 14, h: 14 },
    Alimentation: { x: 70, y: 58, w: 22, h: 24 },
    Câbles: { x: 50, y: 66, w: 14, h: 14 },
  },
  "tour-gamer": { // ASUS ROG Strix GT15
    "Carte mère": { x: 5, y: 8, w: 60, h: 66, fond: true },
    CPU: { x: 28, y: 16, w: 12, h: 12 },
    RAM: { x: 14, y: 16, w: 10, h: 18 },
    SSD: { x: 14, y: 58, w: 14, h: 9 },
    "Carte graphique": { x: 24, y: 40, w: 34, h: 14 },
    Ventilateur: { x: 72, y: 14, w: 18, h: 22 },
    Alimentation: { x: 70, y: 66, w: 22, h: 20 },
    Câbles: { x: 52, y: 66, w: 14, h: 14 },
  },
  "station-travail": { // HP Z2 Tower G5
    "Carte mère": { x: 6, y: 10, w: 58, h: 62, fond: true },
    CPU: { x: 30, y: 18, w: 12, h: 12 },
    RAM: { x: 14, y: 18, w: 12, h: 16 },
    SSD: { x: 14, y: 54, w: 14, h: 10 },
    "Carte graphique": { x: 28, y: 44, w: 30, h: 12 },
    Ventilateur: { x: 46, y: 16, w: 14, h: 14 },
    Alimentation: { x: 70, y: 62, w: 22, h: 22 },
    Câbles: { x: 52, y: 68, w: 14, h: 14 },
  },
  "portable-pro": { // Lenovo ThinkPad T480
    "Carte mère": { x: 8, y: 18, w: 84, h: 56, fond: true },
    CPU: { x: 34, y: 30, w: 12, h: 12 },
    RAM: { x: 18, y: 30, w: 12, h: 14 },
    SSD: { x: 18, y: 52, w: 14, h: 8 },
    Batterie: { x: 8, y: 74, w: 84, h: 16 },
    Ventilateur: { x: 58, y: 30, w: 16, h: 14 },
    Écran: { x: 8, y: 4, w: 84, h: 12 },
    Câbles: { x: 72, y: 52, w: 14, h: 10 },
  },
  "aio-famille": { // HP Pavilion 24 All-in-One
    "Carte mère": { x: 16, y: 24, w: 68, h: 50, fond: true },
    CPU: { x: 36, y: 34, w: 12, h: 12 },
    RAM: { x: 22, y: 34, w: 10, h: 12 },
    SSD: { x: 22, y: 54, w: 14, h: 9 },
    Écran: { x: 4, y: 4, w: 92, h: 16 },
    Ventilateur: { x: 62, y: 34, w: 14, h: 14 },
    Alimentation: { x: 72, y: 56, w: 18, h: 16 },
    Câbles: { x: 52, y: 58, w: 14, h: 10 },
  },
  "mini-pc": { // Intel NUC 11 Pro
    "Carte mère": { x: 10, y: 12, w: 80, h: 70, fond: true },
    CPU: { x: 40, y: 26, w: 14, h: 14 },
    RAM: { x: 18, y: 24, w: 16, h: 12 },
    SSD: { x: 18, y: 50, w: 16, h: 10 },
    Ventilateur: { x: 62, y: 24, w: 18, h: 18 },
    Alimentation: { x: 62, y: 56, w: 20, h: 16 },
    Câbles: { x: 42, y: 62, w: 14, h: 12 },
  },
  tour: {
    "Carte mère": { x: 5, y: 12, w: 56, h: 56, fond: true },
    CPU: { x: 30, y: 18, w: 13, h: 13 },
    RAM: { x: 12, y: 22, w: 14, h: 13 },
    SSD: { x: 12, y: 54, w: 14, h: 10 },
    "Carte graphique": { x: 30, y: 44, w: 27, h: 12 },
    Ventilateur: { x: 72, y: 14, w: 20, h: 18 },
    Alimentation: { x: 72, y: 66, w: 22, h: 22 },
    Câbles: { x: 56, y: 68, w: 14, h: 18 },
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
  },
};

function tableEmplacements(modele, famille) {
  return EMPLACEMENTS_COMPOSANTS[modele]
    || EMPLACEMENTS_COMPOSANTS[famille]
    || EMPLACEMENTS_COMPOSANTS.tour;
}

function emplacementComposant(nom, famille, modele) {
  return tableEmplacements(modele, famille)[nom] || { x: 42, y: 42, w: 18, h: 16 };
}

const AIDE_OUTILS = {
  tournevis: "Cliquez sur les vis du boîtier pour les dévisser/revisser, puis ouvrez ou fermez le capot.",
  pince: "Cliquez sur la pièce défectueuse pour la retirer, puis sur son emplacement avec la pièce neuve.",
  air: "Cliquez sur la zone poussiéreuse pour nettoyer l'intérieur.",
  pate: "Cliquez sur le CPU pour appliquer une nouvelle pâte thermique.",
  piece: "Cliquez sur l'emplacement vide pour installer la pièce neuve.",
};

function aideOutil(cle) {
  if (!cle) return "Choisissez un outil dans la boîte (touches 1–5), puis cliquez sur la pièce ou la zone à traiter.";
  if (estTournevis(cle)) return `${AIDE_OUTILS.tournevis} (Échap pour reposer l'outil.)`;
  return `${AIDE_OUTILS[cle] || "Cliquez sur la zone du PC correspondant à cet outil."} (Échap pour reposer l'outil.)`;
}

const SPRITES_INTERIEURS_PC = {
  "tour-bureau": "assets/sprites/interieurs/tour_bureau.svg",
  "tour-gamer": "assets/sprites/interieurs/tour_gamer.svg",
  "station-travail": "assets/sprites/interieurs/station_travail.svg",
  "portable-pro": "assets/sprites/interieurs/portable_pro.svg",
  "aio-famille": "assets/sprites/interieurs/aio_famille.svg",
  "mini-pc": "assets/sprites/interieurs/mini_pc.svg",
};

function spriteInterieurPc(modele) {
  const id = modele || identifiantModele({ modele: modele || "tour-bureau" });
  return SPRITES_INTERIEURS_PC[id] || SPRITES_INTERIEURS_PC["tour-bureau"] || null;
}

function svgDecorInterieur(modele, famille) {
  const f = famille || MODELLES_PC[modele]?.famille || "tour";
  const src = spriteInterieurPc(modele);
  if (src) {
    // Sprite 2D réaliste de l'intérieur du PC (fond du châssis ouvert).
    const srcV = src + "?v=6";
    return `<div class="decor-interieur-wrap" style="position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:6px;overflow:hidden;">
      <img src="${srcV}" data-interieur="${modele}" alt="Intérieur ${MODELLES_PC[modele]?.label || modele}" class="decor-interieur decor-interieur-photo" draggable="false" loading="eager" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;display:block;filter:contrast(1.08) saturate(1.05) brightness(0.98);">
      <svg class="decor-interieur decor-interieur-fallback" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style="display:none;position:absolute;inset:0;width:100%;height:100%"><rect width="100" height="100" fill="#16202a"/><rect x="6" y="8" width="60" height="74" rx="1" fill="#1a4d3a" stroke="#2d7a5a" stroke-width="0.6"/></svg>
    </div>`;
  }
  // Fallback SVG générique
  const base = `
    <defs>
      <pattern id="perf" x="0" y="0" width="3" height="3" patternUnits="userSpaceOnUse">
        <circle cx="1.5" cy="1.5" r="0.45" fill="#0d1218"/>
      </pattern>
    </defs>
    <rect width="100" height="100" fill="#16202a"/>
    <rect x="68" y="0" width="32" height="100" fill="url(#perf)" opacity="0.35"/>
    <rect x="6" y="8" width="60" height="74" rx="1" fill="#1a4d3a" stroke="#2d7a5a" stroke-width="0.6"/>
    <rect x="6" y="8" width="60" height="74" rx="1" fill="none" stroke="#7ee787" stroke-width="0.25" opacity="0.35"/>
  `;
  const decor = f === "portable"
    ? `<rect x="10" y="20" width="72" height="42" rx="1.5" fill="#1a4d3a" stroke="#2d7a5a" stroke-width="0.6"/>`
    : `<rect x="69" y="56" width="30" height="40" rx="1" fill="#202b36" stroke="#40546a" stroke-width="0.7"/>`;
  return `<svg class="decor-interieur" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${base}${decor}</svg>`;
}
// Couche 2D de détails réalistes (ombres, vis, câbles, nappes) au-dessus de l'intérieur.
function svgDetailsInterieur(modele, famille) {
  const f = famille || MODELLES_PC[modele]?.famille || "tour";
  // Quand un sprite réaliste est utilisé comme fond, on évite d'ajouter des câbles
  // qui masquent le dessin. On garde seulement une légère profondeur/vignette.
  const hasSprite = !!spriteInterieurPc(modele);
  const vis = hasSprite ? "" : [[8,10],[92,10],[8,90],[92,90],[50,90],[8,50],[92,50]].map(([x,y]) =>
    `<g transform="translate(${x} ${y})">
      <circle r="2.2" fill="#6f7f90" stroke="#2a3440" stroke-width="0.5"/>
      <circle r="1.4" fill="#9aa8b6"/>
      <path d="M-0.8 0h1.6M0-0.8v1.6" stroke="#5a6672" stroke-width="0.55" stroke-linecap="round"/>
    </g>`).join("");
  const nappes = hasSprite ? "" : (f === "portable" ? `
      <path d="M18 72 C28 70 40 74 55 68 C66 64 74 66 82 62" fill="none" stroke="#2a2f35" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M18 72 C28 70 40 74 55 68 C66 64 74 66 82 62" fill="none" stroke="#5a6570" stroke-width="1.2" stroke-linecap="round" stroke-dasharray="1.2 1.2"/>
      <path d="M22 30 C30 34 38 30 46 36" fill="none" stroke="#1f6fb2" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>
    ` : f === "mini" ? `
      <path d="M20 70 C34 64 48 72 64 62 C72 58 78 60 84 56" fill="none" stroke="#2a2f35" stroke-width="3" stroke-linecap="round"/>
      <path d="M20 70 C34 64 48 72 64 62 C72 58 78 60 84 56" fill="none" stroke="#6a7682" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="1 1.2"/>
    ` : `
      <path d="M52 34 C60 38 66 36 74 42 C80 46 84 52 88 62" fill="none" stroke="#1a1f25" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M52 34 C60 38 66 36 74 42 C80 46 84 52 88 62" fill="none" stroke="#11151a" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M50 36 C58 40 64 40 72 46 C78 50 82 56 86 64" fill="none" stroke="#c43b3b" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
      <path d="M48 38 C56 44 62 44 70 50 C76 56 80 60 84 68" fill="none" stroke="#2d8bd6" stroke-width="1.4" stroke-linecap="round" opacity="0.85"/>
      <path d="M54 32 C62 35 68 34 76 40" fill="none" stroke="#f0c04a" stroke-width="1.1" stroke-linecap="round" opacity="0.75"/>
      <path d="M14 86 H40" fill="none" stroke="#7ee787" stroke-width="0.8" opacity="0.35"/>
      <path d="M72 78 V92" fill="none" stroke="#7ee787" stroke-width="0.8" opacity="0.25"/>
    `);
  const ombres = `
      <radialGradient id="ombre-cpu" cx="35%" cy="35%" r="70%">
        <stop offset="0%" stop-color="rgba(0,0,0,0)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0.35)"/>
      </radialGradient>
      <ellipse cx="34" cy="28" rx="10" ry="7" fill="url(#ombre-cpu)" opacity="0.35"/>
      <ellipse cx="78" cy="72" rx="12" ry="10" fill="rgba(0,0,0,0.25)"/>
      <rect x="0" y="0" width="100" height="100" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="2"/>
    `;
  const perces = (hasSprite || f === "portable") ? "" : `
      <g opacity="0.35">
        ${[74,78,82,86,90,94].map(x=>[62,66,70,74,78,82,86].map(y=>`<circle cx="${x}" cy="${y}" r="0.55" fill="#05080c"/>`).join("")).join("")}
      </g>`;
  const nappesLayer = hasSprite ? "" : nappes;
  const visLayer = hasSprite ? "" : `<g opacity="0.9">${vis}</g>`;
  const cadre = hasSprite ? `<rect x="1.5" y="1.5" width="97" height="97" rx="2" fill="none" stroke="rgba(159,178,200,0.18)" stroke-width="0.5"/>` : `<g fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="0.4"><rect x="5" y="7" width="62" height="78" rx="1.2"/></g>`;
  return `<svg class="decor-details" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs>${ombres.match(/<radialGradient[\s\S]*?<\/radialGradient>/)?.[0] || ""}</defs>
    ${ombres.replace(/<radialGradient[\s\S]*?<\/radialGradient>/,"")}
    ${perces}
    ${nappesLayer}
    ${visLayer}
    ${cadre}
  </svg>`;
}

// Détails propres à chaque modèle réel : même famille, mais un intérieur qui ne
// se confond pas avec celui d'une autre machine.
function decorSpecifique(modele) {
  if (modele === "tour-bureau") { // Dell OptiPlex 7010 : PCB bleu/vert, 4 DIMM, cage disques
    return `
      <g stroke="#7fa9c9" stroke-width="0.6" fill="none" opacity="0.85">
        <path d="M10 43 C16 48 22 45 27 50 C32 55 41 53 46 58"/>
        <path d="M10 45 C17 51 23 48 29 53 C34 58 42 56 47 61"/>
      </g>
      <g stroke="#7ee787" stroke-width="0.35" fill="none" opacity="0.6">
        <path d="M19 41v26M22 41v26M25 41v26M28 41v26"/>
      </g>
      <rect x="8" y="12" width="2.4" height="27" rx="0.5" fill="#125c8a" stroke="#7fa9c9" stroke-width="0.4"/>
      <rect x="11.6" y="12" width="2.4" height="27" rx="0.5" fill="#125c8a" stroke="#7fa9c9" stroke-width="0.4"/>
      <rect x="15.2" y="12" width="2.4" height="27" rx="0.5" fill="#125c8a" stroke="#7fa9c9" stroke-width="0.4"/>
      <rect x="18.8" y="12" width="2.4" height="27" rx="0.5" fill="#125c8a" stroke="#7fa9c9" stroke-width="0.4"/>
      <path d="M8 14h13M8 37h13" stroke="#7fa9c9" stroke-width="0.5"/>
      <rect x="69" y="36" width="29" height="16" rx="1" fill="#24313e" stroke="#5c6773" stroke-width="0.6"/>
      <path d="M70 42h27M70 48h27" stroke="#34495e" stroke-width="0.6"/>
      <rect x="72" y="38" width="23" height="3" rx="0.5" fill="#141c24"/>
      <circle cx="84" cy="44" r="1.2" fill="#8d9bab"/>
      <rect x="69" y="20" width="29" height="14" rx="1" fill="#223041" stroke="#40546a" stroke-width="0.5"/>
      <path d="M72 23h22M72 27h22M72 31h22" stroke="#4a5563" stroke-width="0.5"/>
      <rect x="71" y="10" width="27" height="8" rx="1" fill="#1f2933" stroke="#5c6773" stroke-width="0.4"/>
      <g fill="#c9d3df">${[73, 76, 79, 82, 85, 88, 91, 94].map((x) => `<rect x="${x}" y="11.5" width="1.8" height="2.5" rx="0.3"/>`).join("")}</g>
      <text x="49" y="82" font-size="5" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.5">DELL</text>
    `;
  }
  if (modele === "tour-gamer") { // ASUS ROG Strix GT15 : RGB, GPUXXL, câbles gainés
    return `
      <rect x="1" y="1" width="98" height="98" rx="3" fill="none" stroke="#ff6b9d" stroke-width="0.6" opacity="0.35"/>
      <g stroke="#ff6b9d" stroke-width="0.7" opacity="0.75" fill="none">
        <path d="M4 2h28M68 2h28M4 98h28M68 98h28"/>
      </g>
      <rect x="24" y="40" width="36" height="16" rx="2" fill="#151d26" stroke="#5c6773" stroke-width="0.6"/>
      <circle cx="33" cy="48" r="5.5" fill="none" stroke="#ff6b9d" stroke-width="0.7"/>
      <circle cx="52" cy="48" r="5.5" fill="none" stroke="#ff6b9d" stroke-width="0.7"/>
      <path d="M33 43v10M28 48h10M30 45l6 6M36 45l-6 6M52 43v10M47 48h10M49 45l6 6M55 45l-6 6" stroke="#b8c7d9" stroke-width="0.5"/>
      <text x="24" y="61" font-size="4" fill="#ff6b9d" font-family="sans-serif" opacity="0.8">ROG STRIX</text>
      <g fill="#ff6b9d" opacity="0.9">
        <circle cx="83.5" cy="21" r="8" fill="none" stroke="#ff6b9d" stroke-width="0.8"/>
        <circle cx="83.5" cy="21" r="3" fill="#ff6b9d" opacity="0.25"/>
      </g>
      <g fill="#0f151c" stroke="#ff6b9d" stroke-width="0.35">
        <rect x="15" y="22" width="3" height="21" rx="0.5"/>
        <rect x="19" y="22" width="3" height="21" rx="0.5"/>
      </g>
      <g stroke="#10151c" stroke-width="2.4" fill="none" stroke-linecap="round">
        <path d="M52 30 C60 32 62 36 68 38"/>
        <path d="M52 33 C59 37 61 40 66 44"/>
      </g>
      <g stroke="#ff6b9d" stroke-width="0.5" fill="none" opacity="0.8">
        <path d="M52 28 C61 30 63 34 69 36"/>
        <path d="M52 31 C60 35 62 38 67 42"/>
      </g>
      <path d="M4 4 L26 4 L26 6 L4 18 Z" fill="#dfe8f1" opacity="0.06"/>
      <text x="5" y="95" font-size="4.5" fill="#ff6b9d" font-family="sans-serif" opacity="0.75">REPUBLIC OF GAMERS</text>
    `;
  }
  if (modele === "station-travail") { // HP Z2 Tower G5 : carte workstation, 4 DIMM, 2 cartes PCIe
    return `
      <g fill="#123a2c" stroke="#7ee787" stroke-width="0.35">
        <rect x="8" y="14" width="2.4" height="25" rx="0.5"/>
        <rect x="11.6" y="14" width="2.4" height="25" rx="0.5"/>
        <rect x="15.2" y="14" width="2.4" height="25" rx="0.5"/>
        <rect x="18.8" y="14" width="2.4" height="25" rx="0.5"/>
      </g>
      <rect x="26" y="41" width="34" height="12" rx="1" fill="#1f2933" stroke="#8d9bab" stroke-width="0.5"/>
      <rect x="28" y="43" width="22" height="8" rx="0.5" fill="#34495e"/>
      <g stroke="#5c6773" stroke-width="0.4">${[30, 33, 36, 39, 42, 45].map((x) => `<path d="M${x} 43v8"/>`).join("")}</g>
      <circle cx="55" cy="47" r="3.5" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <rect x="26" y="55" width="22" height="3" rx="0.5" fill="#263744" stroke="#7f93a6" stroke-width="0.4"/>
      <rect x="29" y="55.5" width="3" height="2" fill="#4aa3df"/>
      <rect x="34" y="55.5" width="3" height="2" fill="#4aa3df"/>
      <rect x="39" y="55.5" width="7" height="2" fill="#1a2330"/>
      <rect x="69" y="36" width="29" height="16" rx="1" fill="#24313e" stroke="#5c6773" stroke-width="0.6"/>
      <path d="M70 42h27M70 48h27" stroke="#34495e" stroke-width="0.6"/>
      <rect x="72" y="38" width="23" height="3" rx="0.5" fill="#141c24"/>
      <rect x="69" y="20" width="29" height="14" rx="1" fill="#223041" stroke="#40546a" stroke-width="0.5"/>
      <path d="M72 23h22M72 27h22M72 31h22" stroke="#4a5563" stroke-width="0.5"/>
      <g stroke="#d4af37" stroke-width="0.8" fill="none" opacity="0.7">
        <path d="M53 32 C60 34 61 39 68 42"/>
        <path d="M53 35 C59 39 60 43 66 46"/>
      </g>
      <text x="47" y="84" font-size="5" fill="#dfe8f1" font-family="sans-serif" font-weight="bold" opacity="0.55">HP Z2</text>
    `;
  }
  if (modele === "portable-pro") {
    return `
      <rect x="10" y="16" width="18" height="9" rx="1" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <text x="12" y="22.5" font-size="4" fill="#dfe8f1" font-family="sans-serif" opacity="0.75">ThinkPad</text>
      <path d="M42 16h44" stroke="#d4af37" stroke-width="1.4" opacity="0.8"/>
      <path d="M44 20h40" stroke="#c9d3df" stroke-width="0.5" opacity="0.6"/>
      <circle cx="86" cy="38" r="1.6" fill="#8d9bab"/>
    `;
  }
  if (modele === "aio-famille") {
    return `
      <rect x="39" y="7" width="22" height="11" rx="1" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <text x="42" y="14.5" font-size="4" fill="#dfe8f1" font-family="sans-serif" opacity="0.7">HP</text>
      <path d="M43 21 C44 25 48 25 49 29" stroke="#c9d3df" stroke-width="0.7" fill="none"/>
      <circle cx="78" cy="86" r="2" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
    `;
  }
  if (modele === "mini-pc") {
    return `
      <rect x="12" y="84" width="22" height="8" rx="1" fill="#1a2330" stroke="#5c6773" stroke-width="0.4"/>
      <g fill="#1a2330" stroke="#8d9bab" stroke-width="0.4">
        <rect x="14" y="85.5" width="6" height="4" rx="0.5"/>
        <rect x="22" y="85.5" width="6" height="4" rx="0.5"/>
      </g>
      <g stroke="#c9d3df" stroke-width="0.6">${[15, 17, 19, 21, 23, 25, 27].map((x) => `<path d="M${x} 15v2"/>`).join("")}</g>
      <text x="60" y="82" font-size="4.5" fill="#dfe8f1" font-family="sans-serif" opacity="0.6">NUC</text>
    `;
  }
  return "";
}

function rendreReparation() {
  const r = etat.reparation;
  const modele = identifiantModele(r.commande);
  const famille = MODELLES_PC[modele]?.famille || "tour";
  const nomModele = MODELLES_PC[modele]?.label || modele;
  const groupePc = GROUPES_PC[groupeModelePc(modele)]?.label || (famille === "portable" ? "PC portables" : "Tours de PC");

  const visAction = r.visAction || null;
  const vis = [0, 1, 2, 3].map((i) => {
    const retiree = r.visRetirees.includes(i);
    const vissee = r.visRemises.includes(i);
    const enlevee = retiree && !vissee;
    const active = visAction && visAction.index === i;
    const titre = active
      ? (visAction.mode === "poser" ? "Tournez pour revisser" : "Tournez pour dévisser")
      : (vissee ? "Vis revissée" : retiree ? "Trou de vis — revisser" : "Vis — dévisser");
    const tournevisPose = active
      ? `<span class="tournevis-sur-vis tournevis-dos" aria-hidden="true" style="transform:translate(-50%,-50%) rotate(${visAction.angle || 0}deg)"><img src="${SPRITES_OUTILS.tournevis_dos}" alt="" class="sprite-outil modele-2d" draggable="false" style="width:100%;height:100%;object-fit:contain;pointer-events:none;display:block;"></span>
         <span class="jauge-vis" aria-hidden="true"><i style="width:${Math.min(100, ((visAction.progress || 0) / 540) * 100)}%"></i></span>`
      : "";
    return `<button type="button" class="vis ${enlevee ? "retiree" : ""} ${vissee ? "vissee" : ""} ${active ? "en-action" : ""}" data-action="vis" data-index="${i}" aria-label="${titre}" title="${titre}">${svgVis(enlevee)}${tournevisPose}</button>`;
  }).join("");

  const poussiereZones = Array.isArray(r.poussiereZones) ? r.poussiereZones : [];
  const poussiere = poussiereZones.map((z, i) => {
    const nettoyee = !!z.nettoyee;
    const x = Number.isFinite(z.x) ? z.x : 20 + i * 12;
    const y = Number.isFinite(z.y) ? z.y : 20 + (i % 2) * 12;
    const rot = Number.isFinite(z.rot) ? z.rot : 0;
    const scale = Number.isFinite(z.scale) ? z.scale : 1;
    return `
    <button type="button" class="poussiere ${nettoyee ? "nettoyee" : ""}"
      data-action="poussiere" data-index="${i}" aria-label="Nettoyer la poussière ${i + 1}"
      style="left:${x}%;top:${y}%;transform:translate(-50%,-50%) rotate(${rot}deg) scale(${scale});">
      ${svgPoussiere()}
    </button>`;
  }).join("");

  const composants = r.composants.map((c) => {
    const estPanne = !!c.defectueux;
    const retire = !!c.retire;
    const remplace = !!c.remplace;
    const panneVisible = estPanne && r.diagnosticFait && !remplace
      && !(c.nom === "CPU" && r.pateAppliquee);
    const classes = [
      panneVisible ? "defectueuse" : "",
      retire ? "retiree" : "",
      remplace ? "installee" : "",
      tableEmplacements(modele, famille)[c.nom]?.fond ? "fond" : "",
    ].filter(Boolean).join(" ");
    const pos = emplacementComposant(c.nom, famille, modele);
    const style = `left:${pos.x}%;top:${pos.y}%;width:${pos.w}%;height:${pos.h}%`;
    const legende = retire ? `Emplacement ${c.nom}` : remplace ? `${c.nom} neuf` : panneVisible ? `${c.nom} — défectueux` : c.nom;
    const contenu = retire
      ? svgEmplacement()
      : (SOURCES_3D_COMPOSANTS[c.nom]
        ? `<model-viewer src="${SOURCES_3D_COMPOSANTS[c.nom]}" alt="${c.nom}"
            interaction-prompt="none"
            style="width:100%;height:100%;--poster-color:transparent;background:transparent;pointer-events:none"></model-viewer>`
        : c.nom === "Carte mère"
          ? svgCarteMere(modele, famille)
          : svgPiece(c.nom, modele));
    return `<button type="button" class="composant ${classes}" style="${style}"
      data-action="composant" data-piece="${c.nom}" title="${legende}">
      ${contenu}<span>${legende}</span></button>`;
  }).join("");

  const cpuPos = emplacementComposant("CPU", famille, modele);
  const pateStyle = `left:${cpuPos.x}%;top:${cpuPos.y + cpuPos.h + 2}%;width:${cpuPos.w}%;height:11%`;
  const classePower = `bouton-power ${r.allume ? "allume" : ""} ${famille === "portable" ? "power-portable" : "power-fixe"}`;
  const boutonPower = `<button type="button" class="${classePower}" data-action="geste" data-geste="power"
                aria-label="Bouton d'alimentation" title="Bouton d'alimentation">
      <span class="voyant-power" aria-hidden="true"></span>
      <span class="icone-power" aria-hidden="true"></span>
    </button>`;
  const srcInterieur = spriteInterieurPc(modele);
  const styleChassis = srcInterieur
    ? ` style="background:#141b22 url('${srcInterieur}') center/100% 100% no-repeat;"`
    : "";
  const interieur = r.capotOuvert
    ? `<div class="interieur vue-interieur-tour">
        <div class="chassis-interieur ${srcInterieur ? "has-photo-interieur" : ""}"${styleChassis} data-modele="${modele}">
          ${svgDecorInterieur(modele, famille)}
          ${svgDetailsInterieur(modele, famille)}
          ${composants}
          <div class="zone-nettoyage">${poussiere}</div>
          <button type="button" class="zone-pate ${r.pateAppliquee ? "faite" : ""}"
            data-action="composant" data-piece="CPU" style="${pateStyle}" title="Pâte thermique CPU">
            ${svgOutil("pate")}<span>${r.pateAppliquee ? "Pâte OK" : "CPU"}</span>
          </button>
        </div>
        <button type="button" class="capot-fermer" data-action="capot" title="Refermer le capot">
          <span class="icone-remonter">↩</span><span>Refermer le capot</span>
        </button>
      </div>`
    : `<div class="capot capot-3d">
        <div class="pc3d-slot" data-pc3d-slot>
          ${svgOrdinateur(modele)}
          <button type="button" class="pc-click-zone" data-action="capot" aria-label="Ouvrir le PC" title="Retirer les 4 vis puis ouvrir le PC"></button>
          <div class="vis-groupe vis-groupe-3d vis-sur-pc">${vis}</div>
          ${boutonPower}
        </div>
      </div>`;

  const pos = r.positionsOutils || positionsOutilsDefaut(r.mission);
  const clesOutils = Object.entries(OUTILS_PAR_CATEGORIE).flatMap(([, cles]) => cles);
  const gestesNecessaires = ["cable", "test"];
  if (r.mission?.id === "ssd") gestesNecessaires.push("sauvegarde");

  const renduObjet = (cle, type, label, icone) => {
    const p = pos[cle] || { x: 10, y: 80 };
    const enMain = r.outil === cle;
    const pose = Number.isFinite(p.a) ? p.a : 0;
    let taille = type === "outil" ? 84 : 72;
    if (cle === "tournevis") taille = 140;
    return `
      <button type="button" class="objet-bureau ${type} ${enMain ? "en-main" : ""}"
        data-action="${type === "outil" ? "outil" : "geste"}" data-outil="${type === "outil" ? cle : ""}" data-geste="${type === "geste" ? cle : ""}"
        draggable="true" aria-label="${label}" title="${label}"
        style="left:${p.x}%;top:${p.y}%;--pose:${pose}deg;width:${taille}px !important;height:${taille}px !important;min-width:${taille}px !important;min-height:${taille}px !important;max-width:${taille}px !important;max-height:${taille}px !important;transform:translate(-50%,-50%) rotate(${pose}deg) !important;">
        ${icone}<span class="etiquette-objet">${label}</span>
      </button>`;
  };

  const outils = clesOutils.map((cle) => renduObjet(cle, "outil", libelleOutil(cle, r.commande, r.cause), iconeOutil(cle, r.commande, r.cause))).join("");
  const zones = gestesNecessaires.map((id) => {
    const geste = GESTES_REPARATION[id];
    return renduObjet(id, "geste", geste.label, svgOutil(geste.icone));
  }).join("");

  const curseurStyle = r.curseur
    ? ` style="left:${r.curseur.x}px;top:${r.curseur.y}px"`
    : "";
  const symptome = r.commande?.mission?.symptome || "";
  const retour = r.erreur || r.info;
  const classeOutil = r.outil ? `outil-${estTournevis(r.outil) ? "tournevis" : r.outil}` : "";

  afficherOverlay(`
    <div class="reparation scene-reparation vue-bureau ${classeOutil}">
      <div class="bureau" data-action="bureau">
        <div class="bureau-surface">
          <div class="poste-reparation poste-reparation-focus">
            <div class="boitier modele-${modele} ${r.capotOuvert ? "ouvert" : "boitier-3d"}">
              <span class="modele-pc-nom"><span class="groupe-pc-badge">${groupePc}</span>${nomModele}</span>
              ${r.capotOuvert ? `<div class="vis-groupe">${vis}</div>` : ""}
              ${interieur}
              ${r.capotOuvert ? boutonPower : ""}
            </div>
          </div>
          <div class="boite-a-outils etabli-atelier couche-bureau" aria-label="Établi">
            <div class="outils-range">${outils}</div>
            <div class="zones-externes">${zones}</div>
          </div>
        </div>
      </div>
      <div class="bandeau-atelier">
        ${symptome ? `<p class="symptome-atelier"><strong>${r.commande.nom} :</strong> ${symptome}</p>` : ""}
        ${retour ? `<p class="${r.erreur ? "msg-erreur" : "msg-info"}">${retour}</p>` : ""}
        <p class="aide-survol" data-aide-survol></p>
        <p class="aide-outil">${aideOutil(r.outil)}</p>
      </div>
      <button type="button" class="quitter-reparation quit-discret" data-action="quitter-reparation" title="Quitter">×</button>
      <div style="position:absolute;left:10px;bottom:8px;font-size:10px;color:#7f93a6;opacity:.8;pointer-events:none">build 2026-12-07-FIX23</div>
      ${(r.outil && !r.visAction) ? `<div class="curseur-outil"${curseurStyle}>${mainTenantOutil(r.outil, r.commande, r.cause)}</div>` : ""}
    </div>
  `, "carte-reparation");
  placerModelePc3D(modele);
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(() => {
      placerModelePc3D(modele);
      requestAnimationFrame(() => placerModelePc3D(modele));
    });
  }
  if (typeof setTimeout === "function") {
    setTimeout(() => placerModelePc3D(modele), 120);
  }
}

function infoReparation(texte) {
  const r = etat.reparation;
  r.info = texte || "";
  r.erreur = "";
  journaliserJeu("reparation_action", {
    mission: r?.mission?.id,
    modele: r?.modele,
    message: r.info,
    outil: r?.outil || null,
  });
  rendreReparation();
}

function penaliserReparation(texte) {
  const r = etat.reparation;
  etat.tempsRestant = Math.max(0, etat.tempsRestant - 8000);
  etat.score = Math.max(0, etat.score - 15);
  etat.reputation = Math.max(0, etat.reputation - 10);
  r.erreur = texte || "Erreur.";
  r.info = "";
  jouerSon("erreur");
  journaliserJeu("reparation_erreur", {
    mission: r.mission?.id,
    modele: r.modele,
    message: r.erreur,
    outil: r.outil || null,
  }, "warning");
  ajouterParticules(490, 350, "#ff8a8a", "-15", 8);
  rendreReparation();
}

function prendreOutil(r, attendu, texte) {
  if (!attendu || r.outil === attendu) return true;
  infoReparation(texte || `Outil : ${libelleOutil(attendu, r.commande, r.cause).toLowerCase()}.`);
  return false;
}

function exigerSecurite(r) {
  if (r.allume || r.branche) {
    penaliserReparation("Éteignez le PC et débranchez l'alimentation avant d'intervenir à l'intérieur.");
    return false;
  }
  return true;
}

function pretPourRebranchement(r) {
  if (!r.fermetureFaite) return "Refermez le boîtier avant de rebrancher le PC.";
  if ((r.visRemises?.length || 0) < 4) return "Revissez les 4 vis avant de rebrancher le PC.";
  const manquants = reparationsEssentiellesManquantes({ ...r, rebranchementFait: true, branche: true });
  if (manquants.length) return `Terminez d'abord la réparation (${manquants.join(", ")}) avant de rebrancher le PC.`;
  return "";
}

function gererGeste(r, geste) {
  if (geste === "power") {
    if (r.allume) {
      r.allume = false;
      r.arretFait = true;
      jouerSon("power");
      infoReparation("PC éteint.");
    } else if (r.capotOuvert) {
      penaliserReparation("Refermez le boîtier avant de rallumer le PC.");
    } else if (!r.branche) {
      infoReparation("Rebranchez d'abord le câble d'alimentation avant d'allumer le PC.");
    } else {
      r.allume = true;
      jouerSon("power");
      infoReparation("PC rallumé. Vous pouvez lancer le test final.");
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
      infoReparation("Câble d'alimentation retiré.");
    } else {
      const bloque = pretPourRebranchement(r);
      if (bloque) {
        infoReparation(bloque);
        return;
      }
      r.branche = true;
      r.rebranchementFait = true;
      jouerSon("clip");
      infoReparation("Câble d'alimentation rebranché. Allumez le PC puis lancez le test final.");
    }
  } else if (geste === "sauvegarde") {
    r.sauvegardeFaite = true;
    infoReparation("Sauvegarde des données terminée sur la clé USB.");
  } else if (geste === "test") {
    if (!r.branche || !r.rebranchementFait) {
      infoReparation("Rebranchez le PC avant de lancer le test final.");
      return;
    }
    if (!r.allume) {
      infoReparation("Allumez le PC avec le bouton marche / arrêt avant de lancer le test.");
      return;
    }
    const manquants = reparationsEssentiellesManquantes(r);
    if (manquants.length) {
      infoReparation(`Il manque : ${manquants.join(", ")}.`);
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
    r.visAction = null;
    jouerSon("outil");
    r.info = `Outil en main : ${libelleOutil(r.outil, r.commande, r.cause)}.`;
    journaliserJeu("outil_selectionne", { outil: r.outil, mission: r.mission?.id, modele: r.modele });
    rendreReparation();
    return;
  }

  if (action === "geste") {
    gererGeste(r, donnees.geste);
    return;
  }

  if (action === "vis") {
    if (!estTournevis(r.outil)) {
      infoReparation("Prenez le tournevis pour manipuler les vis.");
      return;
    }
    const index = Number(donnees.index);
    if (r.visRetirees.includes(index)) {
      if (r.visRemises.includes(index)) {
        infoReparation("Cette vis est déjà revissée.");
        return;
      }
      if (r.capotOuvert) {
        infoReparation("Refermez d'abord le boîtier pour revisser les vis.");
        return;
      }
      // Mode interactif (UI) : place le tournevis sur la vis et demande de tourner.
      if (donnees.interactif) {
        r.visAction = { index, mode: "poser", angle: 0, progress: 0 };
        infoReparation("Tournevis en place : maintenez le clic et tournez la souris autour de la vis pour la revisser.");
        rendreReparation();
        return;
      }
      r.visRemises.push(index);
      jouerSon("vis");
      journaliserJeu("vis_posee", { index, total: r.visRemises.length, mission: r.mission?.id });
      if (r.visRemises.length === 4) {
        infoReparation(r.capotOuvert
          ? "Les 4 vis sont revissées. Vous pouvez refermer le boîtier."
          : "Les 4 vis sont revissées. Rebranchez l'alimentation et lancez le test final.");
      } else {
        infoReparation(`Vis revissée (${r.visRemises.length}/4).`);
      }
      rendreReparation();
      return;
    }
    if (r.capotOuvert) {
      infoReparation("Refermez d'abord le boîtier pour retirer des vis.");
      return;
    }
    if (!exigerSecurite(r)) return;
    if (donnees.interactif) {
      r.visAction = { index, mode: "retirer", angle: 0, progress: 0 };
      infoReparation("Tournevis en place : maintenez le clic et tournez la souris autour de la vis pour la dévisser.");
      rendreReparation();
      return;
    }
    r.visRetirees.push(index);
    jouerSon("vis");
    journaliserJeu("vis_retiree", { index, total: r.visRetirees.length, mission: r.mission?.id });
    if (r.visRetirees.length === 4) {
      infoReparation("Les 4 vis sont retirées. Vous pouvez ouvrir le boîtier.");
    } else {
      infoReparation(`Vis retirée (${r.visRetirees.length}/4).`);
    }
    rendreReparation();
    return;
  }

  if (action === "vis_tourner") {
    const index = Number(donnees.index);
    const va = r.visAction;
    if (!va || va.index !== index) return;
    const delta = Number(donnees.delta || 0);
    va.angle = (va.angle || 0) + delta;
    va.progress = (va.progress || 0) + Math.abs(delta);
    const objectif = 540; // ~1,5 tour de souris
    if (va.progress < objectif) {
      const btn = overlayContenu?.querySelector?.(`.vis[data-index="${index}"]`);
      if (btn) {
        const t = btn.querySelector(".tournevis-sur-vis");
        if (t) {
          const dos = t.classList.contains("tournevis-dos");
          t.style.transform = dos
            ? `translate(-50%, -50%) rotate(${va.angle}deg)`
            : `translate(-50%, -72%) rotate(${va.angle}deg)`;
        }
        const bar = btn.querySelector(".jauge-vis > i");
        if (bar) bar.style.width = Math.min(100, (va.progress / objectif) * 100) + "%";
        btn.classList.add("en-action");
      }
      return;
    }
    r.visAction = null;
    if (va.mode === "poser") {
      r.visRemises.push(index);
      jouerSon("vis");
      journaliserJeu("vis_posee", { index, total: r.visRemises.length, mission: r.mission?.id });
      const toutRevisse = r.visRemises.length === 4;
      infoReparation(toutRevisse
        ? (r.capotOuvert ? "Les 4 vis sont revissées. Vous pouvez refermer le boîtier." : "Les 4 vis sont revissées. Rebranchez l'alimentation et lancez le test final.")
        : `Vis revissée (${r.visRemises.length}/4).`);
    } else {
      r.visRetirees.push(index);
      jouerSon("vis");
      journaliserJeu("vis_retiree", { index, total: r.visRetirees.length, mission: r.mission?.id });
      infoReparation(r.visRetirees.length === 4
        ? "Les 4 vis sont retirées. Vous pouvez ouvrir le boîtier."
        : `Vis retirée (${r.visRetirees.length}/4).`);
    }
    rendreReparation();
    return;
  }

  if (action === "capot") {
    if (!r.capotOuvert) {
      if (!exigerSecurite(r)) return;
      if (r.visRetirees.length < 4) {
        infoReparation(`Retirez d'abord les 4 vis avec le tournevis (${r.visRetirees.length}/4).`);
        return;
      }
      r.capotOuvert = true;
      r.ouvertureFaite = true;
      r.fermetureFaite = false;
      jouerSon("capot");
      journaliserJeu("capot_ouvert", { mission: r.mission?.id, modele: r.modele });
      infoReparation("Capot ouvert. Cliquez sur une pièce pour l'inspecter, puis réparez la panne.");
    } else {
      r.capotOuvert = false;
      r.fermetureFaite = true;
      jouerSon("capot");
      journaliserJeu("capot_referme", { mission: r.mission?.id, modele: r.modele });
      if ((r.visRemises?.length || 0) < 4) {
        infoReparation("Capot refermé. Revissez maintenant les 4 vis avec le tournevis.");
      } else {
        infoReparation("Capot refermé et vis en place. Rebranchez le PC puis allumez-le pour le test final.");
      }
    }
    return;
  }

  if (action === "poussiere") {
    if (!exigerOuvert(r)) return;
    const zones = Array.isArray(r.poussiereZones) ? r.poussiereZones : [];
    const index = Number(donnees.index);
    const cible = Number.isFinite(index) ? zones[index] : zones.find((z) => !z.nettoyee);
    if (!zones.length || zones.every((z) => z.nettoyee)) {
      r.poussiere = 0;
      infoReparation("L'intérieur est déjà propre.");
      return;
    }
    if (r.outil !== "air") {
      infoReparation("Prenez la bombe à air pour dépoussiérer les dépôts de poussière.");
      return;
    }
    if (!cible || cible.nettoyee) {
      // en mode soufflage continu, on ignore silencieusement les zones déjà propres
      if (donnees.silencieux) return;
      infoReparation("Ce dépôt est déjà nettoyé. Visez une autre zone poussiéreuse.");
      return;
    }
    cible.nettoyee = true;
    const restantes = zones.filter((z) => !z.nettoyee).length;
    r.poussiere = restantes;
    jouerSon("air");
    if (restantes === 0) {
      infoReparation("Intérieur dépoussiéré. Tous les dépôts ont été nettoyés.");
    } else {
      infoReparation(`Dépôt nettoyé. Il reste ${restantes} dépôt${restantes > 1 ? "s" : ""} de poussière.`);
    }
    return;
  }

  if (action === "composant") {
    if (!exigerOuvert(r)) return;
    const nom = donnees.piece;
    const c = r.composants.find((x) => x.nom === nom);
    if (!c) return;
    const estPanne = !!c.defectueux;
    const attendu = outilPourPiece(nom);

    if (!r.diagnosticFait && estPanne) {
      r.diagnosticFait = true;
      jouerSon("loupe");
    }
    if (!estPanne && !c.retire && r.outil !== attendu && r.outil !== "pate") {
      infoReparation(`${nom} OK.`);
      return;
    }

    if (nom === "CPU" && r.outil === "pate") {
      if (!exigerSecurite(r)) return;
      r.pateAppliquee = true;
      jouerSon("pate");
      infoReparation("Pâte thermique appliquée.");
      return;
    }

    if (c.retire) {
      if (estPanne && !c.remplace) {
        if (!prendreOutil(r, "piece", `Prenez ${nom} neuf.`)) return;
        c.retire = false;
        c.remplace = true;
        r.ancienneRetiree = true;
        r.pieceInstallee = true;
        jouerSon("clip");
        journaliserJeu("composant_installe", { composant: nom, mission: r.mission?.id });
        infoReparation(`${nom} neuf installé.`);
      } else {
        c.retire = false;
        jouerSon("clip");
        infoReparation(`${nom} remis en place.`);
      }
      return;
    }

    if (r.outil !== attendu) {
      if (estPanne) infoReparation(`${nom} défectueux.`);
      else infoReparation(`${nom}.`);
      return;
    }
    if (!exigerSecurite(r)) return;
    c.retire = true;
    if (estPanne) {
      c.remplace = false;
      r.ancienneRetiree = true;
      r.pieceInstallee = false;
      journaliserJeu("composant_retire", { composant: nom, defectueux: true, mission: r.mission?.id });
      infoReparation(`${nom} retiré.`);
    } else {
      journaliserJeu("composant_retire", { composant: nom, defectueux: false, mission: r.mission?.id });
      infoReparation(`${nom} retiré.`);
    }
    jouerSon("clip");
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
  journaliserJeu("reparation_terminee", {
    mission: r.mission?.id,
    modele: r.modele,
    client: commande?.nom,
    piece: commande?.piece,
    intervention: !!r.intervention,
    bonusRapidite,
    score: etat.score,
    reputation: etat.reputation,
  });
  // Ne pas laisser le modèle 3D du PC visible derrière les dialogues de fin.
  cacherModelePc3D();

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
      [
        "Ah, nickel, il redémarre normalement ! Merci d'être passé.",
        "Franchement, ça me sauve la journée. Je vous laisse une bonne note au garage.",
      ],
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
    [
      "Parfait, il a l'air de refonctionner normalement. Merci pour la réparation !",
      `Vous m'avez expliqué que c'était un problème de ${r.diagnostic.titre.toLowerCase()}, c'est plus clair pour moi.`,
    ],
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
  const w = 40;
  const h = 50;
  if (!dessinerSprite(SPRITES_PERSONNAGES.donateur, x - 20 + balancement, y - h + 18, w, h)) {
    ctx.fillStyle = "#34495e";
    ctx.fillRect(x - 8, y + 10, 6, 10);
    ctx.fillRect(x + 2, y + 10, 6, 10);
    ctx.fillStyle = donateur.couleur;
    ctx.fillRect(x - 11 + balancement, y - 2, 22, 16);
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath(); ctx.arc(x + balancement, y - 10, 9, 0, Math.PI * 2); ctx.fill();
  }
  // pièce apportée (par-dessus le sprite)
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(x + 9 + balancement, y - 6, 18, 16);
  dessinerPieceCanvas(donateur.piece, x + 10 + balancement, y - 5, 16);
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
    const hx = maison.x + 34 + balancement;
    const hy = maison.y + 62;
    if (!dessinerSprite(SPRITES_PERSONNAGES.habitant, hx - 10, hy - 24, 20, 30)) {
      ctx.fillStyle = "#f2c6a0";
      ctx.beginPath(); ctx.arc(hx, hy, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#34495e";
      ctx.fillRect(hx - 7, hy + 7, 14, 18);
    }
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
  if (!dessinerSprite(SPRITES_PERSONNAGES.client, x - 17, y - 32, 34, 50)) {
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a6538f";
    ctx.fillRect(x - 10, y + 10, 20, 28);
  }
  dessinerOrdinateurCanvas(identifiantModele(etat.clientEnAttente), x + 24, y + 6, 26);

  const ratio = Math.max(0, etat.clientEnAttente.patience / PATIENCE_CLIENT_MS);
  ctx.fillStyle = "#10151c";
  ctx.fillRect(x - 20, y - 44, 40, 6);
  ctx.fillStyle = ratio > 0.5 ? "#7ee787" : ratio > 0.25 ? "#ffd166" : "#ff8a8a";
  ctx.fillRect(x - 19, y - 43, 38 * ratio, 4);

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
  ctx.beginPath(); ctx.ellipse(x, y + 18, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  const w = 34;
  const h = 50;
  const sx = x - w / 2;
  const sy = y - h + 18 + bob;
  // léger étirement jambes quand il marche (fallback visuel + sprite)
  if (!dessinerSprite(SPRITES_PERSONNAGES.stagiaire, sx, sy, w, h)) {
    ctx.fillStyle = "#2c3e50";
    ctx.fillRect(x - 8, y + 12 + bob, 6, 10 + phase * 3);
    ctx.fillRect(x + 2, y + 12 + bob, 6, 10 - phase * 3);
    ctx.fillStyle = "#4aa3df";
    ctx.fillRect(x - 11, y - 2 + bob, 22, 22);
    ctx.fillStyle = "#f2c6a0";
    ctx.beginPath(); ctx.arc(x, y - 10 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 10px sans-serif";
    ctx.fillText("S", x - 3, y + 12 + bob);
    return;
  }
  // indicateur de direction discret
  const oeilX = etat.face === "gauche" ? -4 : etat.face === "droite" ? 4 : 0;
  ctx.fillStyle = "rgba(255,255,255,0.0)";
  ctx.fillRect(x + oeilX, y, 1, 1);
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

window.addEventListener("resize", () => { try { positionnerModelePc3D(); } catch (_) {} });
window.addEventListener("scroll", () => { try { positionnerModelePc3D(); } catch (_) {} }, true);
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
  if (etat.mode === "reparation" && etat.reparation) {
    const raccourcis = ["tournevis", "pince", "air", "pate", "piece"];
    const indice = Number(touche) - 1;
    if (touche === "Escape") {
      if (etat.reparation.outil) {
        etat.reparation.outil = null;
        etat.reparation.info = "Outil reposé sur le bureau.";
        rendreReparation();
        synchroniserVue3D();
      }
      return;
    }
    if (indice >= 0 && indice < raccourcis.length) {
      gererReparation("outil", { outil: raccourcis[indice] });
      synchroniserVue3D();
      return;
    }
  }
  if (touche === "p" && !e.repeat) basculerPause();
  if (touche === "e" && !e.repeat) interagir();
});

window.addEventListener("keyup", (e) => touches.delete(normaliserTouche(e.key)));
window.addEventListener("blur", () => touches.clear());
document.getElementById("audio").addEventListener("click", basculerAudio);

// Inspecteur 3D : les onglets changent la cible sans recharger tout l'atelier.
vue3d?.addEventListener("click", (e) => {
  const action = e.target.closest?.("[data-vue3d-action]");
  if (action) {
    const nom = action.dataset.vue3dAction;
    if (nom === "recentrer") recentrerVue3D();
    else if (nom === "rotation") basculerRotationAuto();
    else if (nom === "agrandir") basculerAgrandissementVue3D();
    return;
  }
  const bouton = e.target.closest?.("[data-vue3d]");
  if (!bouton) return;
  const cible = bouton.dataset.vue3d;
  if (cible === "fermer") {
    fermerVue3D();
    return;
  }
  vue3dEtat.cible = cible;
  marquerOnglets3D();
  actualiserVue3D();
});

// Si WebGL ou le fichier local ne répond pas, on garde un message lisible
// plutôt qu'un cadre vide.
modele3d?.addEventListener("error", () => {
  const vide = document.getElementById("vue3d-vide");
  if (!vide) return;
  vide.textContent = "Rendu 3D indisponible : vérifiez que le jeu est servi en HTTP.";
  vide.classList.remove("cache");
});
modele3d?.addEventListener("load", () => {
  const vide = document.getElementById("vue3d-vide");
  if (vide) vide.classList.add("cache");
});

document.getElementById("commandes-list").addEventListener("click", (e) => {
  const item = e.target.closest("li[data-cmd]");
  if (!item || etat.mode !== "jeu") return;
  etat.commandeActiveId = Number(item.dataset.cmd);
  majCarnet();
});

// Vissage/dévissage interactif : maintenir le clic sur une vis et tourner la souris.
let dragVis = null;
// Bombe à air : maintenir clic gauche pour souffler et nettoyer la poussière au passage.
let dragAir = null;

function pointDansInterieurPc(clientX, clientY) {
  const interieur = overlay.querySelector?.(".chassis-interieur");
  if (!interieur) return false;
  const r = interieur.getBoundingClientRect();
  return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
}

function pointEmboutAir(clientX, clientY) {
  // Embout de la bombe à air (buse visible du sprite), outil centré sur la souris.
  return { x: clientX + 12, y: clientY - 30 };
}

function afficherJetAir(clientX, clientY, visible) {
  const scene = overlay.querySelector?.(".scene-reparation") || overlay;
  if (!scene) return;
  let jet = scene.querySelector?.(".jet-air");
  if (!jet) {
    jet = document.createElement("div");
    jet.className = "jet-air";
    jet.innerHTML = `
      <span class="jet-air-cone"></span>
      <span class="jet-air-puff p1"></span>
      <span class="jet-air-puff p2"></span>
      <span class="jet-air-puff p3"></span>`;
    scene.appendChild(jet);
  }
  const rect = scene.getBoundingClientRect?.() || { left: 0, top: 0 };
  const p = pointEmboutAir(clientX, clientY);
  jet.style.left = (p.x - rect.left) + "px";
  jet.style.top = (p.y - rect.top) + "px";
  jet.classList.toggle("visible", !!visible);
}

function nettoyerPoussiereAuJet(clientX, clientY) {
  if (etat.mode !== "reparation" || !etat.reparation) return;
  const r = etat.reparation;
  if (r.outil !== "air" || !r.capotOuvert) return;
  const p = pointEmboutAir(clientX, clientY);
  // Tester plusieurs points le long du jet (pas seulement sous la souris).
  const points = [
    [0, 0], [14, -6], [30, -12], [48, -18], [68, -24], [90, -30],
    [10, 4], [28, -4], [46, -10], [66, -18]
  ];
  const zones = Array.isArray(r.poussiereZones) ? r.poussiereZones : [];
  let nettoye = 0;
  for (const [dx, dy] of points) {
    const el = document.elementFromPoint(p.x + dx, p.y + dy);
    const btn = el?.closest?.('[data-action="poussiere"]');
    if (!btn) continue;
    const idx = Number(btn.dataset.index);
    const cible = zones[idx];
    if (!cible || cible.nettoyee) continue;
    cible.nettoyee = true;
    btn.classList.add("nettoyee");
    nettoye++;
  }
  if (!nettoye) return;
  r.poussiere = zones.filter((z) => !z.nettoyee).length;
  jouerSon("air");
  const info = overlay.querySelector?.(".bandeau-atelier .msg-info, .bandeau-atelier .msg-erreur");
  if (r.poussiere === 0) {
    infoReparation("Intérieur dépoussiéré. Tous les dépôts ont été nettoyés.");
    if (info) { info.textContent = r.erreur || r.info; info.className = r.erreur ? "msg-erreur" : "msg-info"; }
  } else {
    r.info = `Soufflage en cours... il reste ${r.poussiere} dépôt${r.poussiere > 1 ? "s" : ""} de poussière.`;
    r.erreur = "";
    if (info) { info.textContent = r.info; info.className = "msg-info"; }
  }
}
overlay.addEventListener("pointerdown", (e) => {
  if (etat.mode !== "reparation" || !etat.reparation) return;
  const r = etat.reparation;

  // Bombe à air : clic gauche maintenu = souffler en continu (seulement à l'intérieur du PC ouvert).
  if (r.outil === "air" && e.button === 0) {
    const dansPc = r.capotOuvert && pointDansInterieurPc(e.clientX, e.clientY);
    const embout = pointEmboutAir(e.clientX, e.clientY);
    const emboutDansPc = r.capotOuvert && pointDansInterieurPc(embout.x, embout.y);
    if (dansPc || emboutDansPc) {
      e.preventDefault();
      dragAir = { pointerId: e.pointerId, actif: true };
      overlay.setPointerCapture?.(e.pointerId);
      afficherJetAir(e.clientX, e.clientY, true);
      nettoyerPoussiereAuJet(e.clientX, e.clientY);
      return;
    }
    // Hors du PC : clic gauche = poser la bombe sur le bureau.
    if (!e.target.closest?.('[data-action]:not(.bureau)')) {
      const bureau = e.target.closest?.(".bureau-surface");
      if (bureau) {
        e.preventDefault();
        const rect = bureau.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        r.positionsOutils = r.positionsOutils || {};
        r.positionsOutils.air = { x: Math.max(2, Math.min(94, x)), y: Math.max(2, Math.min(94, y)) };
        r.outil = null;
        r.visAction = null;
        r.info = "Bombe à air posée sur le bureau.";
        rendreReparation();
        synchroniserVue3D();
        return;
      }
    }
  }

  const vis = e.target.closest?.('[data-action="vis"]');
  if (!vis) return;
  if (!estTournevis(r.outil)) return; // le click affichera le message
  const index = Number(vis.dataset.index);
  if (r.visRetirees.includes(index) && r.visRemises.includes(index)) return;
  if (!r.visRetirees.includes(index) && r.capotOuvert) return;
  if (r.visRetirees.includes(index) && !r.visRemises.includes(index) && r.capotOuvert) return;
  e.preventDefault();
  const rect = vis.getBoundingClientRect();
  dragVis = {
    index,
    cx: rect.left + rect.width / 2,
    cy: rect.top + rect.height / 2,
    lastAngle: Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2)),
    pointerId: e.pointerId,
    moved: false,
  };
  // Place le tournevis sur la vis (sans reset si déjà en action sur cette vis)
  if (!(r.visAction && r.visAction.index === index)) {
    gererReparation("vis", { index: String(index), interactif: "1" });
  }
  overlay.setPointerCapture?.(e.pointerId);
});
overlay.addEventListener("pointermove", (e) => {
  if (dragAir && e.pointerId === dragAir.pointerId) {
    const embout = pointEmboutAir(e.clientX, e.clientY);
    const emboutDansPc = etat.reparation?.capotOuvert && pointDansInterieurPc(embout.x, embout.y);
    afficherJetAir(e.clientX, e.clientY, !!emboutDansPc);
    if (emboutDansPc) nettoyerPoussiereAuJet(e.clientX, e.clientY);
    // garder le curseur outil synchronisé
    const scene = overlay.querySelector?.(".scene-reparation") || overlay;
    const rect = scene.getBoundingClientRect?.() || { left: 0, top: 0 };
    if (etat.reparation) etat.reparation.curseur = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const curseur = overlay.querySelector?.(".curseur-outil");
    if (curseur && !etat.reparation?.visAction) {
      curseur.classList.remove("cache");
      curseur.style.left = `${e.clientX - rect.left}px`;
      curseur.style.top = `${e.clientY - rect.top}px`;
    }
    return;
  }
  if (!dragVis || e.pointerId !== dragVis.pointerId) return;
  if (etat.mode !== "reparation" || !etat.reparation?.visAction) return;
  const angle = Math.atan2(e.clientY - dragVis.cy, e.clientX - dragVis.cx);
  let delta = (angle - dragVis.lastAngle) * 180 / Math.PI;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  dragVis.lastAngle = angle;
  if (Math.abs(delta) < 0.5) return;
  dragVis.moved = true;
  gererReparation("vis_tourner", { index: String(dragVis.index), delta: String(delta) });
});
function finirDragVis(e) {
  if (!dragVis || (e && e.pointerId !== undefined && e.pointerId !== dragVis.pointerId)) return;
  dragVis = null;
}
function finirDragAir(e) {
  if (!dragAir || (e && e.pointerId !== undefined && e.pointerId !== dragAir.pointerId)) return;
  dragAir = null;
  const jet = overlay.querySelector?.(".jet-air");
  if (jet) jet.classList.remove("visible");
}
overlay.addEventListener("pointerup", (e) => { finirDragAir(e); finirDragVis(e); });
overlay.addEventListener("pointercancel", (e) => { finirDragAir(e); finirDragVis(e); });

overlay.addEventListener("click", (e) => {
  // `.bureau` sert de fond : on l'ignore pour trouver un vrai objet interactif.
  const bouton = e.target.closest?.("[data-action]:not(.bureau)");
  if (!bouton) {
    const bureau = e.target.closest?.(".bureau-surface");
    if (bureau && etat.reparation?.outil) {
      const rect = bureau.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      const cle = etat.reparation.outil;
      etat.reparation.positionsOutils = etat.reparation.positionsOutils || {};
      etat.reparation.positionsOutils[cle] = { x: Math.max(2, Math.min(94, x)), y: Math.max(2, Math.min(94, y)) };
      etat.reparation.outil = null;
      etat.reparation.visAction = null;
      rendreReparation();
      synchroniserVue3D();
    }
    return;
  }
  const action = bouton.dataset.action;
  // Vis gérée par pointerdown/move quand tournevis en main (rotation souris).
  if (action === "vis" && etat.mode === "reparation" && etat.reparation && estTournevis(etat.reparation.outil)) {
    // si pas de drag actif (simple clic), le pointerdown a déjà posé le tournevis; on ne fait rien.
    return;
  }
  // Poussière gérée en continu au pointerdown/move quand la bombe à air est en main.
  if (action === "poussiere" && etat.mode === "reparation" && etat.reparation?.outil === "air") {
    return;
  }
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
  } else if (action === "vue-3d") {
    if (etat.reparation) {
      const cible = etat.reparation.outil
        ? "outil"
        : etat.reparation.pieceVue3d
          ? "piece"
          : "pc";
      ouvrirVue3D(cible);
    }
  } else if (["outil",  "geste", "vis", "capot", "poussiere", "composant"].includes(action)) {
    if (action === "outil" && etat.reparation) {
      const scene = overlay.querySelector?.(".scene-reparation");
      const rect = scene?.getBoundingClientRect?.();
      if (rect) {
        etat.reparation.curseur = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      }
    }
    if (action === "composant" && etat.reparation) {
      etat.reparation.pieceVue3d = bouton.dataset.piece;
    }
    gererReparation(action, bouton.dataset);
    synchroniserVue3D();
  }
});

// L'outil choisi suit la souris dans l'atelier, comme un vrai outil en main.
overlay.addEventListener("mousemove", (e) => {
  const curseur = overlay.querySelector?.(".curseur-outil");
  const scene = overlay.querySelector?.(".scene-reparation") || overlay;
  const rect = scene.getBoundingClientRect?.() || { left: 0, top: 0 };
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  if (etat.reparation) etat.reparation.curseur = { x, y };
  if (!curseur) return;
  // Pendant le vissage, on cache le curseur "outil en main" (le tournevis est sur la vis).
  if (etat.reparation?.visAction) {
    curseur.classList.add("cache");
    return;
  }
  curseur.classList.remove("cache");
  curseur.style.left = `${x}px`;
  curseur.style.top = `${y}px`;
});

// Au survol d'une pièce, le bandeau explique son état et l'action possible.
overlay.addEventListener("pointerover", (e) => {
  const zone = overlay.querySelector?.("[data-aide-survol]");
  if (!zone) return;
  const piece = e.target.closest?.(".composant[data-piece]");
  if (!piece || !etat.reparation) {
    zone.textContent = "";
    return;
  }
  const nom = piece.dataset.piece;
  const c = etat.reparation.composants.find((x) => x.nom === nom);
  let texte = nom;
  if (c?.remplace) texte += " — remplacée, en bon état";
  else if (c?.retire) texte += " — emplacement vide : installez la pièce neuve";
  else if (c?.defectueux && !etat.reparation.diagnosticFait) texte += " — cliquez pour l'inspecter";
  else if (c?.defectueux) texte += " — défectueuse : retirez-la avec l'outil adapté";
  else texte += " — en bon état, inspectez-la si besoin";
  zone.textContent = texte;
});

// Glisser-déposer : on peut saisir un outil et le déposer sur une zone du PC.
overlay.addEventListener("dragstart", (e) => {
  const bouton = e.target.closest?.("[data-action='outil']");
  if (!bouton || !etat.reparation) return;
  const cle = bouton.dataset.outil;
  if (!cle) return;
  etat.reparation.outil = cle;
  overlay.querySelectorAll?.(".outil.actif").forEach((el) => el.classList.remove("actif"));
  bouton.classList.add("actif");
  synchroniserVue3D();
  let curseur = overlay.querySelector?.(".curseur-outil");
  if (!curseur) {
    curseur = document.createElement("div");
    curseur.className = "curseur-outil";
    (overlay.querySelector(".scene-reparation") || overlay.querySelector(".carte.reparation"))?.appendChild(curseur);
    const scene = overlay.querySelector?.(".scene-reparation");
    const rect = scene?.getBoundingClientRect?.();
    if (rect) {
      curseur.style.left = `${e.clientX - rect.left}px`;
      curseur.style.top = `${e.clientY - rect.top}px`;
    }
  }
  curseur.innerHTML = mainTenantOutil(cle, etat.reparation.commande, etat.reparation.cause);
  try { e.dataTransfer?.setData("text/plain", cle); } catch (_) {}
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "copy";
    const img = bouton.querySelector(".modele-2d");
    if (img && img.getBoundingClientRect) {
      const r = img.getBoundingClientRect();
      e.dataTransfer.setDragImage(img, Math.max(10, r.width / 2), Math.max(10, r.height / 2));
    } else if (img) {
      e.dataTransfer.setDragImage(img, 20, 20);
    }
  }
});

overlay.addEventListener("dragover", (e) => {
  if (!etat.reparation) return;
  const curseur = overlay.querySelector?.(".curseur-outil");
  if (curseur) {
    const scene = overlay.querySelector?.(".scene-reparation") || overlay;
    const rect = scene.getBoundingClientRect?.() || { left: 0, top: 0 };
    curseur.style.left = `${e.clientX - rect.left}px`;
    curseur.style.top = `${e.clientY - rect.top}px`;
  }
  const cible = e.target.closest?.("[data-action]");
  const action = cible?.dataset?.action;
  if ([ "geste", "vis", "capot", "poussiere", "composant", "bureau"].includes(action) || e.target.closest?.(".bureau-surface")) {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  }
});

overlay.addEventListener("drop", (e) => {
  if (!etat.reparation) return;
  const cle = e.dataTransfer?.getData("text/plain");
  const cible = e.target.closest?.("[data-action]");
  const action = cible?.dataset?.action;
  if ([ "geste", "vis", "capot", "poussiere", "composant"].includes(action)) {
    e.preventDefault();
    if (cle && OUTILS_INFO[cle]) etat.reparation.outil = cle;
    if (action === "composant" && cible.dataset?.piece) etat.reparation.pieceVue3d = cible.dataset.piece;
    gererReparation(action, cible.dataset);
    synchroniserVue3D();
    return;
  }
  const bureau = e.target.closest?.(".bureau-surface");
  if (bureau && cle) {
    e.preventDefault();
    const rect = bureau.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    etat.reparation.positionsOutils = etat.reparation.positionsOutils || {};
    etat.reparation.positionsOutils[cle] = { x: Math.max(2, Math.min(94, x)), y: Math.max(2, Math.min(94, y)) };
    etat.reparation.outil = null;
    rendreReparation();
  }
});

nouvellePartie();
majHud();
requestAnimationFrame(boucle);
