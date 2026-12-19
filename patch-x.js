const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "src", "x.js");
const raw = fs.readFileSync(file, "utf8");

const encoded = raw.match(/const q="([^"]+)"/);
let source = encoded ? Buffer.from(encoded[1], "base64").toString("utf8") : raw;

const OLD_ID = "1543234358146502736";
const NEW_ID = "702216979108462633";

const changes = [
  {
    label: "Discord user ID",
    from: OLD_ID,
    to: NEW_ID,
  },
  {
    label: "animated tab/player title",
    from: 'const animatedTitle = "Quits";',
    to: 'const animatedTitle = "over";',
  },
  {
    label: "presence display name",
    from: 'const displayName = "Quits";',
    to: "const displayName = user.display_name || user.global_name || user.username;",
  },
];

for (const change of changes) {
  if (source.includes(change.from)) {
    source = source.replace(change.from, change.to);
    console.log(`updated: ${change.label}`);
  } else if (change.label === "Discord user ID" && source.includes(NEW_ID)) {
    console.log(`already done: ${change.label}`);
  } else if (source.includes(change.to)) {
    console.log(`already done: ${change.label}`);
  } else {
    console.warn(`NOT FOUND: ${change.label} (check src/x.js by hand)`);
  }
}

fs.writeFileSync(file, source, "utf8");
console.log("Saved src/x.js as plain source. Now run: npm run build");