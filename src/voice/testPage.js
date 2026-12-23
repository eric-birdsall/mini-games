// A throwaway page (play/voice-test/) that proves Record My Voice can work on
// a device: record, make an MP3, play it, save a zip, read it back, and still
// have it after closing the app. Phase 0 in PLAN.md; delete it afterwards.
import "@fontsource-variable/nunito";
import {
  level,
  problemWith,
  startTake,
  toMp3,
  toSamples,
  trim,
  RATE,
} from "./capture.js";
import { makePack, readPack } from "./pack.js";
import "./testPage.css";

const GAME = "perfectpizza";
const KEY = "next";
const PHRASES = { [KEY]: "Here comes a new order!" };
const LONGEST = 15;

const homeApp =
  navigator.standalone === true ||
  matchMedia("(display-mode: standalone)").matches;
const root = document.querySelector("#voice-test");
root.innerHTML = `
  <header>
    <h1>Voice test</h1>
    <p>You're using <b>${homeApp ? "a Home Screen app" : "a browser tab"}</b>. Recordings stay on this device.</p>
  </header>
  <section data-step="record">
    <h2>Record</h2>
    <p>Tap the button and say:</p>
    <blockquote>${PHRASES[KEY]}</blockquote>
    <button class="big" data-record>Record</button>
    <p class="says" role="status"></p>
  </section>
  <section data-step="play">
    <h2>Listen</h2>
    <button data-play disabled>Play my recording</button>
    <div class="ask" hidden>Did you hear yourself clearly? <button data-answer="yes">Yes</button><button data-answer="no">No</button></div>
    <p class="says" role="status"></p>
  </section>
  <section data-step="save">
    <h2>Save a zip</h2>
    <p>Try both buttons if you see both.</p>
    <button data-download disabled>Download the zip</button>
    <button data-share disabled>Share the zip</button>
    <div class="ask" hidden>Can you find the zip in your files? <button data-answer="yes">Yes</button><button data-answer="no">No</button></div>
    <p class="says" role="status"></p>
  </section>
  <section data-step="open">
    <h2>Open the zip</h2>
    <button data-open>Choose the zip</button>
    <input type="file" accept=".zip,application/zip" hidden />
    <p class="says" role="status"></p>
  </section>
  <section data-step="keep">
    <h2>Still here after closing</h2>
    <p>Close this page or app completely, then open it again.</p>
    <button data-kept disabled>Play the saved recording</button>
    <p class="says" role="status"></p>
  </section>
  <section class="results">
    <h2>Results</h2>
    <pre></pre>
    <button data-copy>Copy results</button>
    <p class="says" role="status"></p>
  </section>`;

const $ = (selector) => root.querySelector(selector);
const results = {};
function show(step, mark, text) {
  const section = $(`[data-step="${step}"]`);
  section.dataset.mark = mark;
  section.querySelector(".says").textContent = text;
  results[step] = `${mark}: ${text}`;
  report();
}
function report() {
  $(".results pre").textContent = [
    `Where: ${homeApp ? "Home Screen app" : "browser tab"}`,
    ...Object.entries(results).map(([step, text]) => `${step} - ${text}`),
    navigator.userAgent,
  ].join("\n");
}
const why = (error) => `${error?.name || "Error"}: ${error?.message || error}`;

let audio;
const context = () => {
  audio ??= new AudioContext();
  // Tapping a button is what lets a page make sound.
  audio.resume().catch(() => {});
  return audio;
};
async function play(bytes) {
  const ctx = context();
  const buffer = await ctx.decodeAudioData(bytes.slice().buffer);
  await ctx.resume();
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  return buffer.duration;
}

// The device's own store. One recording, so one record.
function store(mode, work) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open("minigames.voiceTest", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("clips");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const change = db.transaction("clips", mode);
      const request = work(change.objectStore("clips"));
      change.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      change.onabort = () => {
        db.close();
        reject(change.error);
      };
    };
  });
}

let clip = null;
let zip = null;
let take = null;
let limit = 0;
let busy = false;

