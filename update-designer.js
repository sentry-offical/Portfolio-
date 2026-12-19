// Run from the project root (the folder with package.json):  node update-designer.js
// Rewrites the "Designer" panel in src/index.html with the text below, then rebuilds.
// To change the wording later, edit the two lines below and run it again.

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const EYEBROW = "Designer";
const TEXT =
  "Hey I am over, I am a graphics and branding designer working in several different servers - always looking for more. I'm currently learning GFX and scenes - hopefully added to here soon! I am mostly Canva based.";

const file = path.join(__dirname, "src", "index.html");
if (!fs.existsSync(file)) {
  console.error("Can't find src/index.html. Run this from the project root, next to package.json.");
  process.exit(1);
}

const html = fs.readFileSync(file, "utf8");
const pattern = /^([ \t]*)<article class="panel intro">[\s\S]*?<\/article>/m;
const match = html.match(pattern);

if (!match) {
  console.error('Could not find <article class="panel intro"> in src/index.html. Nothing was changed.');
  process.exit(1);
}

const indent = match[1];
const safe = TEXT.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const block = [
  `${indent}<article class="panel intro">`,
  `${indent}  <p class="eyebrow">${EYEBROW}</p>`,
  `${indent}  <p>`,
  `${indent}    ${safe}`,
  `${indent}  </p>`,
  `${indent}</article>`,
].join("\n");

fs.writeFileSync(file, html.replace(pattern, () => block), "utf8");
console.log("Updated the Designer panel in src/index.html");

console.log("\nRunning npm run build ...");
try {
  execSync("npm run build", { cwd: __dirname, stdio: "inherit" });
} catch {
  console.error("\nThe build failed. Copy the error above and send it to me.");
  process.exit(1);
}
console.log("\nDone. Hard refresh your browser (Cmd+Shift+R).");