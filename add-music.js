// Run from the project root (the folder with package.json):  node add-music.js
//
// Looks at every song in the music/ folder, works out its title, artist and cover
// art, rewrites the song list in src/x.js, and rebuilds the site.
//
//   Title/artist: read from the song's tags (the info built into the file).
//                 If a song has no tags, it uses the file name, read as "Title - Artist"
//                 (add --artist-first if your names are "Artist - Title").
//   File names:   each song is renamed to a clean web-safe name like ivy-frank-ocean.mp3
//   Cover art:    1) a matching image already in covers/ (same name as the song)
//                 2) the picture built into the song file (saved into covers/)
//                 3) a plain pink placeholder (covers/default.svg)
//
//   node add-music.js              update the list and rebuild
//   node add-music.js --no-build   update the list only
//   node add-music.js --artist-first   untagged files are named "Artist - Title"

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = __dirname;
const musicDir = path.join(root, "music");
const coverDir = path.join(root, "covers");
const jsFile = path.join(root, "src", "x.js");
const AUDIO = /\.(mp3|m4a|ogg|wav|aac|webm)$/i;
const COVER_EXTS = ["jpg", "jpeg", "png", "webp"];
const noBuild = process.argv.includes("--no-build");
const artistFirst = process.argv.includes("--artist-first");

if (!fs.existsSync(jsFile)) {
  console.error("Can't find src/x.js. Run this from the project root, next to package.json.");
  process.exit(1);
}
if (!fs.existsSync(musicDir)) {
  console.error("There is no music folder here. Create one at the top of the project and put your songs in it.");
  process.exit(1);
}

// ---------- reading tags from MP3 files (ID3v2) ----------
const synchsafe = (b, o) =>
  ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);

function swapBytes(buf) {
  const out = Buffer.from(buf);
  for (let i = 0; i + 1 < out.length; i += 2) {
    const t = out[i];
    out[i] = out[i + 1];
    out[i + 1] = t;
  }
  return out;
}

function decodeText(body) {
  if (!body.length) return "";
  const enc = body[0];
  const data = body.subarray(1);
  let text;
  if (enc === 1 || enc === 2) {
    if (enc === 1 && data[0] === 0xff && data[1] === 0xfe) text = data.subarray(2).toString("utf16le");
    else if (enc === 1 && data[0] === 0xfe && data[1] === 0xff) text = swapBytes(data.subarray(2)).toString("utf16le");
    else if (enc === 2) text = swapBytes(data).toString("utf16le");
    else text = data.toString("utf16le");
  } else if (enc === 3) {
    text = data.toString("utf8");
  } else {
    text = data.toString("latin1");
  }
  return text.split("\0").map((s) => s.trim()).filter(Boolean).join(", ");
}

function removeUnsync(buf) {
  const out = [];
  for (let i = 0; i < buf.length; i += 1) {
    out.push(buf[i]);
    if (buf[i] === 0xff && buf[i + 1] === 0x00) i += 1;
  }
  return Buffer.from(out);
}

function findImage(body) {
  const jpg = body.indexOf(Buffer.from([0xff, 0xd8, 0xff]));
  const png = body.indexOf(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const hits = [[jpg, "jpg"], [png, "png"]].filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]);
  return hits.length ? { ext: hits[0][1], data: body.subarray(hits[0][0]) } : null;
}

function readId3(file) {
  let fd;
  try {
    fd = fs.openSync(file, "r");
    const head = Buffer.alloc(10);
    if (fs.readSync(fd, head, 0, 10, 0) < 10 || head.toString("latin1", 0, 3) !== "ID3") return {};
    const version = head[3];
    const flags = head[5];
    const size = synchsafe(head, 6);
    let tag = Buffer.alloc(size);
    fs.readSync(fd, tag, 0, size, 10);
    if (flags & 0x80) tag = removeUnsync(tag);

    let pos = 0;
    if (flags & 0x40 && tag.length >= 4) {
      pos = version === 4 ? synchsafe(tag, 0) : tag.readUInt32BE(0) + 4;
    }
    const idLen = version === 2 ? 3 : 4;
    const hdrLen = version === 2 ? 6 : 10;
    const out = { title: "", artist: "", albumArtist: "", image: null };

    while (pos + hdrLen <= tag.length) {
      const id = tag.toString("latin1", pos, pos + idLen);
      if (!/^[A-Z0-9]+$/.test(id)) break;
      let len;
      if (version === 2) len = (tag[pos + 3] << 16) | (tag[pos + 4] << 8) | tag[pos + 5];
      else if (version === 4) len = synchsafe(tag, pos + 4);
      else len = tag.readUInt32BE(pos + 4);
      const body = tag.subarray(pos + hdrLen, pos + hdrLen + len);
      pos += hdrLen + len;

      if (id === "TIT2" || id === "TT2") out.title = decodeText(body);
      else if (id === "TPE1" || id === "TP1") out.artist = decodeText(body);
      else if (id === "TPE2" || id === "TP2") out.albumArtist = decodeText(body);
      else if ((id === "APIC" || id === "PIC") && !out.image) out.image = findImage(body);
    }
    return out;
  } catch {
    return {};
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

// ---------- names ----------
const slug = (s) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "song";

function fromFilename(base) {
  let name = base.replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  name = name.replace(/^0\d{1,2}[\s.\-)]+/, ""); // leading track numbers like "01 " or "03. "
  name = name
    .replace(/\s*[(\[][^)\]]*(official|lyric|audio|video|visuali[sz]er|explicit|\bhd\b|\bhq\b)[^)\]]*[)\]]/gi, "")
    .trim();
  const parts = name.split(/\s+[-\u2013\u2014]\s+/);
  if (parts.length >= 2) {
    const first = parts[0].trim();
    const rest = parts.slice(1).join(" - ").trim();
    return artistFirst ? { artist: first, title: rest } : { title: first, artist: rest };
  }
  return { artist: "", title: name };
}

