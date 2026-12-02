# Continuer demain — Garage Numérique

## État actuel
- **Dernière mise à jour** : 2026-12-02
- **Branche** : `main`
- **Dernier commit** : `a2fee2e Améliorer le poste de réparation, les sons et le diagnostic`
- **Modifications non commitées** (à committer après validation) :
  - `game.js`
  - `style.css`
  - `tests/test-reparation.js`
  - `tests/test-vis-historique.js` (réécrit, il est de nouveau utilisé)
  - `README.md`
- **Fichiers utilisateur à NE PAS committer/restaurer** :
  - `AGENTS.md` (modifié localement)
  - `hello.sh` (supprimé localement)
  - `scraper.py` (supprimé localement)

## Passe d'amélioration de l'atelier (2026-12-02)
1. **Outils posés comme de vrais objets** : plus de « boutons » sombres sur le bureau. Les SVG sont
   affichés seuls, avec une ombre portée et un léger angle de pose (`--pose`), répartis autour du PC
   (colonnes gauche/droite + rangée de gestes devant). Étiquette discrète au survol uniquement.
2. **Zones actionnables mises en évidence** : la scène reçoit une classe `outil-<outil>` et seules
   les pièces/vis/zones que l'outil en main peut traiter s'illuminent (tournevis, pince, air, pâte,
   pièce neuve). Le repérage est immédiat, sans suite d'étapes imposée.
3. **Survol informatif** : le bandeau décrit l'état de la pièce survolée (emplacement vide, déjà
   remplacée, à inspecter, défectueuse) sans révéler la panne à l'avance.
4. **Raccourcis** : `1`–`5` prennent un outil, `Échap` le repose ; l'aide de l'outil le rappelle.
5. **Intérieurs** : les libellés de pièces ne s'affichent plus en permanence (fin de l'effet
   « tableau de bord ») ; le fond de châssis et les PCB restent détaillés par modèle.

## Passe réalisme intérieurs & atelier (2026-12-02)
1. **Carte mère propre à chaque modèle** (`svgCarteMere`) : PCB, slots DIMM/SODIMM, socket CPU,
   VRM, chipset, PCIe, M.2, connecteurs et sérigraphie diffèrent pour les 6 machines. Le composant
   « Carte mère » du châssis n'est plus le PCB générique répété partout.
2. **Décor intérieur par modèle** (`decorSpecifique`) : cage disques Dell, ventilateurs RGB et
   câbles gainés ROG, cartes filles et slots workstation HP Z2, nappe ThinkPad, barre HP Pavilion,
   connecteurs avant NUC. Le fond de châssis garde ses motifs de vias/traces par famille.
3. **Main plus crédible** : paume, doigts repliés, ongles, pouce et manche de veste ; chaque outil a
   une inclinaison de prise différente (air, pâte, pince, pièce, tournevis).
4. **Paillasse** : tapis antistatique sous le PC, éclairage central et vignette, ombres portées sur
   les outils. Les SVG d'outils sont posés directement sur le bois, sans cadre.
5. **Clic sur le bureau réparé** : `.bureau` captait tous les clics (`data-action="bureau"`), donc
   reposer un outil en cliquant sur le bureau ne marchait pas. Le handler ignore maintenant ce fond
   et cherche un vrai objet interactif ; test ajouté pour la position exacte de repose.
6. **Pièces selon la machine** (`svgPiece(type, modele)`) : SO-DIMM pour portable/AIO/NUC, DIMM
   avec dissipateur pour ROG/Z2, SSD M.2 au lieu du 2,5" sur les machines compactes, soufflante
   pour les châssis fins, ventilateur RGB pour le ROG, alimentations modulaires/workstation et
   cartes graphiques ROG Strix / Quadro. Les icônes de la pièce neuve suivent aussi le modèle.

