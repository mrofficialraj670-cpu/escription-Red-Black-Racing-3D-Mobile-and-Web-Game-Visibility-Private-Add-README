const fs = require("fs");
const path = require("path");

const out = path.join(__dirname, "dist");
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, "public"), out, { recursive: true });
console.log("Built static PWA in dist/");
