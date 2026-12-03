# Sources et licences des modèles 3D

Tous les fichiers de ce dossier sont **locaux** et proviennent de banques d'assets
gratuites. Aucun modèle payant n'a été acheté. Ils sont affichés dans le jeu par
`<model-viewer>`, vendorisé dans `vendor/model-viewer.min.js` (BSD-3-Clause, Google).

> **Important** : plusieurs modèles de PC sont des **proxies génériques**. Aucun modèle
> 3D exact et gratuit n'a été trouvé pour la plupart des machines du jeu. Les proxies
> servent à donner un rendu crédible ; ils ne prétendent pas reproduire le modèle exact.
> Seul le mini-PC Intel NUC 11 Pro utilise un fichier CAO officiel, converti localement.

## Outils

| Fichier | Élément du jeu | Source | Auteur | Licence | URL |
|---|---|---|---|---|---|
| `outils/tournevis/screwdrivers_02_1k.gltf` (+ `.bin`, textures) | Tournevis | Poly Haven — « Screwdrivers 02 » | BKS | **CC0** | https://polyhaven.com/a/screwdrivers_02 |
| `outils/pince/pliers_1k.gltf` (+ `.bin`, textures) | Pince | Poly Haven — « Pliers » | PierreB3D | **CC0** | https://polyhaven.com/a/pliers |
| `outils/bombe_air/lubricant_spray_1k.gltf` (+ `.bin`, textures) | Bombe à air (proxy : aérosol) | Poly Haven — « Lubricant Spray » | James Ray Cock | **CC0** | https://polyhaven.com/a/lubricant_spray |
| `outils/pate_thermique.glb` | Pâte thermique (proxy : seringue) | Innerscene — « Syringe with needle » | Innerscene | **CC0** | https://www.innerscene.com/tools/library/3d-parts/syringe-with-needle-77b67fe1 |

## Composants internes

| Fichier | Élément du jeu | Source | Auteur | Licence | URL |
|---|---|---|---|---|---|
| `composants/carte_mere.glb` | Carte mère | Grab3D — « Motherboard » | Grab3D | **CC0** | https://grab3d.com/models/electronics/motherboard/ |
| `composants/cpu.glb` | CPU | Grab3D — « CPU Processor » | Grab3D | **CC0** | https://grab3d.com/models/electronics/cpu/ |
| `composants/ram_ddr5.glb` | RAM (+ outil « pièce neuve ») | Innerscene — « DDR5 RAM stick » | Innerscene | **CC0** | https://www.innerscene.com/tools/library/3d-parts/ddr5-ram-stick-376e4682 |
| `composants/ram_dimm.glb` | RAM DIMM (repli) | Grab3D — « RAM Stick » | Grab3D | **CC0** | https://grab3d.com/models/electronics/ram-stick/ |
| `composants/ssd_m2.glb` | SSD M.2 | Innerscene — « M.2 2280 NVMe SSD, double-sided » | Innerscene | **CC0** | https://www.innerscene.com/tools/library/3d-parts/m-2-2280-nvme-ssd-double-sided-66eda476 |
| `composants/ssd_25.glb` | SSD 2,5" | Grab3D — « SSD Drives » | Grab3D | **CC0** | https://grab3d.com/models/electronics/ssd/ |
| `composants/disque_dur.glb` | Disque dur 3,5" | Grab3D — « Hard Drive » | Grab3D | **CC0** | https://grab3d.com/models/electronics/hard-drive/ |
| `composants/ventilateur.glb` | Ventilateur 120 mm | Grab3D — « PC Fan 120mm » | Grab3D | **CC0** | https://grab3d.com/models/electronics/pc-fan-120mm |
| `composants/ventirad.glb` | Ventirad CPU | Grab3D — « CPU Cooler » | Grab3D | **CC0** | https://grab3d.com/models/electronics/cpu-cooler/ |
| `composants/carte_graphique.glb` | Carte graphique | Grab3D — « Graphics Card » | Grab3D | **CC0** | https://grab3d.com/models/electronics/graphics-card/ |
| `composants/alimentation.glb` | Alimentation | Grab3D — « Power Supply Unit » | Grab3D | **CC0** | https://grab3d.com/models/electronics/power-supply-unit/ |
| `composants/cables.glb` | Câbles (proxy : câble réseau) | Grab3D — « Ethernet Cable » | Grab3D | **CC0** | https://grab3d.com/models/electronics/ethernet-cable/ |
| `composants/batterie_secours.glb` | Batterie de portable (proxy : battery bank) | Grab3D — « Battery Bank » | Grab3D | **CC0** | https://grab3d.com/models/electronics/battery-bank/ |

## Ordinateurs

| Fichier | Modèle du jeu | Modèle réel affiché | Source | Auteur | Licence | URL |
|---|---|---|---|---|---|---|
| `pc/optiplex_7010_proxy.glb` | Dell OptiPlex 7010 | Tour/desktop générique | Grab3D — « Desktop PC » | Grab3D | **CC0** | https://grab3d.com/models/electronics/desktop-pc/ |
| `pc/thinkpad_t480_proxy.glb` | Lenovo ThinkPad T480 | Portable générique | Grab3D — « Laptop » | Grab3D | **CC0** | https://grab3d.com/models/electronics/laptop/ |
| `pc/pavilion_24_aio_proxy.glb` | HP Pavilion 24 All-in-One | Moniteur générique | Grab3D — « Computer Monitor » | Grab3D | **CC0** | https://grab3d.com/models/electronics/computer-monitor/ |
| `pc/rog_strix_gt15_proxy.glb` | ASUS ROG Strix GT15 | Tour gaming RGB générique | Grab3D — « Gaming PC » | Grab3D | **CC0** | https://grab3d.com/models/electronics/gaming-pc/ |
| `pc/hp_z2_g5_proxy.glb` | HP Z2 Tower G5 | Boîtier tour générique | Grab3D — « PC Case » | Grab3D | **CC0** | https://grab3d.com/models/electronics/pc-case/ |
| `pc/nuc_11_pro.glb` | Intel NUC 11 Pro | Intel NUC 11 Pro (CAO officielle) | ASUS — plans mécaniques NUC, `NUC11PAK_STEP.zip` | Intel / ASUS | CAO officielle Intel/ASUS | https://www.asus.com/support/faq/1052528 |

### Crédit et licence

Le fichier `pc/nuc_11_pro.glb` est un fichier CAO officiel Intel/ASUS téléchargé
gratuitement (`NUC11PAK_STEP.zip`), converti localement en GLB. La mention
« Intel / ASUS · plans mécaniques NUC · CAO officielle Intel/ASUS » est affichée
dans l'inspecteur 3D. Ce fichier n'est pas publié sous licence CC0/CC-BY : il reste
la propriété de ses fabricants et sert uniquement à l'illustration du jeu.

Les cinq autres modèles de PC restent des proxies libres (CC0) : aucun modèle
exact gratuit n'a été trouvé pour l'OptiPlex 7010, le ThinkPad T480, le Pavilion 24
AIO, le ROG Strix GT15 ni le HP Z2 Tower G5.

## Rendu 3D

| Fichier | Rôle | Licence |
|---|---|---|
| `vendor/model-viewer.min.js` | Composant `<model-viewer>` (Google) | **BSD-3-Clause** — voir `vendor/model-viewer.LICENSE.txt` |

`<model-viewer>` est servi localement : le jeu ne fait aucun appel réseau à l'exécution.
Il doit être lancé via un serveur HTTP (`python3 -m http.server 8000`) car les modules
JavaScript et le chargement des GLTF ne fonctionnent pas correctement en `file://`.
