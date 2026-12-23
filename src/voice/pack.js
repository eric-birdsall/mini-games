// The voice .zip: voice.json plus one MP3 per phrase. See PLAN.md. A zip can
// come from anywhere, so reading one trusts nothing in it.
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";

export const FORMAT = "mini-games-voice";
export const VERSION = 1;
const MOST_FILES = 2000;
const BIGGEST_FILE = 2 * 1024 * 1024;
const BIGGEST_TOTAL = 60 * 1024 * 1024;

// clips: {key: {bytes, seconds, text}}
export function makePack({ game, name = "My voice", clips }) {
  const files = {};
  const list = {};
  for (const [key, { bytes, seconds, text }] of Object.entries(clips)) {
    const file = `clips/${key}.mp3`;
    files[file] = [bytes, { level: 0 }];
    list[key] = { file, seconds, text };
  }
  const about = {
    format: FORMAT,
    version: VERSION,
    game,
    name,
    recorded: new Date().toISOString().slice(0, 10),
    clips: list,
  };
  return zipSync({
    "voice.json": strToU8(JSON.stringify(about, null, 2)),
    ...files,
  });
}

// Gives {name, clips} back, keeping only clips for `phrases` ({key: text})
// whose words still match. Throws an Error whose message can be shown.
export function readPack(bytes, { game, phrases }) {
  let files;
  let count = 0;
  let total = 0;
  try {
    files = unzipSync(bytes, {
      filter: ({ name, originalSize }) => {
        // Macs add hidden copies when they zip a folder.
        if (/(^|\/)(__MACOSX\/|\.)/.test(name)) return false;
        if (!/\.(json|mp3)$/i.test(name) || originalSize > BIGGEST_FILE)
          return false;
        total += originalSize;
        return ++count <= MOST_FILES && total <= BIGGEST_TOTAL;
      },
    });
  } catch {
    throw new Error("That file isn't a zip this page can read.");
  }
  // Unzipping and zipping again on a computer often adds an outer folder.
  const path = Object.keys(files).find((n) => /(^|\/)voice\.json$/.test(n));
  let about = null;
  try {
    about = JSON.parse(strFromU8(files[path]));
  } catch {}
  if (about?.format !== FORMAT)
    throw new Error("That zip doesn't have a recorded voice in it.");
  if (about.version !== VERSION)
    throw new Error("That voice was made by a different version.");
  if (about.game !== game) throw new Error("That voice is for another game.");
  const folder = path.slice(0, -"voice.json".length);
  const clips = {};
  for (const [key, text] of Object.entries(phrases)) {
    const clip = Object.hasOwn(about.clips ?? {}, key) && about.clips[key];
    const data = clip && files[folder + clip.file];
    if (data?.length && clip.text === text)
      clips[key] = { bytes: data, seconds: Number(clip.seconds) || 0, text };
  }
  return { name: String(about.name ?? "My voice").slice(0, 40), clips };
}
