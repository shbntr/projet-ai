/* Harnais Node : vérifie que chaque modèle 3D référencé par le jeu existe. */
"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const racine = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(racine, "game.js"), "utf8");

const chemins = [...new Set(game.match(/assets\/3d\/[^"'\s]+/g) || [])]
  .filter((chemin) => /\.(glb|gltf)$/.test(chemin))
  .sort();

assert.ok(chemins.length >= 20, `modèles 3D référencés (${chemins.length})`);

let glb = 0;
let gltf = 0;
for (const relatif of chemins) {
  const absolu = path.join(racine, relatif);
  assert.ok(fs.existsSync(absolu), `fichier présent : ${relatif}`);
  const entete = fs.readFileSync(absolu).subarray(0, 4).toString("ascii");
  if (relatif.endsWith(".glb")) {
    assert.strictEqual(entete, "glTF", `en-tête GLB valide : ${relatif}`);
    glb++;
  } else if (relatif.endsWith(".gltf")) {
    const json = JSON.parse(fs.readFileSync(absolu, "utf8"));
    assert.strictEqual(json.asset?.version, "2.0", `glTF 2.0 : ${relatif}`);
    for (const tampon of json.buffers || []) {
      if (!tampon.uri || tampon.uri.startsWith("data:")) continue;
      const ressource = path.join(path.dirname(absolu), decodeURIComponent(tampon.uri));
      assert.ok(fs.existsSync(ressource), `tampon présent : ${relatif} → ${tampon.uri}`);
    }
    for (const image of json.images || []) {
      if (!image.uri || image.uri.startsWith("data:")) continue;
      const ressource = path.join(path.dirname(absolu), decodeURIComponent(image.uri));
      assert.ok(fs.existsSync(ressource), `texture présente : ${relatif} → ${image.uri}`);
    }
    gltf++;
  }
}

assert.ok(glb >= 20, `modèles GLB (${glb})`);
assert.ok(gltf >= 3, `modèles glTF texte (${gltf})`);
assert.ok(fs.existsSync(path.join(racine, "vendor/model-viewer.min.js")), "model-viewer vendorisé");
assert.ok(fs.existsSync(path.join(racine, "assets/3d/SOURCES.md")), "crédits 3D documentés");

// Le NUC 11 Pro est le seul PC en CAO officielle : il ne doit pas être un proxy.
assert.ok(
  game.includes('"mini-pc": "assets/3d/pc/nuc_11_pro.glb"'),
  "Intel NUC 11 Pro référencé par son modèle CAO exact"
);

// Les contrôles de manipulation sont présents dans l'inspecteur.
const html = fs.readFileSync(path.join(racine, "index.html"), "utf8");
for (const action of ["recentrer", "rotation", "agrandir"]) {
  assert.ok(html.includes(`data-vue3d-action="${action}"`), `contrôle 3D : ${action}`);
}
assert.ok(html.includes("Glisser pour tourner"), "aide à la manipulation affichée");
assert.ok(/<model-viewer[^>]*camera-controls/.test(html), "caméra manipulable à la souris");

console.log(`OK - ${chemins.length} modèles 3D référencés (${glb} GLB, ${gltf} glTF) sont présents et valides`);
console.log("PASS");
