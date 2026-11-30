import { readFile, writeFile } from "node:fs/promises";
import { guestHashes } from "../assets/rsvp.js";

const [, , listPath] = process.argv;
if (!listPath) {
  console.error("uso: node scripts/hash-guests.mjs <arquivo-de-convidados>");
  process.exit(1);
}

const guestNames = (await readFile(listPath, "utf8"))
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"));

const hashes = guestHashes(guestNames);
const outputUrl = new URL("../assets/guest-list.js", import.meta.url);
await writeFile(outputUrl, `export default ${JSON.stringify(hashes, null, 2)};\n`);
console.log(`${guestNames.length} convidados -> ${hashes.length} chaves em assets/guest-list.js`);
