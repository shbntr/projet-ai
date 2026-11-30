# AGENTS.md

Ce fichier fournit des instructions aux agents IA travaillant sur ce dépôt.

## À propos du projet

Projet IA (en cours de définition). Voir [README.md](README.md) pour la présentation générale.

## Démarrage rapide

```bash
# Lister les fichiers du projet
ls -la

# Lancer le script de démonstration
./hello.sh
```

## Structure du dépôt

```text
.
├── AGENTS.md    # Instructions pour les agents IA (ce fichier)
├── README.md    # Documentation du projet
└── hello.sh     # Script Bash de démonstration
```

## Commandes utiles

| Commande      | Description                          |
| ------------- | ------------------------------------ |
| `./hello.sh`  | Affiche « Hello, World! »            |
| `bash -n *.sh`| Vérifie la syntaxe des scripts Bash  |

## Règles générales

- Écrire les commentaires et la documentation en français, sauf demande contraire.
- Garder les changements minimaux et cohérents avec le code existant.
- Ne pas supprimer ou réécrire des fichiers sans comprendre leur usage.
- Ne jamais committer de secrets, clés API ou données sensibles.
- Ne pas modifier `AGENTS.md` sauf instruction explicite de l'utilisateur.

## Style de code

- **Bash** : commencer par `#!/usr/bin/env bash`, utiliser `set -euo pipefail` pour les scripts non triviaux, indenter avec 2 espaces.
- **Markdown** : titres en `#`, listes avec `-`, blocs de code avec langage spécifié.
- Terminer les fichiers texte par un newline.

## Tests et validation

- Après modification d'un script Bash, vérifier la syntaxe (`bash -n`) puis l'exécuter.
- Documenter toute nouvelle commande dans le `README.md`.

## Avant de terminer

- Vérifier que les fichiers créés sont au bon endroit.
- Rendre les scripts exécutables (`chmod +x`) si nécessaire.
- Résumer brièvement les changements effectués.
