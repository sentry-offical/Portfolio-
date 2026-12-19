
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = __dirname;
const srcX = path.join(root, "src", "x.js");
const srcHtml = path.join(root, "src", "index.html");
const builtX = path.join(root, "x.js");
const builtHtml = path.join(root, "index.html");

const OLD_ID = "1543234358146502736";
const NEW_ID = "702216979108462633";

function decode(raw) {
  const match = raw.match(/const q="([^"]+)"/);
  return match ? Buffer.from(match[1], "base64").toString("utf8") : raw;
}

if (!fs.existsSync(srcX) || !fs.existsSync(path.join(root, "package.json"))) {
  console.error(
    "Can't find src/x.js or package.json here. Put apply.js in the project root, next to package.json, and run it from there.",
  );
  process.exit(1);
}

// ---- 1. patch src/x.js ----------------------------------------------------
let source = decode(fs.readFileSync(srcX, "utf8"));

const edits = [
  ["Discord ID", OLD_ID, NEW_ID],
  [
    "tab/player title",
    'const animatedTitle = "Quits";',
    'const animatedTitle = "over";',
  ],
  [
    "presence name",
    'const displayName = "Quits";',
    "const displayName = user.display_name || user.global_name || user.username;",
  ],
];

for (const [label, from, to] of edits) {
  if (source.includes(from)) {
    source = source.replace(from, to);
    console.log(`patched src/x.js: ${label}`);
  } else if (source.includes(to) || (label === "Discord ID" && source.includes(NEW_ID))) {
    console.log(`already patched: ${label}`);
  } else {
    console.warn(`NOT FOUND in src/x.js: ${label}`);
  }
}
fs.writeFileSync(srcX, source, "utf8");

// ---- 2. build -------------------------------------------------------------
console.log("\nRunning npm run build ...");
try {
  execSync("npm run build", { cwd: root, stdio: "inherit" });
} catch {
  console.error("\nThe build failed. Copy the error above and send it to me.");
  process.exit(1);
}

// ---- 3. verify ------------------------------------------------------------
const built = decode(fs.readFileSync(builtX, "utf8"));
const html = fs.existsSync(builtHtml) ? fs.readFileSync(builtHtml, "utf8") : "";
const sourceHtml = fs.existsSync(srcHtml) ? fs.readFileSync(srcHtml, "utf8") : "";

const checks = [
  ["built x.js uses the new Discord ID", built.includes(`discordUserId = "${NEW_ID}"`)],
  ["built x.js has no old ID left", !built.includes(OLD_ID)],
  [
    "built x.js takes the name from Discord",
    built.includes("user.display_name || user.global_name || user.username"),
  ],
  ["built x.js animated title is over", built.includes('animatedTitle = "over"')],
  ["src/index.html has no old ID left", !sourceHtml.includes(OLD_ID)],
  ["built index.html has no old ID left", !html.includes(OLD_ID)],
];

console.log("\nResults:");
let allGood = true;
for (const [label, ok] of checks) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) allGood = false;
}

if (!sourceHtml.includes(NEW_ID) || sourceHtml.includes(OLD_ID)) {
  console.log(
    "\nsrc/index.html still has the old account. Replace it with the new index.html I sent, then run this again.",
  );
}

console.log(
  allGood
    ? "\nAll good. Restart your server and hard refresh (Cmd+Shift+R)."
    : "\nSomething above failed. Send me this output.",
);