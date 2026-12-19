// Run from the project root (the folder with package.json):  node pinkify.js
//
// Finds every BLUE color in src/x.css, src/x.js, src/index.html (and
// contact.html if it is in the root) and recolors it to the Peony pink #fccfe2:
//   - bright blues (text, accents, glows, stars, cursor dot) -> #fccfe2 exactly
//   - dark blues (navy borders, panel edges)                 -> a dark rose
// Alpha/transparency is kept. Greens, reds, whites and grays are left alone.
//
// Then it runs "npm run build" and checks the built files.
//
//   node pinkify.js             recolor + build
//   node pinkify.js --no-build  recolor only
//   node pinkify.js --undo      put the blue files back (from the .bak-blue copies)
//   node pinkify.js some.html   recolor just the files you name

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const PINK = [252, 207, 226]; // #fccfe2
const PINK_HUE = 334.7;
const DARK_SAT_CAP = 0.38;
const ACCENT_MIN_LIGHTNESS = 0.35;

// ---------- color math ----------
function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

function hslToRgb(h, s, l) {
  h /= 360;
  const hue = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)].map((v) =>
    Math.round(v * 255),
  );
}

// returns the pink replacement for a blue color, or null if it isn't blue
function remap(r, g, b) {
  const [h, s, l] = rgbToHsl(r, g, b);
  if (s < 0.2 || h < 175 || h > 265) return null;
  if (l >= ACCENT_MIN_LIGHTNESS) return PINK.slice();
  return hslToRgb(PINK_HUE, Math.min(s, DARK_SAT_CAP), l);
}

const toHex = (r, g, b, a = "") =>
  "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("") + a;

// ---------- recolor a block of text ----------
function recolor(input) {
  const log = new Map();
  const note = (from, to) => {
    const key = `${from}  ->  ${to}`;
    log.set(key, (log.get(key) || 0) + 1);
  };
  let text = input;

  // #rgb  #rgba  #rrggbb  #rrggbbaa
  text = text.replace(
    /(?<![&\w])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-zA-Z_-])/g,
    (match, raw) => {
      let hex = raw;
      if (hex.length <= 4) hex = hex.split("").map((c) => c + c).join("");
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const alpha = hex.length === 8 ? hex.slice(6, 8) : "";
      const out = remap(r, g, b);
      if (!out) return match;
      const result = toHex(out[0], out[1], out[2], alpha);
      note(match, result);
      return result;
    },
  );

  // rgb(...) / rgba(...), comma or space syntax
  text = text.replace(
    /rgba?\(\s*(\d+(?:\.\d+)?)\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)\s*(?:(?:,|\/)\s*(\d*\.?\d+%?)\s*)?\)/gi,
    (match, r, g, b, a) => {
      const out = remap(+r, +g, +b);
      if (!out) return match;
      const result =
        a !== undefined
          ? `rgba(${out.join(", ")}, ${a})`
          : `rgb(${out.join(", ")})`;
      note(match, result);
      return result;
    },
  );

  // rgba(141, 204, 255, ${...})  (alpha computed in JavaScript)
  text = text.replace(
    /rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(?=\$\{)/g,
    (match, r, g, b) => {
      const out = remap(+r, +g, +b);
      if (!out) return match;
      const result = `rgba(${out.join(", ")}, `;
      note(match + "${...})", result + "${...})");
      return result;
    },
  );

  // hsl(...) / hsla(...)
  text = text.replace(
    /hsla?\(\s*(\d+(?:\.\d+)?)(?:deg)?\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)%\s*(?:,\s*|\s+)(\d+(?:\.\d+)?)%\s*(?:(?:,|\/)\s*(\d*\.?\d+%?)\s*)?\)/gi,
    (match, h, s, l, a) => {
      const [r, g, b] = hslToRgb(+h, +s / 100, +l / 100);
      const out = remap(r, g, b);
      if (!out) return match;
      const result =
        a !== undefined
          ? `rgba(${out.join(", ")}, ${a})`
          : `rgb(${out.join(", ")})`;
      note(match, result);
      return result;
    },
  );

  return { text, log };
}

function decodeScript(raw) {
  const match = raw.match(/const q="([^"]+)"/);
  return match ? Buffer.from(match[1], "base64").toString("utf8") : raw;
}

// ---------- main ----------
const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith("--"));
const named = args.filter((a) => !a.startsWith("--"));
const noBuild = flags.includes("--no-build");
const undo = flags.includes("--undo");

let targets;
if (named.length) {
  targets = named.map((f) => path.resolve(f));
} else {
  targets = ["src/x.css", "src/x.js", "src/index.html", "contact.html"]
    .map((f) => path.join(__dirname, f))
    .filter((f) => fs.existsSync(f));
}

if (undo) {
  for (const file of targets) {
    const backup = file + ".bak-blue";
    if (fs.existsSync(backup)) {
      fs.copyFileSync(backup, file);
      console.log(`restored ${path.relative(process.cwd(), file)}`);
    } else {
      console.log(`no backup for ${path.relative(process.cwd(), file)}`);
    }
  }
  if (!noBuild && !named.length) execSync("npm run build", { cwd: __dirname, stdio: "inherit" });
  process.exit(0);
}

let total = 0;
for (const file of targets) {
  const label = path.relative(process.cwd(), file) || file;
  if (!fs.existsSync(file)) {
    console.warn(`missing: ${label}`);
    continue;
  }

  const original = fs.readFileSync(file, "utf8");
  const backup = file + ".bak-blue";
  if (!fs.existsSync(backup)) fs.writeFileSync(backup, original, "utf8");

  const isScript = path.basename(file) === "x.js";
  const { text, log } = recolor(isScript ? decodeScript(original) : original);
  const count = [...log.values()].reduce((a, b) => a + b, 0);
  total += count;

  if (count || (isScript && text !== original)) fs.writeFileSync(file, text, "utf8");
  console.log(`\n${label}: ${count} blue color${count === 1 ? "" : "s"} -> pink`);
  for (const [line, n] of log) console.log(`   ${line}${n > 1 ? `   (x${n})` : ""}`);
}

if (!total) console.log("\nNo blue colors found (already pink?).");

if (!noBuild && !named.length) {
  console.log("\nRunning npm run build ...");
  try {
    execSync("npm run build", { cwd: __dirname, stdio: "inherit" });
  } catch {
    console.error("\nThe build failed. Copy the error above and send it to me.");
    process.exit(1);
  }

  console.log("\nChecking built files for leftover blue:");
  let clean = true;
  for (const name of ["x.css", "x.js", "index.html", "contact.html"]) {
    const file = path.join(__dirname, name);
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, "utf8");
    const left = recolor(name === "x.js" ? decodeScript(raw) : raw).log.size;
    console.log(`${left ? "FAIL" : "PASS"}  ${name}${left ? ` (${left} blue colors left)` : ""}`);
    if (left) clean = false;
  }
  console.log(
    clean
      ? "\nAll pink. Restart your server and hard refresh (Cmd+Shift+R)."
      : "\nSome blue is left. Send me this output.",
  );
}