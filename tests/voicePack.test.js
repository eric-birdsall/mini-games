import test from "node:test";
import assert from "node:assert/strict";
import { strToU8, unzipSync, zipSync } from "fflate";
import { makePack, readPack } from "../src/voice/pack.js";
import {
  level,
  peakOf,
  problemWith,
  toMp3,
  trim,
} from "../src/voice/capture.js";

const game = "perfectpizza";
const phrases = { next: "Here comes a new order!", done: "All done!" };
const bytes = Uint8Array.from({ length: 500 }, (_, i) => i % 256);
const pack = (over = {}) =>
  makePack({
    game,
    clips: { next: { bytes, seconds: 1.2, text: phrases.next } },
    ...over,
  });

test("a voice zip comes back the same, with skipped lines left out", () => {
  const { clips } = readPack(pack(), { game, phrases });
  assert.deepEqual(Object.keys(clips), ["next"]);
  assert.deepEqual(clips.next.bytes, bytes);
  assert.equal(clips.next.seconds, 1.2);
});

test("a zip remade on a Mac, inside a folder, still works", () => {
  const files = {};
  for (const [name, data] of Object.entries(unzipSync(pack()))) {
    files[`my voice/${name}`] = data;
    files[`__MACOSX/my voice/._${name.split("/").pop()}`] = strToU8("junk");
  }
  const { clips } = readPack(zipSync(files), { game, phrases });
  assert.deepEqual(clips.next.bytes, bytes);
});

test("the wrong files are turned down, and changed lines dropped", () => {
  const read = (data) => () => readPack(data, { game, phrases });
  assert.throws(read(strToU8("hello")), /isn't a zip/);
  assert.throws(read(zipSync({ "a.txt": strToU8("a") })), /recorded voice/);
  assert.throws(read(zipSync({ "voice.json": strToU8("null") })), /recorded/);
  assert.throws(read(pack({ game: "other" })), /another game/);
  const clips = {
    next: { bytes, seconds: 1, text: "Old words" },
    extra: { bytes, seconds: 1, text: "Not in the game" },
  };
  assert.deepEqual(readPack(pack({ clips }), { game, phrases }).clips, {});
});

test("takes are trimmed, levelled, checked and made into MP3", async () => {
  const rate = 24000;
  const take = new Float32Array(rate * 3);
  for (let i = rate; i < rate * 2; i++)
    take[i] = 0.2 * Math.sin((i / rate) * 440 * 2 * Math.PI);
  const cut = trim(take, rate, 0.1);
  assert.ok(Math.abs(cut.length / rate - 1.2) < 0.01);
  assert.ok(Math.abs(peakOf(level(cut)) - 0.89) < 0.001);
  assert.equal(problemWith(take), null);
  assert.equal(problemWith(new Float32Array(100)), "silent");
  assert.equal(problemWith(new Float32Array(100).fill(0.03)), "quiet");
  assert.equal(problemWith(new Float32Array(100).fill(1)), "loud");
  const mp3 = await toMp3(level(cut), rate);
  assert.equal(mp3[0], 0xff);
  assert.equal(mp3[1] & 0xe0, 0xe0);
  assert.ok(mp3.length > 5000 && mp3.length < 20000, `${mp3.length} bytes`);
});