function findExistingCover(names) {
  if (!fs.existsSync(coverDir)) return null;
  for (const name of names) {
    for (const ext of COVER_EXTS) {
      const file = `${name}.${ext}`;
      if (fs.existsSync(path.join(coverDir, file))) return file;
    }
  }
  return null;
}

const DEFAULT_COVER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="24" fill="#1a0f14"/><circle cx="100" cy="100" r="68" fill="none" stroke="#fccfe2" stroke-opacity=".3" stroke-width="3"/><path d="M84 128V70l52-12v58" fill="none" stroke="#fccfe2" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="72" cy="130" r="14" fill="#fccfe2"/><circle cx="124" cy="118" r="14" fill="#fccfe2"/></svg>\n`;

// ---------- scan the music folder ----------
const files = fs
  .readdirSync(musicDir, { withFileTypes: true })
  .filter((e) => e.isFile() && AUDIO.test(e.name))
  .map((e) => e.name)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

if (!files.length) {
  console.error("No songs found in the music folder (looking for .mp3, .m4a, .ogg, .wav). Nothing was changed.");
  process.exit(1);
}

fs.mkdirSync(coverDir, { recursive: true });
const used = new Set();
const songs = [];

const sameFile = (a, b) => {
  try {
    const x = fs.statSync(a);
    const y = fs.statSync(b);
    return x.ino === y.ino && x.dev === y.dev;
  } catch {
    return false;
  }
};

console.log(`Found ${files.length} song${files.length === 1 ? "" : "s"} in ./music/\n`);

for (const file of files) {
  const full = path.join(musicDir, file);
  const ext = path.extname(file).toLowerCase();
  const base = file.slice(0, file.length - path.extname(file).length);
  const tags = ext === ".mp3" ? readId3(full) : {};
  const guess = fromFilename(base);

  const title = tags.title || guess.title || base;
  const artist = tags.artist || tags.albumArtist || guess.artist || "Unknown artist";
  const source = tags.title ? "tags" : "file name";

  // a clean, web-safe file name: title-artist.mp3
  const baseKey = slug(`${title} ${artist === "Unknown artist" ? "" : artist}`);
  const target = (k) => path.join(musicDir, k + ext);
  let key = baseKey;
  let n = 1;
  while (used.has(key) || (fs.existsSync(target(key)) && !sameFile(target(key), full))) {
    n += 1;
    key = `${baseKey}-${n}`;
  }
  used.add(key);

  const newFile = key + ext;
  let renamed = "";
  if (newFile !== file) {
    fs.renameSync(full, target(key));
    renamed = `; renamed to ${newFile}`;
  }

  let cover = findExistingCover([key, base, slug(base)]);
  let coverSource = "covers folder";
  if (!cover && tags.image) {
    cover = `${key}.${tags.image.ext}`;
    fs.writeFileSync(path.join(coverDir, cover), tags.image.data);
    coverSource = "saved from the song file";
  }
  if (!cover) {
    cover = "default.svg";
    coverSource = "placeholder";
    if (!fs.existsSync(path.join(coverDir, cover))) fs.writeFileSync(path.join(coverDir, cover), DEFAULT_COVER);
  }

  const mb = fs.statSync(target(key)).size / (1024 * 1024);
  songs.push({ title, artist, file: newFile, cover });
  console.log(`  ${title}  -  ${artist}`);
  console.log(`      info from ${source}; cover: ${coverSource}${renamed}${mb > 15 ? `; large file (${mb.toFixed(0)} MB)` : ""}`);
}

// ---------- write the new list into src/x.js ----------
const raw = fs.readFileSync(jsFile, "utf8");
const encoded = raw.match(/const q="([^"]+)"/);
let js = encoded ? Buffer.from(encoded[1], "base64").toString("utf8") : raw;

const listPattern = /const songs = \[[\s\S]*?\n\];/;
if (!listPattern.test(js)) {
  console.error("\nCouldn't find the song list in src/x.js. Nothing was changed.");
  process.exit(1);
}

const entries = songs
  .map(
    (s) => `  {
    title: ${JSON.stringify(s.title)},
    artist: ${JSON.stringify(s.artist)},
    file: ${JSON.stringify("assets/music/" + encodeURIComponent(s.file))},
    cover: ${JSON.stringify("assets/covers/" + encodeURIComponent(s.cover))},
  },`,
  )
  .join("\n");
js = js.replace(listPattern, () => `const songs = [\n${entries}\n];`);
fs.writeFileSync(jsFile, js, "utf8");
console.log("\nUpdated the song list in src/x.js");

if (!noBuild) {
  console.log("\nRunning npm run build ...");
  try {
    execSync("npm run build", { cwd: root, stdio: "inherit" });
  } catch {
    console.error("\nThe build failed. Copy the error above and send it to me.");
    process.exit(1);
  }
}

console.log("\nDone. Hard refresh your browser (Cmd+Shift+R) and click to enter.");
console.log('If a title or artist is wrong, rename the file to "Title - Artist.mp3" and run this again.');
