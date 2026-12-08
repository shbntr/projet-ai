# Le Stagiaire du Garage Numérique

> Jeu 2D en HTML/CSS/JavaScript pur : incarnez un stagiaire au Garage Numérique pendant
> 7 jours. Monde explorable avec caméra, dialogues, missions variées et réparations libres et réalistes.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-green.svg)](CHANGELOG.md)

## Sommaire

- [À propos](#à-propos)
- [Fonctionnalités](#fonctionnalités)
- [Prérequis](#prérequis)
- [Installation](#installation)
- [Configuration](#configuration)
- [Utilisation](#utilisation)
- [Le jeu](#le-jeu)
- [Structure du projet](#structure-du-projet)
- [Tests](#tests)
- [Contribution](#contribution)
- [Licence](#licence)
- [Auteurs](#auteurs)

## À propos

Un petit jeu de gestion en 2D, sans framework ni serveur de build : incarnez le stagiaire
d'un garage informatique pendant 7 journées de 3 minutes. Accueillez les clients, recevez
les pièces apportées par le quartier, puis réparez de vrais modèles de PC dans un atelier
en vue première personne où chaque outil se saisit et se pose librement sur le bureau.
Un inspecteur 3D local permet de manipuler chaque machine, outil et composant.

## Fonctionnalités

- Monde 2D de 1600×900 avec caméra, mini-carte, animation et ambiance jour/nuit
- Système de dialogues avec réponses au clavier ou à la souris
- 7 types de missions clients (RAM, SSD, ventilateur, alimentation, carte graphique, câbles,
  pâte thermique) + interventions à domicile
- Atelier libre : PC au centre du bureau, cinq outils posés à côté, saisissables au clic ou
  par glisser-déposer, déplaçables et reposables où l'on veut
- Toutes les pièces internes sont cliquables : on peut les inspecter, les retirer et les
  remettre, avec l'outil adapté, dans l'ordre souhaité. Les pièces changent de forme selon la
  machine : DIMM de bureau ou SO-DIMM de portable, SSD 2,5" ou barrette M.2, ventilateur axial
  ou soufflante, carte graphique gaming ou workstation
- Outils, pièces et ordinateurs modélisés en 2D (SVG dans l'interface, formes dessinées sur le canvas)
- **Inspecteur 3D** intégré à l'atelier : trois onglets (PC, outil, pièce) affichent les modèles
  GLTF/GLB locaux avec rotation et zoom, plus des boutons Recentrer, Rotation auto et Agrandir.
  Le panneau se met à jour quand on prend un outil ou qu'on inspecte un composant
- 6 modèles de PC : Dell OptiPlex 7010, Lenovo ThinkPad T480, HP Pavilion 24 All-in-One,
  ASUS ROG Strix GT15, HP Z2 Tower G5 et Intel NUC 11 Pro (CAO officielle), chacun avec sa carte
  mère, ses slots (DIMM, PCIe, M.2), ses cartes filles et son câblage propres
- Dons apportés par les habitants au garage, réception par le stagiaire puis rangement dans le stock de l'entreprise
- Collisions avec le mobilier, les maisons et les arbres ; décorations variées dans le garage et le quartier
- Score, réputation, patience des clients et des donateurs, réserve payante, café, pause et record local
- Audio synthétisé avec WebAudio, sans fichier externe : sons d'outils, de vis, de capot,
  d'air comprimé et de test, en plus des mélodies de mission

## Prérequis

- [Node.js](https://nodejs.org/) >= 18 (uniquement pour lancer les tests)
- [Git](https://git-scm.com/)
- Un navigateur moderne (Chrome, Firefox, Edge…)
- Python 3 (facultatif, pour servir les fichiers localement)

## Installation

```bash
# Cloner le dépôt
git clone https://github.com/<utilisateur>/<projet>.git

# Se placer dans le dossier
cd <projet>
```

Aucune dépendance npm n'est à installer : le jeu est composé de `index.html`, `style.css`
et `game.js`. Le composant `<model-viewer>` est déjà vendorisé dans `vendor/`, et les
modèles 3D libres sont dans `assets/3d/` (voir `assets/3d/SOURCES.md`).

## Configuration

Aucune variable d'environnement n'est nécessaire. Le jeu mémorise localement le record
et la préférence son via `localStorage` (`garage_record`, `garage_audio`).

## Utilisation

```bash
# Lancer le serveur applicatif Python (sert le jeu + reçoit les logs)
python3 server.py --host 127.0.0.1 --port 8000

# Puis ouvrir http://localhost:8000 dans le navigateur
```

Les actions du jeu (démarrage, accueil, réparation, erreurs, etc.) sont envoyées à `POST /api/log`
et écrites dans les logs du serveur Python.

Un serveur HTTP est nécessaire : `<model-viewer>` est chargé comme module JavaScript et
les fichiers GLTF sont récupérés par le navigateur. Ouvrir `index.html` en `file://`
affiche le jeu 2D, mais l'inspecteur 3D reste indisponible.

## Le jeu

Ouvrez `index.html` dans un navigateur après avoir lancé `python3 server.py`.

- **Déplacement** : flèches ou `ZQSD` · **Action** : `E` · **Dialogue** : `Entrée`, réponses `1`–`7`
  · **Pause** : `P` · **Commande active** : clic dans le carnet.
- Le garage contient un comptoir, un point de dons, un atelier, une réserve et une machine à café. La porte
  mène à un quartier avec six habitants ; la caméra suit le stagiaire et une mini-carte aide à s'orienter.
  Le mobilier, les maisons et les arbres sont solides : le stagiaire glisse le long des obstacles.
- Chaque journée dure 3 minutes (09:00 → 18:00) avec un quota de clients, pièces reçues et rangées,
  et réparations. Les clients et les donateurs ont une barre de patience : s'ils partent, la réputation baisse.
- Au **comptoir**, le client décrit seulement un symptôme (« mon PC chauffe », « il rame »,
  « il ne démarre plus ») : c'est au technicien d'inspecter les pièces dans le PC ouvert pour
  trouver la panne. Le client ne donne jamais le nom de la pièce à changer.
  Accepter la mission rapporte des points.
- Au **point de dons**, un habitant vient vous confier la pièce dont vous avez besoin : recevez-la
  (elle passe en « à ranger »), puis rangez-la dans le stock via la réserve. Un don non reçu revient plus tard.
- Chez un **habitant**, vous pouvez prendre des nouvelles ou l'aider à domicile
  (mission bonus dès le jour 3). Les interventions rapportent 40 points et ouvrent
  le même poste de réparation, avec un diagnostic de panne à domicile.
- Le carnet affiche le symptôme du client, jamais la pièce à remplacer. Depuis
  l'atelier, un bouton permet de revenir au garage sans terminer la réparation.
- À l'**atelier**, la réparation est **libre** : le bureau est vu à la première personne, le PC est
  au centre et les 5 outils (tournevis, pince, bombe à air, pâte thermique, pièce neuve) sont posés
  autour. Cliquez sur un outil pour le prendre en main, cliquez sur le bureau pour le reposer où vous
  voulez, ou glissez-déposez-le directement sur la zone du PC à traiter. Une main dessinée tient
  l'outil et suit la souris ; les zones actionnables s'illuminent selon l'outil tenu. Le bureau est
  éclairé comme une paillasse, avec un tapis antistatique sous le PC.
- Raccourcis d'atelier : `1` à `5` prennent directement un outil, `Échap` le repose. Le survol d'une
  pièce affiche son état dans le bandeau sans révéler la panne.
- Le bouton **Inspecteur 3D** du bandeau ouvre un panneau flottant avec les onglets
  **PC**, **Outil** et **Pièce**. Le modèle se fait tourner à la souris ; les onglets
  s'actualisent quand on prend un outil ou qu'on clique sur un composant. Les modèles de PC
  sont des proxies libres, pas des scans exacts des machines (voir `assets/3d/SOURCES.md`).
- Les actions sont **libres** : éteignez et débranchez le PC, dévissez les quatre vis, ouvrez le
  capot, cliquez sur une pièce pour l'inspecter. La pièce en panne se révèle alors en rouge. Toute
  pièce peut être retirée puis remise avec l'outil adapté (pince pour la RAM et les câbles, tournevis
  pour le stockage, l'alimentation, la carte graphique et le ventilateur), même si elle est saine.
  Nettoyez à la bombe à air, appliquez la pâte sur le CPU, installez la pièce neuve sur son
  emplacement vide, puis refermez le capot : les vis encore retirées sont revissées automatiquement.
- Le bandeau sous le bureau rappelle le **symptôme du client**, le dernier message de l'atelier et
  l'aide de l'outil en main. Une mauvaise manipulation coûte 8 secondes, 15 points et 10 points de
  réputation ; le tapis et le bracelet antistatiques restent disponibles mais facultatifs.
- Le boîtier ouvert montre **toutes les pièces du modèle réel** (carte mère, CPU, RAM, stockage,
  carte graphique, alimentation, ventilateur, câbles, écran, batterie selon le châssis), placées
  selon son agencement interne. Le test final vérifie l'essentiel : pièce réparée, boîtier refermé,
  alimentation rebranchée et PC allumé.
- Une panne de **pâte thermique desséchée** peut aussi être diagnostiquée : elle cible le CPU,
  ne consomme aucune pièce de remplacement et se traite avec le tube de pâte thermique.
- La **réserve** sert à ranger les dons reçus (+5 points par pièce, comptés dans l'objectif) ou à
  acheter une pièce contre 10 points (achat non compté dans l'objectif).
- Le **café** rend 15 secondes une fois par jour. Le score final, la réputation et le record sont sauvegardés localement.
- Remplissez les objectifs avant 18:00 pour passer au jour suivant ; un échec permet de rejouer la journée.
- Au bout du jour 7, le stage est terminé.

## Structure du projet

```text
projet-ai/
├── tests/                    # Harnais Node de vérification
│   ├── test-reparation.js    # Parcours complet d'une réparation réaliste
│   ├── test-vis-historique.js# Cycle tournevis / capot / remplacement libre
│   └── test-assets-3d.js     # Présence et validité des modèles 3D
├── assets/3d/                # Modèles GLTF/GLB libres et leurs crédits
│   ├── outils/               # Tournevis, pince, bombe à air, pâte thermique
│   ├── composants/           # Carte mère, CPU, RAM, stockage, GPU, etc.
│   ├── pc/                   # Proxies 3D des six machines
│   └── SOURCES.md            # Auteurs, licences et URL de chaque fichier
├── vendor/                   # model-viewer vendorisé + sa licence BSD-3
├── index.html                # Page du jeu 2D, interface et inspecteur 3D
├── style.css                 # Styles du jeu, de l'overlay et du panneau 3D
├── game.js                   # Logique du jeu (moteur, missions, modèles 2D/3D)
└── README.md                 # Ce fichier
```

## Tests

Aucune dépendance externe n'est requise :

```bash
node --check game.js
node tests/test-reparation.js
node tests/test-vis-historique.js
node tests/test-assets-3d.js
```

Le harnais `tests/test-reparation.js` vérifie que les six modèles de PC produisent
des SVG distincts, que la boîte contient 5 outils simplifiés, puis parcourt
une réparation **libre** (sécurité, ouverture au tournevis, inspection directe des pièces,
nettoyage, pince, pièce neuve, test final), y compris le refus du test final tant que la liste de
contrôle est incomplète. Il vérifie également le parcours réel : accepter un client, ouvrir l'atelier
(refus sans commande ou sans stock), quitter l'atelier et ouvrir une intervention à domicile, puis
réalise la réparation « pâte thermique » jusqu'au test final et à la consommation du tube.

`tests/test-vis-historique.js` couvre le cycle complet du tournevis et du capot : refus
d'intervention sous tension, retrait des quatre vis, garde-fou de revissage capot ouvert,
retrait/remise d'une pièce saine, diagnostic et remplacement de la RAM, revissage automatique,
rebranchement, test final, et affichage des messages d'atelier.

`tests/test-assets-3d.js` vérifie que les 23 modèles référencés par `game.js` existent,
que les GLB ont un en-tête `glTF` valide, que les glTF texte sont en version 2.0 et que
leurs tampons et textures sont présents, ainsi que le vendor de `model-viewer` et le
fichier de crédits `assets/3d/SOURCES.md`. Il contrôle aussi que le NUC 11 Pro pointe
vers sa CAO exacte et que les boutons Recentrer / Rotation auto / Agrandir sont présents.

## Sauvegarde

Le projet est versionné avec Git. Une archive complète (fichiers et historique Git) est
également conservée dans `/home/visiteur/workspace/sauvegardes/`.

## Contribution

Les contributions sont les bienvenues !

1. Forkez le projet
2. Créez une branche (`git checkout -b feature/ma-fonctionnalite`)
3. Committez vos changements (`git commit -m "Ajout d'une fonctionnalité"`)
4. Poussez la branche (`git push origin feature/ma-fonctionnalite`)
5. Ouvrez une pull request

## Licence

Le code du jeu est distribué sous licence [MIT](LICENSE).

Les modèles 3D de `assets/3d/` ne sont pas couverts par la licence MIT du code : ils
restent sous leurs licences d'origine (principalement CC0) ou, pour le NUC 11 Pro, sous
la propriété d'Intel/ASUS (fichier CAO officiel téléchargé gratuitement).
Les auteurs, licences et URL sont listés dans [`assets/3d/SOURCES.md`](assets/3d/SOURCES.md).
`<model-viewer>` est distribué sous BSD-3-Clause (voir `vendor/model-viewer.LICENSE.txt`).

## Auteurs

- [Votre nom](https://github.com/votre-profil) — rôle principal