const recordButton = $("[data-record]");
recordButton.onclick = async () => {
  if (busy) return;
  busy = true;
  try {
    if (!take) {
      context();
      show("record", "…", "Asking for the microphone");
      take = await startTake();
      recordButton.textContent = "Stop";
      recordButton.classList.add("live");
      show("record", "…", "Recording. Tap Stop when you're done.");
      limit = setTimeout(() => recordButton.click(), LONGEST * 1000);
    } else await finishTake();
  } catch (error) {
    take = null;
    resetRecord();
    show(
      "record",
      "✗",
      navigator.mediaDevices
        ? why(error)
        : "This page can't use the microphone here (it needs https).",
    );
  } finally {
    busy = false;
  }
};
function resetRecord() {
  clearTimeout(limit);
  recordButton.textContent = "Record again";
  recordButton.classList.remove("live");
}
async function finishTake() {
  const current = take;
  take = null;
  resetRecord();
  context();
  show("record", "…", "Making the MP3");
  const blob = await current.stop();
  const heard = await toSamples(blob, audio);
  const problem = problemWith(heard);
  if (problem === "silent")
    return show("record", "✗", "I didn't hear anything. Try again.");
  const samples = level(trim(heard));
  const started = performance.now();
  const bytes = await toMp3(samples);
  const took = Math.round(performance.now() - started);
  const seconds = +(samples.length / RATE).toFixed(2);
  clip = { bytes, seconds, text: PHRASES[KEY] };
  zip = new File(
    [makePack({ game: GAME, clips: { [KEY]: clip } })],
    `${GAME}-voice.zip`,
    { type: "application/zip" },
  );
  const note = { quiet: " It was very quiet.", loud: " It was too loud." };
  show(
    "record",
    "✓",
    `${seconds} seconds, ${Math.ceil(bytes.length / 1024)} KB MP3 made in ${took} ms (recorded as ${blob.type || "unknown"}).${note[problem] || ""}`,
  );
  $("[data-play]").disabled = false;
  $("[data-download]").disabled = false;
  const canShare = !!navigator.canShare?.({ files: [zip] });
  $("[data-share]").disabled = !canShare;
  if (!canShare) $("[data-share]").textContent = "Sharing a zip isn't possible";
  try {
    await store("readwrite", (s) =>
      s.put({ bytes, seconds, at: Date.now() }, KEY),
    );
    const firm = await navigator.storage?.persist?.();
    show(
      "keep",
      "…",
      `Saved on this device (${firm ? "protected" : "the browser may clear it"}). Now close and reopen.`,
    );
  } catch (error) {
    show("keep", "✗", why(error));
  }
}

$("[data-play]").onclick = async () => {
  try {
    await play(clip.bytes);
    $('[data-step="play"] .ask').hidden = false;
    show("play", "…", "Nothing? Check the volume and the silent switch.");
  } catch (error) {
    show("play", "✗", why(error));
  }
};
$("[data-download]").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(zip);
  link.download = zip.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  results["used download"] = "yes";
  $('[data-step="save"] .ask').hidden = false;
  show("save", "…", "Download started.");
};
$("[data-share]").onclick = async () => {
  results["used share"] = "yes";
  try {
    await navigator.share({ files: [zip] });
    $('[data-step="save"] .ask').hidden = false;
    show("save", "…", "Share sheet finished.");
  } catch (error) {
    show("save", "✗", `Share: ${why(error)}`);
  }
};
for (const [step, good, bad] of [
  ["play", "Heard clearly", "Not heard clearly"],
  ["save", "Zip found in files", "Zip not found"],
])
  $(`[data-step="${step}"] .ask`).onclick = ({ target }) => {
    const answer = target.dataset.answer;
    if (answer)
      show(step, answer === "yes" ? "✓" : "✗", answer === "yes" ? good : bad);
  };

const picker = $('input[type="file"]');
$("[data-open]").onclick = () => {
  context();
  picker.click();
};
picker.onchange = async () => {
  const [file] = picker.files;
  picker.value = "";
  if (!file) return;
  try {
    const { clips } = readPack(new Uint8Array(await file.arrayBuffer()), {
      game: GAME,
      phrases: PHRASES,
    });
    if (!clips[KEY]) throw new Error("The recording is missing from the zip.");
    const seconds = await play(clips[KEY].bytes);
    show("open", "✓", `Read the zip and played ${seconds.toFixed(1)} seconds.`);
  } catch (error) {
    show("open", "✗", why(error));
  }
};

let kept = null;
$("[data-kept]").onclick = async () => {
  try {
    await play(kept.bytes);
  } catch (error) {
    show("keep", "✗", why(error));
  }
};
$("[data-copy]").onclick = async () => {
  const says = $(".results .says");
  try {
    await navigator.clipboard.writeText($(".results pre").textContent);
    says.textContent = "Copied.";
  } catch {
    says.textContent = "Couldn't copy. A screenshot works too.";
  }
};

report();
store("readonly", (s) => s.get(KEY))
  .then((saved) => {
    if (!saved || clip) return;
    kept = saved;
    $("[data-kept]").disabled = false;
    show(
      "keep",
      "✓",
      `Found the recording from ${new Date(saved.at).toLocaleString()}.`,
    );
  })
  .catch((error) => show("keep", "✗", why(error)));

// Xbox controller: up / down moves between buttons, A presses. (Browsers only
// open the microphone prompt, share sheet and file picker from some presses.)
let before = [];
function pad() {
  requestAnimationFrame(pad);
  const now = [...(navigator.getGamepads?.() ?? [])].find(Boolean);
  if (!now) return;
  const stick = now.axes[1] ?? 0;
  const down = [
    now.buttons[12]?.pressed || stick < -0.6,
    now.buttons[13]?.pressed || stick > 0.6,
    now.buttons[0]?.pressed,
  ];
  const hit = down.map((on, i) => on && !before[i]);
  before = down;
  const buttons = [...root.querySelectorAll("button:enabled")].filter(
    (b) => b.offsetParent,
  );
  const at = buttons.indexOf(document.activeElement);
  if (hit[0]) buttons[Math.max(0, at - 1)]?.focus();
  if (hit[1]) buttons[Math.min(buttons.length - 1, at + 1)]?.focus();
  if (hit[2] && at >= 0) buttons[at].click();
}
pad();
