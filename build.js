
const fs = require("fs");
const path = require("path");

const output = path.join(__dirname, "www");

const files = [
  "index.html",
  "script.js",
  "manifest.webmanifest",
  "icon.svg",
  "service-worker.js"
];

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });

for (const file of files) {
  const source = path.join(__dirname, file);
  const destination = path.join(output, file);

  if (!fs.existsSync(source)) {
    throw new Error("Fichier introuvable : " + file);
  }

  fs.copyFileSync(source, destination);
}

console.log("COSÉRI : fichiers préparés pour Android !");
