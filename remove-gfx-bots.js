// Run from the project root (the folder with package.json):  node remove-gfx-bots.js
//
// 1) removes the "GFX's" and "Bots" sections from the portfolio gallery
// 2) rebuilds the site, which re-reads your banners/ and logos/ folders
// 3) prints how many banner and logo files it found, so you can check them

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = __dirname;
const htmlFile = path.join(root, "src", "index.html");
const jsFile = path.join(root, "src", "x.js");

for (const file of [htmlFile, jsFile]) {
  if (!fs.existsSync(file)) {
    console.error(`Can't find ${path.relative(root, file)}. Run this from the project root, next to package.json.`);
    process.exit(1);
  }
}

// ---- 1a. src/index.html ----
let html = fs.readFileSync(htmlFile, "utf8");
const htmlRemovals = [
  ["GFX heading", /[ \t]*<h2[^>]*>\s*GFX[^<]*<\/h2>[ \t]*\n?/i],
  ["GFX grid", /[ \t]*<div id="gfx-grid"[^>]*>\s*<\/div>[ \t]*\n?/i],
  ["GFX empty message", /[ \t]*<p id="gfx-empty"[\s\S]*?<\/p>[ \t]*\n?/i],
  ["Bots heading", /[ \t]*<h2[^>]*>\s*Bots\s*<\/h2>[ \t]*\n?/i],
  ["Bots grid", /[ \t]*<div id="bot-grid"[^>]*>\s*<\/div>[ \t]*\n?/i],
  ["Bots empty message", /[ \t]*<p id="bot-empty"[\s\S]*?<\/p>[ \t]*\n?/i],
  ["gfx.js script tag", /[ \t]*<script src="gfx\.js"><\/script>[ \t]*\n?/i],
];
console.log("src/index.html:");
for (const [label, pattern] of htmlRemovals) {
  if (pattern.test(html)) {
    html = html.replace(pattern, "");
    console.log(`  removed: ${label}`);
  } else {
    console.log(`  already gone: ${label}`);
  }
}
fs.writeFileSync(htmlFile, html, "utf8");

// ---- 1b. src/x.js (the script must stop looking for the Bots section) ----
const raw = fs.readFileSync(jsFile, "utf8");
const encoded = raw.match(/const q="([^"]+)"/);
let js = encoded ? Buffer.from(encoded[1], "base64").toString("utf8") : raw;

const botGallery = /[ \t]*\{\s*grid:\s*botGrid,[\s\S]*?label:\s*"Bot",\s*\},?[ \t]*\n?/;
console.log("\nsrc/x.js:");
if (botGallery.test(js)) {
  js = js.replace(botGallery, "");
  console.log("  removed: Bots gallery");
} else {
  console.log("  already gone: Bots gallery");
}
fs.writeFileSync(jsFile, js, "utf8");

// ---- 2. rebuild ----
console.log("\nRunning npm run build ...");
try {
  execSync("npm run build", { cwd: root, stdio: "inherit" });
} catch {
  console.error("\nThe build failed. Copy the error above and send it to me.");
  process.exit(1);
}

// ---- 3. report what the gallery will load ----
const listFile = path.join(root, "portfolio-files.js");
const listText = fs.existsSync(listFile) ? fs.readFileSync(listFile, "utf8") : "";
function files(variable) {
  const match = listText.match(new RegExp(`window\\.${variable} = (\\[.*\\]);`));
  return match ? JSON.parse(match[1]) : [];
}

console.log("\nWhat the portfolio will show:");
for (const [label, variable, folder] of [
  ["Banners", "portfolioBannerFiles", "banners"],
  ["Logos", "portfolioLogoFiles", "logos"],
]) {
  const list = files(variable);
  console.log(`  ${label}: ${list.length} file${list.length === 1 ? "" : "s"} found in ./${folder}/`);
  for (const name of list) console.log(`     ${name}`);
  if (!list.length) {
    console.log(`     (none. Put your images in the ${folder} folder at the top of the project, not inside src.)`);
  }
}
console.log("\nDone. Hard refresh your browser (Cmd+Shift+R).");
