# Bibliothèque 3D du Garage Numérique

Modèles **locaux** utilisés par l'inspecteur 3D du jeu (`<model-viewer>`).
Aucun fichier n'est payant ; les licences sont dans [`SOURCES.md`](SOURCES.md).

```text
assets/3d/
├── outils/          Tournevis, pince, bombe à air, pâte thermique
├── composants/      Carte mère, CPU, RAM, SSD, HDD, ventilateur, GPU, PSU…
├── pc/              Cinq proxies + le NUC 11 Pro en CAO officielle (6)
├── SOURCES.md       Crédits complets : auteur, licence, URL
└── README.md        Ce fichier
```

## Aperçu rapide

Servir le dossier racine du projet en HTTP, puis ouvrir la page du jeu :

```bash
cd /chemin/vers/projet-ai
python3 -m http.server 8000
# http://localhost:8000
```

Dans l'atelier, cliquez sur **Inspecteur 3D**. Les onglets **PC**, **Outil** et
**Pièce** changent le modèle affiché.

## Formats

- `.glb` : binaire autonome (textures incluses).
- `.gltf` + `.bin` + `textures/` : format texte (Poly Haven), à conserver ensemble.

## Remplacer un proxy par un modèle exact

1. Déposer le fichier dans le bon sous-dossier.
2. Mettre à jour le chemin dans `SOURCES_3D_PC`, `SOURCES_3D_OUTILS` ou
   `SOURCES_3D_COMPOSANTS` dans `game.js`.
3. Ajouter la ligne correspondante dans `CREDITS_3D` (auteur, licence, URL).
4. Mettre à jour `SOURCES.md`.

Vérifier les droits avant tout remplacement : les modèles exacts de PC sont
souvent payants ou sous licence éditoriale.

## Convertir une CAO officielle (exemple du NUC 11 Pro)

Le NUC 11 Pro utilise `NUC11PAK_STEP.zip`, téléchargé gratuitement sur la page des
plans mécaniques ASUS/Intel (voir `SOURCES.md`). La conversion locale en GLB a été
faite avec `gmsh` (STEP → STL) puis `trimesh` (STL → GLB, échelle mm → m, matériau
PBR). Le fichier obtenu fait environ 1,5 Mo. Aucun service payant n'est nécessaire.
