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

Expliquez ici le contexte et l'objectif du projet : quel problème il résout, pour qui, et quels sont les choix techniques principaux.

## Fonctionnalités

- Monde 2D de 1600×900 avec caméra, mini-carte, animation et ambiance jour/nuit
- Système de dialogues avec réponses au clavier ou à la souris
- 7 types de missions clients (RAM, SSD, ventilateur, alimentation, carte graphique, câbles,
  pâte thermique) + interventions à domicile
- Réparation réaliste : débrancher, saisir le tournevis magnétique, retirer les vis une par une
  dans une boîte dédiée, ouvrir le capot, nettoyer la poussière, retirer l'ancienne pièce,
  installer la nouvelle, reprendre les vis pour revisser et tester
- Outils, pièces et ordinateurs modélisés en 2D (SVG dans l'interface, formes dessinées sur le canvas)
- 6 modèles de PC distincts pour les missions : tour de bureau, portable professionnel,
  PC tout-en-un, tour gamer RGB, station de travail et mini-PC
- Dons apportés par les habitants au garage, réception par le stagiaire puis rangement dans le stock de l'entreprise
- Collisions avec le mobilier, les maisons et les arbres ; décorations variées dans le garage et le quartier
- Score, réputation, patience des clients et des donateurs, réserve payante, café, pause et record local
- Audio synthétisé avec WebAudio, sans fichier externe : sons d'outils, de vis, de capot,
  d'air comprimé et de test, en plus des mélodies de mission
- Script `scraper.py` pour extraire titre, liens et texte d'une URL

## Prérequis

- [Node.js](https://nodejs.org/) >= 18 (ou tout autre runtime pertinent)
- [Git](https://git-scm.com/)
- Un navigateur moderne (Chrome, Firefox, Edge…)
- Python 3 (facultatif, pour servir les fichiers localement)

## Installation

```bash
# Cloner le dépôt
git clone https://github.com/<utilisateur>/<projet>.git

# Se placer dans le dossier
cd <projet>

# Installer les dépendances
npm install
```

## Configuration

Créez un fichier `.env` à la racine du projet à partir du modèle fourni :

```bash
cp .env.example .env
```

Puis renseignez les variables nécessaires :

| Variable        | Description                 | Valeur par défaut |
| --------------- | --------------------------- | ----------------- |
| `PORT`          | Port d'écoute du serveur    | `3000`            |
| `API_KEY`       | Clé d'accès à l'API externe | —                 |

## Utilisation

```bash
# Démarrer l'application
npm start

# Mode développement (rechargement automatique)
npm run dev

# Scraper une URL (titre, liens et extrait de texte, sans dépendance)
python3 scraper.py https://exemple.com

# Lancer le jeu : ouvrir index.html, ou servir le dossier puis aller sur http://localhost:8000
python3 -m http.server 8000
```

Description courte de la commande principale et de ce qu'il faut faire ensuite (ex. : ouvrir `http://localhost:3000`).

## Le jeu

Ouvrez `index.html` dans un navigateur (ou utilisez `python3 -m http.server 8000`).

- **Déplacement** : flèches ou `ZQSD` · **Action** : `E` · **Dialogue** : `Entrée`, réponses `1`–`7`
  · **Pause** : `P` · **Commande active** : clic dans le carnet.
- Le garage contient un comptoir, un point de dons, un atelier, une réserve et une machine à café. La porte
  mène à un quartier avec six habitants ; la caméra suit le stagiaire et une mini-carte aide à s'orienter.
  Le mobilier, les maisons et les arbres sont solides : le stagiaire glisse le long des obstacles.
- Chaque journée dure 3 minutes (09:00 → 18:00) avec un quota de clients, pièces reçues et rangées,
  et réparations. Les clients et les donateurs ont une barre de patience : s'ils partent, la réputation baisse.
- Au **comptoir**, le client décrit seulement un symptôme (« mon PC chauffe », « il rame »,
  « il ne démarre plus ») : c'est au technicien de formuler une hypothèse, puis de la confirmer
  avec la loupe dans le PC ouvert. Le client ne donne jamais le nom de la pièce à changer.
  Accepter la mission rapporte des points.
- Au **point de dons**, un habitant vient vous confier la pièce dont vous avez besoin : recevez-la
  (elle passe en « à ranger »), puis rangez-la dans le stock via la réserve. Un don non reçu revient plus tard.
- Chez un **habitant**, vous pouvez prendre des nouvelles ou l'aider à domicile
  (mission bonus dès le jour 3). Les interventions rapportent 40 points et ouvrent
  le même poste de réparation, avec un diagnostic de panne à domicile.
- Le carnet affiche le symptôme du client, jamais la pièce à remplacer. Depuis
  l'atelier, un bouton permet de revenir au garage sans terminer la réparation.
- À l'**atelier**, la réparation est **libre** : le poste affiche le diagnostic probable déduit du
  symptôme (RAM instable, SSD usé, ventilateur défectueux, alimentation HS, etc.) et une boîte à
  outils complète est toujours ouverte.
  avec 16 objets répartis en 5 compartiments (4 tournevis PH1/PH2/plat/Torx, pince à épiler,
  pinceau, bombe à air, pâte thermique, tapis et bracelet antistatiques, câble secteur, multimètre,
  clé USB, loupe, écran de test, pièce neuve). Prenez un outil puis cliquez sur la pièce ou la zone
  du PC à traiter : le bouton d'arrêt, la prise secteur, le plan de travail, le point de terre, le
  port USB, le point de test ou l'écran de contrôle. Aucun ordre n'est imposé, mais ouvrir un PC
  allumé ou sans protection est sanctionné. Le capot ne s'ouvre qu'après retrait des 4 vis ; le
  boîtier ouvert montre **toutes les pièces du modèle** (carte mère, CPU, RAM, stockage, carte
  graphique, alimentation, ventilateur, câbles, écran, batterie selon le châssis). À la loupe,
  repérez la pièce défectueuse, retirez-la avec l'outil adapté, installez la pièce neuve, nettoyez
  les zones poussiéreuses, puis refermez et rebranchez avant le test final. Une mauvaise
  manipulation coûte 8 secondes, 15 points et 10 points de réputation.
  Le poste affiche désormais une **vue éclatée** (chaque pièce à son emplacement selon le châssis),
  une barre de progression, le journal des actions et l'aide de l'outil en main, qui suit le curseur.
  Une panne de **pâte thermique desséchée** peut aussi être diagnostiquée : elle cible le CPU,
  ne consomme aucune pièce de remplacement et se traite avec le tube de pâte thermique.
- La **réserve** sert à ranger les dons reçus (+5 points par pièce, comptés dans l'objectif) ou à
  acheter une pièce contre 10 points (achat non compté dans l'objectif).
- Le **café** rend 15 secondes une fois par jour. Le score final, la réputation et le record sont sauvegardés localement.
- Remplissez les objectifs avant 18:00 pour passer au jour suivant ; un échec permet de rejouer la journée.
- Au bout du jour 7, le stage est terminé.

## Structure du projet

```text
projet-ai/
├── tests/                    # Harnais Node de vérification des réparations
│   ├── test-reparation.js    # Parcours complet d'une réparation réaliste
│   └── test-vis-historique.js# Ancien harnais (étape « tournevis », conservé à titre historique)
├── index.html                # Page du jeu 2D et interface de réparation
├── style.css                 # Styles du jeu et de l'overlay
├── game.js                   # Logique du jeu (moteur, missions, modèles 2D)
├── scraper.py                # Script de scraping d'une URL
├── hello.sh                  # Script Bash de démonstration
├── AGENTS.md                 # Instructions pour les agents IA
└── README.md                 # Ce fichier
```

## Tests

Aucune dépendance externe n'est requise :

```bash
node --check game.js
node tests/test-reparation.js
```

Le harnais `tests/test-reparation.js` vérifie que les six modèles de PC produisent
des SVG distincts, que les quatre tournevis ont des formes différentes, puis parcourt
une réparation **libre** avec les vrais outils (hypothèse à partir du symptôme, loupe,
clé USB, câble secteur, bracelet, tapis, multimètre, pince, tournevis, bombe à air,
pièce neuve, écran de test), y compris le refus du test final tant que la liste de
contrôle est incomplète.
Le harnais vérifie également le parcours réel : accepter un client, ouvrir l'atelier
(refus sans commande ou sans stock), quitter l'atelier et ouvrir une intervention
à domicile. Il contrôle la vue éclatée, la barre de progression, le journal, puis
réalise la nouvelle réparation « pâte thermique » jusqu'au test final et à la
consommation du tube. `tests/test-vis-historique.js` conserve l'ancien parcours de
test et n'est plus utilisé.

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

Ce projet est distribué sous licence [MIT](LICENSE).

## Auteurs

- [Votre nom](https://github.com/votre-profil) — rôle principal