## Relecture complète du code (2026-12-02)
Points relevés et corrigés :
1. **Messages d'atelier invisibles** : `infoReparation()` et `penaliserReparation()` remplissaient
   `r.info` / `r.erreur`, mais aucun template ne les affichait. Ajout d'un bandeau sous le bureau
   (symptôme du client + dernier message + aide de l'outil en main).
2. **Curseur main/outil mal positionné pendant le drag** : le curseur créé dans `dragstart` était
   ajouté à `.carte.reparation`, alors que ses coordonnées sont calculées par rapport à
   `.scene-reparation`. Il est maintenant ajouté au bon conteneur, et sa position est mémorisée
   (`r.curseur`) pour survivre aux re-rendus.
3. **Table d'emplacements incohérente** : la classe `fond` utilisait la table de la famille au lieu
   de celle du modèle. Helper `tableEmplacements(modele, famille)` ajouté et utilisé partout.
4. **Revissage impossible à contrôler** : on pouvait revisser une vis capot ouvert. C'est maintenant
   refusé ; le revissage automatique se fait à la fermeture.
5. **Sécurité factice** : `exigerSecurite()` activait tapis + bracelet « automatiquement ». Supprimé :
   seuls l'extinction et le débranchement sont obligatoires, le tapis et le bracelet restent des
   gestes facultatifs.
6. **`tests/test-vis-historique.js` obsolète** : il testait `etapes` / `index`, supprimés lors de la
   refonte libre, et plantait. Réécrit pour le flux actuel (vis, capot, inspection, remplacement,
   revissage auto, test final).
7. **Code mort supprimé** dans `svgOutil` : `sauvegarde`, `debrancher`, `multimetre`, `pinceau`,
   `loupe` et l'alias `diagnostic`.
8. **Réalisme intérieur** : décor de châssis enrichi par famille (PCB, pistes, slots PCIe/SODIMM,
   cage disques, alimentation, heatpipes, batterie, haut-parleurs) et composants débarrassés de leur
   aspect « bouton de tableau de bord » (fond transparent, libellés discrets révélés au survol).

## Ce qui a été fait dans les sessions précédentes
1. **Retrait des outils inutiles** : bracelet/tapis/câble secteur comme outils, loupe, multimètre.
   Sécurité, sauvegarde USB et test final sont des actions directes.
2. **Vrais PC existants** : Dell OptiPlex 7010, Lenovo ThinkPad T480, HP Pavilion 24 All-in-One,
   ASUS ROG Strix GT15, HP Z2 Tower G5, Intel NUC 11 Pro ; symptômes réécrits.
3. **Outils à saisir** : clic-sélection + glisser-déposer + curseur main/outil.
4. **Boîte à 5 outils** : tournevis, pince, bombe à air, pâte thermique, pièce neuve.
5. **Réparation libre** : 4 vis à dévisser, capot, nettoyage, pâte, retrait/remise de n'importe quelle
   pièce, revissage, rebranchement, test final ; aucune suite d'étapes imposée.

## Vérification
- `node --check game.js` : OK
- `node tests/test-reparation.js` : **PASS**
- `node tests/test-vis-historique.js` : **PASS**
- Smoke HTTP : `index.html`, `game.js`, `style.css` en 200 quand le serveur tourne.

## Lancer le jeu
```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory /home/visiteur/workspace/projet-ai
```
Puis ouvrir http://127.0.0.1:8000 (Ctrl+F5 après modification).

> Vérifier qu'aucun serveur ne tourne déjà :
> ```bash
> ss -ltnp | grep :8000 || echo "port libre"
> ```

## Prochaine étape suggérée
- Validation visuelle dans le navigateur : position des outils sur le bureau, lisibilité des pièces
  au survol, bandeau de messages, rendu des six intérieurs.
- Si besoin, ajuster les layouts `EMPLACEMENTS_COMPOSANTS` et `svgDecorInterieur` par modèle.
- Puis committer proprement.

## Pour committer proprement (quand validé)
```bash
git add game.js style.css tests/test-reparation.js tests/test-vis-historique.js README.md
# optionnel si tu veux garder ce fichier :
# git add CONTINUER_DEMAIN.md
git status --short
# vérifier que AGENTS.md, hello.sh, scraper.py ne sont PAS stagés
git commit -m "Relire le code, fiabiliser l'atelier et améliorer les intérieurs"
```

## Fichiers clés
- `game.js` : logique principale, modèles, missions, outils, réparation, dialogues.
- `style.css` : styles, vue bureau, intérieurs, curseur-outil, responsive.
- `tests/test-reparation.js` : parcours complet + missions + pâte thermique.
- `tests/test-vis-historique.js` : cycle vis / capot / remplacement libre.
- `README.md` : documentation utilisateur/dev.
- `PROJET AGENT IA.txt` : récapitulatif historique (section 14 déjà ajoutée au commit précédent).
