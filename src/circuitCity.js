// Circuit City: a snap-together electricity kit. Drag pieces from the tray
// onto the board, join their metal dots with wires, and lights glow, fans
// spin and music boxes play when the loop is complete. The electricity itself
// is worked out in shared/circuitCity.js.
import preview from "./assets/modes/circuit-city.jpg";
import voiceURL from "./assets/circuit-city/voice.mp3";
import voiceMap from "./assets/circuit-city/voice.json";
import {
  DIMMER_OHMS,
  LIGHT_COLORS,
  LIT,
  PARTS,
  PART_TYPES,
  PROJECTS,
  hasWire,
  line,
  matchParts,
  nextStep,
  running,
  solve,
} from "../shared/circuitCity.js";
import {
  DOT_X,
  HALF_H,
  ICONS,
  LIGHT_HUES,
  partArt,
  partIcon,
  skyline,
} from "./circuitCityArt.js";
import { nearest } from "./padBridge.js";
import {
  bindDialogEscape,
  pauseScreen,
  setPauseScreen,
} from "./pauseActions.js";
import { speaker } from "./voice/speaker.js";
import "./circuitCity.css";

const TITLE = "Circuit City";
const HOW_TO =
  "Drag pieces from the tray onto the board, or tap one to drop it on. Then join the shiny metal dots with wires: drag from one dot to another, or tap one and then the other. When there's a loop from the battery, through your pieces and back, everything comes to life! Tap a switch to flip it, hold the red button down, tap a light to change its color and tap the knob to turn it. To take a wire off, tap it and then tap the scissors. Drag a piece back to the tray to put it away. The book button has nine projects, and free building. Undo takes back the last thing, and the broom clears the board. Keyboard: arrows or WASD move the hand, Space grabs, taps and holds, X removes what's under the hand, U is undo, B opens the book and Esc pauses. On Xbox, a stick moves the hand, hold A to grab and drag, X removes, Y opens the book and B pauses.";
const SAVE = "minigames.circuitcity";
const WIRE_COLORS = [
  "#ff5f6d",
  "#ffb02e",
  "#4fd67f",
  "#45b4ff",
  "#c98bff",
  "#ff8fc4",
];
const NS = "http://www.w3.org/2000/svg";
const MOST_PARTS = 24;
const MOVE = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyI: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyK: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyJ: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
  KeyL: [1, 0],
};
const clamp = (x, a, b) => Math.min(Math.max(x, a), b);

export function installCircuitCity() {
  const games = document.querySelector('.choice-row[aria-label="Game"]');
  if (!games) return;
  const entry = document.createElement("button");
  entry.className = "choice";
  entry.dataset.game = "circuitcity";
  entry.setAttribute("aria-pressed", "false");
  entry.innerHTML = `<span class="map-thumb"><img src="${preview}" alt="A battery wired up to a glowing light, a fan and a music box on a circuit board" draggable="false"></span><strong>${TITLE}</strong><small>Snap in batteries, switches, lights and fans, join them with wires and bring them to life.</small>`;
  games.append(entry);
  entry.onclick = () => open();
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE)) || {};
    const parts = (saved.free?.parts || []).filter((p) => PARTS[p.type]);
    const ids = new Set(parts.map((p) => p.id));
    return {
      stars: saved.stars || [],
      free: {
        parts,
        wires: (saved.free?.wires || []).filter(
          (w) => ids.has(w.a[0]) && ids.has(w.b[0]),
        ),
      },
    };
  } catch {
    return { stars: [], free: { parts: [], wires: [] } };
  }
}

function sounds() {
  const audio = window.AudioContext ? new AudioContext() : null;
  const tone = (freq, start, length, type = "sine", volume = 0.1, slide) => {
    if (audio?.state !== "running") return;
    const at = audio.currentTime + start;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  };
  // One soft, looping breeze for all the fans.
  let breeze;
  if (audio) {
    const buffer = audio.createBuffer(
      1,
      audio.sampleRate * 2,
      audio.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    breeze = audio.createGain();
    breeze.gain.value = 0;
    filter.type = "lowpass";
    filter.frequency.value = 480;
    source.buffer = buffer;
    source.loop = true;
    source.connect(filter).connect(breeze).connect(audio.destination);
    source.start();
  }
  const run = (notes, gap, length, volume = 0.08) =>
    notes.forEach((f, i) => tone(f, i * gap, length, "triangle", volume));
  return {
    audio,
    resume: () => audio?.resume().catch(() => {}),
    breeze: (x) =>
      breeze?.gain.setTargetAtTime(
        Math.min(x, 1.6) * 0.09,
        audio.currentTime,
        0.2,
      ),
    lift: () => tone(380, 0, 0.1, "sine", 0.07, 560),
    snap: () => {
      tone(240, 0, 0.07, "square", 0.035);
      tone(620, 0.03, 0.09, "triangle", 0.1);
    },
    dot: () => tone(880, 0, 0.12, "sine", 0.07),
    wire: () => run([660, 990], 0.06, 0.13),
    away: () => tone(500, 0, 0.16, "sine", 0.07, 260),
    click: (on) => tone(on ? 760 : 460, 0, 0.07, "square", 0.04),
    alive: () => run([523, 659, 784, 1047], 0.07, 0.22),
    warm: () => tone(330, 0, 0.4, "sine", 0.08, 220),
    win: () => run([523, 659, 784, 1047, 1319, 1568], 0.1, 0.32),
    note: (freq, volume) => tone(freq, 0, 0.34, "triangle", volume),
  };
}
const TUNE = [
  784, 659, 523, 659, 784, 784, 880, 784, 0, 659, 784, 659, 587, 523, 0, 0,
];

function open() {
  document.exitPointerLock?.();
  const dialog = document.createElement("dialog");
  dialog.className = "circuit-city";
  dialog.setAttribute("aria-label", TITLE);
  const button = (name, label, art, key) =>
    `<button type="button" class="cc-round" data-${name} aria-label="${label}" title="${label}">${art}<kbd aria-hidden="true">${key}</kbd></button>`;
  dialog.innerHTML = `
    ${skyline()}
    <svg class="cc-board" tabindex="-1" aria-label="Circuit board">
      <defs>
        ${LIGHT_HUES.map((hue, i) => `<radialGradient id="cc-glow-${i}"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="${hue}" stop-opacity=".7"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></radialGradient>`).join("")}
        <pattern id="cc-pegs" width="40" height="40" patternUnits="userSpaceOnUse" x="-20" y="-20"><circle cx="20" cy="21.5" r="5.5" fill="#161c4a"/><circle cx="20" cy="20" r="4.5" fill="#5a66bd"/></pattern>
      </defs>
      <g data-world>
        <rect data-pegs fill="url(#cc-pegs)"/>
        <g data-glows></g><g data-ghosts></g><g data-parts></g><g data-ghost-wires></g><g data-wires></g><g data-dots></g><g data-top></g>
      </g>
    </svg>
    <div class="cc-bar">
      ${button("pause", "Pause", "Ⅱ", "Esc")}
      ${button("book", "Projects", ICONS.book, "B")}
      <button type="button" class="cc-prompt" data-prompt>${ICONS.say}<span></span></button>
      ${button("undo", "Undo", ICONS.undo, "U")}
      ${button("sweep", "Clear the board", ICONS.sweep, "C")}
    </div>
    <button type="button" class="cc-next" data-next hidden aria-label="Next project">${ICONS.next}</button>
    <nav class="cc-tray" aria-label="Pieces">
      ${PART_TYPES.map((t) => `<button type="button" data-piece="${t}" aria-label="${PARTS[t].name}">${partIcon(t)}</button>`).join("")}
    </nav>
    <div class="cc-confetti" data-confetti aria-hidden="true"></div>
    <section class="cc-book" data-cards hidden aria-label="Projects">
      <div class="cc-cards">
        <button type="button" data-card="free" aria-label="Build anything">${ICONS.free}</button>
        ${PROJECTS.map(
          (p, i) =>
            `<button type="button" data-card="${p.id}" aria-label="Project ${i + 1}"><b>${i + 1}</b><span>${p.parts.map(([t]) => partIcon(t)).join("")}</span><i aria-hidden="true">★</i></button>`,
        ).join("")}
      </div>
      <button type="button" class="cc-round" data-shut aria-label="Close">✕</button>
    </section>
    <div class="cc-hand" data-hand hidden aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M22 34V11a6 6 0 0 1 12 0v17l15 4q8 3 6 12l-3 14H26L10 41q-2-8 6-7Z" fill="#fff" stroke="#29163f" stroke-width="4" stroke-linejoin="round"/></svg></div>
    ${pauseScreen(TITLE, HOW_TO)}`;
  document.body.append(dialog);

  const get = (key) => dialog.querySelector(`[data-${key}]`);
  const all = (key) => [...dialog.querySelectorAll(`[data-${key}]`)];
  const svg = dialog.querySelector(".cc-board");
  const tray = dialog.querySelector(".cc-tray");
  const layer = {
    world: get("world"),
    glows: get("glows"),
    ghosts: get("ghosts"),
    parts: get("parts"),
    ghostWires: get("ghost-wires"),
    wires: get("wires"),
    dots: get("dots"),
    top: get("top"),
  };
  const windows = [...dialog.querySelectorAll(".cc-sky .w")]
    .map((el, i) => [((i * 7919) % 1009) / 1009, el])
    .sort((a, b) => a[0] - b[0])
    .map(([, el]) => el);
  const hand = get("hand");
  const sfx = sounds();
  const voice = speaker(sfx.audio, voiceURL, voiceMap);
  const make = (tag, attrs = {}, html = "") => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (html) el.innerHTML = html;
    return el;
  };

  const saved = load();
  let state = "playing"; // playing | book | paused
  let project = null; // null is free building
  let board = saved.free;
  let result = solve(board);
  let undo = [];
  let nextId =
    1 + Math.max(0, ...[...board.parts, ...board.wires].map((x) => x.id));
  let view = { cx: 0, cy: 0, s: 1, x0: 0, x1: 0, y0: 0, y1: 0 };
  let won = false;
  let said = ""; // the line on the prompt
  let named = new Set();
  let alive = 0; // how many things were running
  let shorted = false;
  let picked = null; // a tapped dot waiting for its other end
  let cutting = null; // a tapped wire showing its scissors
  let snipAt = null; // where those scissors are
  const views = new Map(); // part id -> its elements
  const wireViews = new Map();
  const grabs = new Map(); // pointer id -> what it's doing
  let frame;
  let previous = performance.now();
  let beat = 0;
  let step = 0;
  let sayTimer = 0;
  let promptTimer = 0;

  // --- Where things are ---------------------------------------------------
  const part = (id) => board.parts.find((p) => p.id === id);
  const dotAt = ([id, end]) => {
    const p = part(id);
    return { x: p.x + (end ? DOT_X : -DOT_X), y: p.y };
  };
  const toWorld = (x, y) => ({
    x: (x - view.cx) / view.s,
    y: (y - view.cy) / view.s,
  });

  function layout() {
    const w = dialog.clientWidth;
    const h = dialog.clientHeight;
    const bar = dialog.querySelector(".cc-bar").getBoundingClientRect();
    const low = tray.getBoundingClientRect();
    const top = bar.bottom + 8;
    const high = low.top - 8 - top;
    // Show at least enough board for the biggest project and every piece.
    const seen = [
      ...board.parts,
      ...(project?.parts || []).map(([, x, y]) => ({ x, y })),
    ];
    const needW = Math.max(
      w > high ? 860 : 440,
      ...seen.map((p) => 2 * (Math.abs(p.x) + 100)),
    );
    const needH = Math.max(
      w > high ? 440 : 560,
      ...seen.map((p) => 2 * (Math.abs(p.y) + 54)),
    );
    const s = Math.min(
      w / needW,
      high / needH,
      Math.max(1.1, Math.min(w, h) / 760),
    );
    view = { cx: w / 2, cy: top + high / 2, s };
    view.x1 = w / 2 / s - 98;
    view.x0 = -view.x1;
    view.y1 = high / 2 / s - 52;
    view.y0 = -view.y1;
    layer.world.setAttribute(
      "transform",
      `translate(${view.cx} ${view.cy}) scale(${s})`,
    );
    const pegs = get("pegs");
    const span = Math.max(w, h) / s + 80;
    for (const [k, v] of [
      ["x", -span],
      ["y", -span],
      ["width", span * 2],
      ["height", span * 2],
    ])
      pegs.setAttribute(k, v);
  }

  const room = (x, y, except) =>
    board.parts.every(
      (p) =>
        p.id === except || Math.abs(p.x - x) >= 180 || Math.abs(p.y - y) >= 100,
    );
  // The nearest free spot on the pegs, or null when the board is full there.
  function freeSpot(x, y, except) {
    const snap = (v, lo, hi) =>
      clamp(
        Math.round(v / 20) * 20,
        Math.ceil(lo / 20) * 20,
        Math.floor(hi / 20) * 20,
      );
    let best = null;
    let far = Infinity;
    const sx = snap(x, view.x0, view.x1);
    const sy = snap(y, view.y0, view.y1);
    if (room(sx, sy, except)) return { x: sx, y: sy };
    for (let gx = snap(view.x0, view.x0, view.x1); gx <= view.x1; gx += 20)
      for (let gy = snap(view.y0, view.y0, view.y1); gy <= view.y1; gy += 20) {
        const d = Math.hypot(gx - x, gy - y);
        if (d < far && room(gx, gy, except)) {
          far = d;
          best = { x: gx, y: gy };
        }
      }
    return best;
  }
  // See-through shapes still waiting for a piece like this one.
  function openGhosts(type, except) {
    if (!project || won) return [];
    const others = {
      ...board,
      parts: board.parts.filter((p) => p.id !== except),
    };
    const match = matchParts(project, others);
    return project.parts
      .filter(([t], i) => t === type && !match[i])
      .map(([, x, y]) => ({ x, y }))
      .filter((g) => room(g.x, g.y, except));
  }
  function landing(type, x, y, except) {
    const ghost = openGhosts(type, except).find(
      (g) => Math.hypot(g.x - x, g.y - y) < 110,
    );
    return ghost || freeSpot(x, y, except);
  }

  // --- Changing the board -------------------------------------------------
  const copy = () => JSON.stringify(board);
  function remember(before = copy()) {
    undo.push(before);
    if (undo.length > 40) undo.shift();
  }
  function save() {
    if (!project) saved.free = board;
    try {
      localStorage.setItem(
        SAVE,
        JSON.stringify({
          stars: saved.stars,
          free: {
            ...saved.free,
            parts: saved.free.parts.map((p) => ({ ...p, pressed: false })),
          },
        }),
      );
    } catch {}
  }
  function addPart(type, spot) {
    if (!spot || board.parts.length >= MOST_PARTS) {
      sfx.away();
      return null;
    }
    remember();
    const p = { id: nextId++, type, x: spot.x, y: spot.y };
    if (type === "light")
      p.color =
        board.parts.filter((q) => q.type === "light").length % LIGHT_COLORS;
    if (type === "dimmer") p.level = 0;
    if (type === "switch") p.on = false;
    board.parts.push(p);
    sfx.snap();
    changed();
    return p;
  }
  function removePart(id) {
    board.parts = board.parts.filter((p) => p.id !== id);
    board.wires = board.wires.filter((w) => w.a[0] !== id && w.b[0] !== id);
    if (picked?.[0] === id) picked = null;
    sfx.away();
    changed();
  }
  function connect(a, b) {
    if ((a[0] === b[0] && a[1] === b[1]) || hasWire(board, a, b)) return;
    remember();
    const used = board.wires.map((w) => w.color);
    const count = (c) => used.filter((u) => u === c).length;
    let color = 0;
    WIRE_COLORS.forEach((_, c) => {
      if (count(c) < count(color)) color = c;
    });
    board.wires.push({ id: nextId++, a, b, color });
    sfx.wire();
    changed();
  }
  function cut(id) {
    remember();
    board.wires = board.wires.filter((w) => w.id !== id);
    cutting = null;
    sfx.away();
    changed();
  }
  function goBack() {
    if (!undo.length) return sfx.away();
    board = JSON.parse(undo.pop());
    for (const p of board.parts) p.pressed = false;
    if (!project) saved.free = board;
    picked = cutting = null;
    grabs.clear();
    sfx.away();
    changed();
  }
  function sweep() {
    if (!board.parts.length) return;
    remember();
    board = { parts: [], wires: [] };
    picked = cutting = null;
    sfx.away();
    won = false;
    get("next").hidden = true;
    changed();
  }

  // Tapping a piece works it.
  function work(p) {
    if (p.type === "switch") {
      p.on = !p.on;
      sfx.click(p.on);
    } else if (p.type === "light") {
      p.color = ((p.color || 0) + 1) % LIGHT_COLORS;
      sfx.dot();
    } else if (p.type === "dimmer") {
      p.level = ((p.level || 0) + 1) % DIMMER_OHMS.length;
      sfx.click(true);
    } else {
      const g = views.get(p.id).g;
      g.classList.remove("wiggle");
      g.getBoundingClientRect();
      g.classList.add("wiggle");
      sfx.dot();
      return;
    }
    changed();
  }

  // --- Drawing ------------------------------------------------------------
  function wirePath(a, b, ends = [a.end, b.end]) {
    const k = clamp(Math.hypot(a.x - b.x, a.y - b.y) * 0.5, 34, 120);
    const out = (end) => (end === undefined ? 0 : end ? k : -k);
    return `M${a.x} ${a.y}C${a.x + out(ends[0])} ${a.y + 14} ${b.x + out(ends[1])} ${b.y + 14} ${b.x} ${b.y}`;
  }
  const pathOf = (w) => wirePath(dotAt(w.a), dotAt(w.b), [w.a[1], w.b[1]]);

  function place(p) {
    const v = views.get(p.id);
    const at = `translate(${p.x} ${p.y})`;
    v.g.setAttribute("transform", at);
    v.dots.setAttribute("transform", at);
    v.glow?.setAttribute("transform", at);
  }
  function draw() {
    for (const [id, v] of views)
      if (!part(id)) {
        v.g.remove();
        v.dots.remove();
        v.glow?.remove();
        views.delete(id);
      }
    for (const p of board.parts) {
      let v = views.get(p.id);
      if (!v) {
        const g = make("g", { class: `part ${p.type}` });
        g.append(make("g", { class: "body" }, partArt(p.type)));
        const dots = make(
          "g",
          {},
          [0, 1]
            .map((end) => {
              const x = end ? DOT_X : -DOT_X;
              return `<g class="dot" data-end="${end}"><circle class="ring" cx="${x}" r="24"/><circle cx="${x}" cy="2" r="15" fill="#5b6890"/><circle cx="${x}" r="15" fill="#e6ecf8"/><circle cx="${x}" r="8" fill="#a7b4d0"/><circle cx="${x - 4}" cy="-5" r="4" fill="#fff"/></g>`;
            })
            .join(""),
        );
        layer.parts.append(g);
        layer.dots.append(dots);
        v = { g, dots, blades: g.querySelector(".blades"), spin: 0, turn: 0 };
        if (p.type === "light") {
          v.glow = make("circle", {
            r: 150,
            cy: -3,
            opacity: 0,
          });
          layer.glows.append(v.glow);
        }
        views.set(p.id, v);
      }
      place(p);
      const level = Math.abs(result.parts[p.id]?.level || 0);
      const on = PARTS[p.type].load && level >= LIT;
      v.g.classList.toggle("on", !!(on || p.on));
      v.g.classList.toggle("down", !!p.pressed);
      v.g.classList.toggle("warm", result.shorted.includes(p.id));
      if (p.type === "light") {
        const hue = LIGHT_HUES[p.color || 0];
        const shine = on ? clamp(level, 0, 2) : 0;
        v.g.querySelector(".bulb").setAttribute("fill", hue);
        v.g
          .querySelector(".bulb")
          .setAttribute("opacity", on ? 0.65 + 0.35 * Math.min(shine, 1) : 0.4);
        v.g
          .querySelector(".hot")
          .setAttribute("opacity", on ? Math.min(shine * 0.55, 0.95) : 0);
        v.glow.setAttribute("fill", `url(#cc-glow-${p.color || 0})`);
        v.glow.setAttribute("opacity", Math.min(0.15 + shine * 0.7, 1) * +on);
        v.glow.setAttribute("r", 90 + 75 * shine);
      }
      if (p.type === "dimmer")
        v.g
          .querySelector(".dial")
          .setAttribute(
            "transform",
            `translate(0 0) rotate(${[60, 0, -60][p.level || 0]})`,
          );
      for (const dot of v.dots.children) {
        const end = +dot.dataset.end;
        dot.classList.toggle(
          "picked",
          !!picked && picked[0] === p.id && picked[1] === end,
        );
      }
    }
    for (const [id, v] of wireViews)
      if (!board.wires.some((w) => w.id === id)) {
        v.g.remove();
        wireViews.delete(id);
      }
    for (const w of board.wires) {
      let v = wireViews.get(w.id);
      if (!v) {
        const color = WIRE_COLORS[w.color || 0];
        const g = make(
          "g",
          { class: "wire" },
          `<path class="under"/><path class="lead" stroke="${color}"/><path class="flow"/><circle r="11" fill="${color}"/><circle r="11" fill="${color}"/>`,
        );
        layer.wires.append(g);
        v = {
          g,
          paths: [...g.querySelectorAll("path")],
          ends: [...g.querySelectorAll("circle")],
          flow: g.querySelector(".flow"),
          shift: 0,
        };
        wireViews.set(w.id, v);
      }
      const d = pathOf(w);
      for (const p of v.paths) p.setAttribute("d", d);
      [w.a, w.b].forEach((end, i) => {
        const at = dotAt(end);
        v.ends[i].setAttribute("cx", at.x);
        v.ends[i].setAttribute("cy", at.y);
      });
      const amps = result.wires[w.id] || 0;
      v.speed =
        Math.abs(amps) > 0.01
          ? Math.sign(amps) *
            clamp(60 + 160 * Math.sqrt(Math.abs(amps)), 70, 420)
          : 0;
      v.g.classList.toggle("live", !!v.speed);
      v.g.classList.toggle("warm", !!v.speed && result.shorted.length > 0);
    }
    drawGhosts();
    drawTop();
    const power = running(board, result).reduce(
      (sum, p) => sum + Math.min(1.5, Math.abs(result.parts[p.id].level)),
      0,
    );
    const bright = result.shorted.length
      ? 0
      : Math.ceil(windows.length * Math.min(1, power / 3.2));
    windows.forEach((w, i) => w.classList.toggle("lit", i < bright));
    get("undo").disabled = !undo.length;
    get("sweep").disabled = !board.parts.length;
  }
  function drawGhosts() {
    layer.ghosts.replaceChildren();
    layer.ghostWires.replaceChildren();
    for (const b of all("piece")) b.classList.remove("wanted");
    if (!project || won) return;
    const match = matchParts(project, board);
    project.parts.forEach(([type, x, y], i) => {
      if (match[i] || !room(x, y)) return;
      layer.ghosts.append(
        make(
          "g",
          { transform: `translate(${x} ${y})`, class: "ghost" },
          `<rect class="spot" x="-92" y="-54" width="184" height="108" rx="26"/>${partArt(type)}`,
        ),
      );
    });
    const next = nextStep(project, board, result);
    if (next.type)
      dialog
        .querySelector(`[data-piece="${next.type}"]`)
        .classList.add("wanted");
    (next.wires || []).forEach(([a, b], i) => {
      layer.ghostWires.append(
        make("path", {
          d: wirePath(dotAt(a), dotAt(b), [a[1], b[1]]),
          class: i ? "hint" : "hint first",
        }),
      );
    });
  }
  // The scissors on a tapped wire.
  function drawTop() {
    layer.top.replaceChildren();
    const w = board.wires.find((x) => x.id === cutting);
    if (!w) return (cutting = null);
    const path = wireViews.get(w.id).paths[0];
    const mid = path.getPointAtLength(path.getTotalLength() / 2);
    layer.top.append(
      make(
        "g",
        { transform: `translate(${mid.x} ${mid.y})`, class: "snip" },
        `<circle r="34" fill="#fff" stroke="#ff5f6d" stroke-width="6"/><g fill="none" stroke="#29163f" stroke-width="6" stroke-linecap="round"><circle cx="-9" cy="13" r="6"/><circle cx="9" cy="13" r="6"/><path d="M-6 7L9 -18M6 7L-9 -18"/></g>`,
      ),
    );
    snipAt = mid;
  }

  // --- Talking ------------------------------------------------------------
  function prompt(key, aloud = true) {
    said = key;
    get("prompt").querySelector("span").textContent = line(key).text;
    get("prompt").setAttribute(
      "aria-label",
      `${line(key).text} Tap to hear it again.`,
    );
    if (aloud) voice.say(line(key));
  }
  // The next instruction, once things have been still for a moment.
  function guide(wait = 700) {
    clearTimeout(promptTimer);
    if (!project || won) return;
    promptTimer = setTimeout(() => {
      if (state !== "playing" || won || !project) return;
      const { key } = nextStep(project, board, result);
      if (key !== said && !key.startsWith("done_")) prompt(key);
    }, wait);
  }

  function changed() {
    result = solve(board);
    draw();
    save();
    const on = running(board, result).length;
    if (result.shorted.length && !shorted) {
      sfx.warm();
      clearTimeout(promptTimer);
      prompt("short");
    } else if (on > alive) {
      sfx.alive();
      if (!alive && !project && said !== "works") prompt("works");
    }
    if (!result.shorted.length && shorted && !project) prompt("free", false);
    shorted = result.shorted.length > 0;
    alive = on;
    if (project && !won && !shorted && project.done(board, result)) win();
    else if (!shorted) guide();
  }

  function win() {
    won = true;
    clearTimeout(promptTimer);
    if (!saved.stars.includes(project.id)) saved.stars.push(project.id);
    save();
    drawGhosts();
    sfx.win();
    const key = `done_${project.id}`;
    const last = project === PROJECTS.at(-1);
    said = key;
    prompt(key, false);
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => {
      if (state !== "playing") return;
      const lines = [line(key)];
      if (last) lines.push(line("all_done"));
      voice.say({
        text: lines.map((l) => l.text).join(" "),
        keys: lines.flatMap((l) => l.keys),
      });
    }, 650);
    const box = get("confetti");
    box.replaceChildren(
      ...Array.from({ length: 44 }, (_, i) => {
        const bit = document.createElement(i % 6 ? "i" : "b");
        if (!(i % 6)) bit.textContent = "★";
        bit.style.cssText = `left:${Math.random() * 100}%;--c:${LIGHT_HUES[i % 5]};--d:${Math.random() * 0.7}s;--x:${Math.random() * 160 - 80}px;--t:${2 + Math.random() * 1.4}s`;
        return bit;
      }),
    );
    get("next").hidden = false;
  }

  function start(which) {
    if (!project) save();
    project = which;
    board = which ? { parts: [], wires: [] } : saved.free;
    undo = [];
    won = false;
    picked = cutting = null;
    named = new Set();
    grabs.clear();
    alive = 0;
    shorted = false;
    get("next").hidden = true;
    get("confetti").replaceChildren();
    clearTimeout(promptTimer);
    clearTimeout(sayTimer);
    result = solve(board);
    alive = running(board, result).length;
    layout();
    draw();
    prompt(which ? nextStep(which, board, result).key : "free");
  }
  const next = () => start(PROJECTS[PROJECTS.indexOf(project) + 1] || null);

  // --- Hands: fingers, mouse and the keyboard / controller hand -------------
  function dotNear(at, reach) {
    let best = null;
    let far = reach;
    for (const p of board.parts)
      for (const end of [0, 1]) {
        const d = Math.hypot(p.x + (end ? DOT_X : -DOT_X) - at.x, p.y - at.y);
        if (d < far) {
          far = d;
          best = [p.id, end];
        }
      }
    return best;
  }
  const partNear = (at, w = 62) =>
    board.parts.findLast(
      (p) => Math.abs(p.x - at.x) < w && Math.abs(p.y - at.y) < HALF_H + 4,
    );
  function wireNear(at) {
    let best = null;
    let far = Math.max(16, 20 / view.s);
    for (const [id, v] of wireViews) {
      const path = v.paths[0];
      const length = path.getTotalLength();
      for (let l = 12; l < length - 12; l += 10) {
        const p = path.getPointAtLength(l);
        const d = Math.hypot(p.x - at.x, p.y - at.y);
        if (d < far) {
          far = d;
          best = id;
        }
      }
    }
    return best;
  }
  const inTray = (x, y) => {
    const r = tray.getBoundingClientRect();
    return y > r.top - 6 && x > r.left - 20 && x < r.right + 20;
  };
  const dotReach = () => clamp(30 / view.s, 26, 46);

  function press(id, x, y) {
    sfx.resume();
    const at = toWorld(x, y);
    const grab = { x, y, at, moved: false };
    if (cutting) {
      const mid = snipAt;
      if (Math.hypot(mid.x - at.x, mid.y - at.y) < Math.max(38, 28 / view.s))
        return cut(cutting);
      cutting = null;
      drawTop();
    }
    const inner = partNear(at, 48);
    const dot = inner ? null : dotNear(at, dotReach());
    const p = inner || (!dot && partNear(at));
    if (dot) Object.assign(grab, { kind: "wire", from: dot });
    else if (p) {
      Object.assign(grab, {
        kind: "part",
        part: p.id,
        home: { x: p.x, y: p.y },
        before: copy(),
      });
      if (p.type === "button") {
        p.pressed = true;
        sfx.click(true);
        changed();
      }
    } else {
      const w = wireNear(at);
      if (w) {
        cutting = w;
        sfx.dot();
        drawTop();
      } else if (picked) {
        picked = null;
        draw();
      }
      return;
    }
    grabs.set(id, grab);
  }
  function pressPiece(id, type, x, y) {
    sfx.resume();
    sfx.lift();
    grabs.set(id, { kind: "new", type, x, y, moved: false });
  }

  function move(id, x, y) {
    const grab = grabs.get(id);
    if (!grab) return;
    const p = grab.kind === "part" && part(grab.part);
    if (grab.kind === "part" && !p) return grabs.delete(id);
    const slack = p?.type === "button" ? 26 : 10;
    if (!grab.moved) {
      if (Math.hypot(x - grab.x, y - grab.y) < slack) return;
      grab.moved = true;
      if (p) {
        sfx.lift();
        tray.classList.add("open");
        if (p.pressed) {
          p.pressed = false;
          changed();
        }
        const v = views.get(p.id);
        layer.parts.append(v.g);
        layer.dots.append(v.dots);
        v.g.classList.add("held");
      } else if (grab.kind === "wire") {
        picked = null;
        draw();
        grab.el = make(
          "g",
          { class: "wire" },
          '<path class="under"/><path class="lead" stroke="#ffe25e"/><circle r="13" fill="#ffe25e"/>',
        );
        layer.top.append(grab.el);
      } else {
        grab.el = make(
          "g",
          { class: "part held" },
          `<g class="body">${partArt(grab.type)}</g>`,
        );
        layer.top.append(grab.el);
      }
    }
    const at = toWorld(x, y);
    if (p) {
      p.x = clamp(grab.home.x + at.x - grab.at.x, view.x0 - 60, view.x1 + 60);
      p.y = Math.max(grab.home.y + at.y - grab.at.y, view.y0 - 20);
      place(p);
      for (const w of board.wires)
        if (w.a[0] === p.id || w.b[0] === p.id) {
          const v = wireViews.get(w.id);
          const d = pathOf(w);
          for (const el of v.paths) el.setAttribute("d", d);
          [w.a, w.b].forEach((end, i) => {
            const e = dotAt(end);
            v.ends[i].setAttribute("cx", e.x);
            v.ends[i].setAttribute("cy", e.y);
          });
        }
      const bin = inTray(x, y);
      tray.classList.toggle("bin", bin);
      views.get(p.id).g.classList.toggle("leaving", bin);
    } else if (grab.kind === "wire") {
      if (!part(grab.from[0])) return drop(id);
      const target = wireTarget(grab, at);
      const end = target ? dotAt(target) : at;
      const from = dotAt(grab.from);
      const d = wirePath(from, end, [grab.from[1], target?.[1]]);
      for (const el of grab.el.querySelectorAll("path"))
        el.setAttribute("d", d);
      const tip = grab.el.querySelector("circle");
      tip.setAttribute("cx", end.x);
      tip.setAttribute("cy", end.y);
      if (String(target) !== String(grab.over)) {
        grab.over = target;
        for (const el of dialog.querySelectorAll(".dot.over"))
          el.classList.remove("over");
        if (target) {
          views.get(target[0]).dots.children[target[1]].classList.add("over");
          sfx.dot();
        }
      }
    } else {
      grab.el.setAttribute(
        "transform",
        `translate(${at.x} ${at.y - (grab.touch ? 24 : 0)})`,
      );
    }
  }
  // Letting go near a dot, or anywhere on a piece, joins the nearest one.
  function wireTarget(grab, at) {
    const dot = dotNear(at, Math.max(46, 44 / view.s));
    if (dot && String(dot) !== String(grab.from)) return dot;
    const p = partNear(at, 80);
    if (!p || p.id === grab.from[0]) return null;
    return [p.id, at.x > p.x ? 1 : 0];
  }

  // The pointer went away (or the game paused) in the middle of something.
  function drop(id) {
    const grab = grabs.get(id);
    if (!grab) return;
    grabs.delete(id);
    grab.el?.remove();
    tray.classList.remove("open", "bin");
    for (const el of dialog.querySelectorAll(".dot.over"))
      el.classList.remove("over");
    const p = grab.kind === "part" && part(grab.part);
    if (p) {
      views.get(p.id).g.classList.remove("held", "leaving");
      if (grab.moved) Object.assign(p, grab.home);
      if (p.pressed) {
        p.pressed = false;
        sfx.click(false);
      }
      changed();
    }
  }
  function release(id, x, y) {
    const grab = grabs.get(id);
    if (!grab) return;
    if (grab.kind === "part") {
      const p = part(grab.part);
      if (!p || !grab.moved) {
        if (p && p.type !== "button") {
          grabs.delete(id);
          work(p);
        } else drop(id);
        return;
      }
      grabs.delete(id);
      tray.classList.remove("open", "bin");
      views.get(p.id).g.classList.remove("held", "leaving");
      remember(grab.before.replaceAll('"pressed":true', '"pressed":false'));
      if (inTray(x, y)) return removePart(p.id);
      const wanted = { x: p.x, y: p.y };
      Object.assign(p, landing(p.type, wanted.x, wanted.y, p.id) || grab.home);
      sfx.snap();
      changed();
    } else if (grab.kind === "wire") {
      if (grab.moved) {
        const target = wireTarget(grab, toWorld(x, y));
        drop(id);
        if (target) connect(grab.from, target);
        else sfx.away();
      } else {
        grabs.delete(id);
        if (picked && part(picked[0]) && String(picked) !== String(grab.from)) {
          const from = picked;
          picked = null;
          if (hasWire(board, from, grab.from)) draw();
          connect(from, grab.from);
        } else {
          picked = picked ? null : grab.from;
          sfx.dot();
          draw();
        }
      }
    } else {
      const { type } = grab;
      const over = inTray(x, y);
      drop(id);
      if (grab.moved && over) return;
      const at = toWorld(x, y);
      let spot;
      if (grab.moved) spot = landing(type, at.x, at.y);
      else spot = openGhosts(type)[0] || freeSpot(0, 0);
      const p = addPart(type, spot);
      if (p && !project && !named.has(type)) {
        named.add(type);
        prompt(`name_${type}`);
      }
    }
  }

  // Remove whatever is under the hand: a wire, or a piece and its wires.
  function removeAt(x, y) {
    const at = toWorld(x, y);
    const p = partNear(at, 90);
    const w = !p && wireNear(at);
    if (w) return cut(w);
    if (!p) return;
    remember();
    removePart(p.id);
  }

  svg.addEventListener("pointerdown", (event) => {
    if (state !== "playing" || event.button !== 0) return;
    event.preventDefault();
    hideHand();
    svg.setPointerCapture(event.pointerId);
    press(event.pointerId, event.clientX, event.clientY);
  });
  tray.addEventListener("pointerdown", (event) => {
    const piece = event.target.closest("[data-piece]");
    if (!piece || state !== "playing" || event.button !== 0) return;
    event.preventDefault();
    hideHand();
    tray.setPointerCapture(event.pointerId);
    pressPiece(
      event.pointerId,
      piece.dataset.piece,
      event.clientX,
      event.clientY,
    );
    grabs.get(event.pointerId).touch = event.pointerType !== "mouse";
  });
  for (const el of [svg, tray]) {
    el.addEventListener("pointermove", (e) =>
      move(e.pointerId, e.clientX, e.clientY),
    );
    el.addEventListener("pointerup", (e) =>
      release(e.pointerId, e.clientX, e.clientY),
    );
    el.addEventListener("pointercancel", (e) => drop(e.pointerId));
  }
  // Tabbing to a piece and pressing Enter (pointers are handled above).
  tray.addEventListener("click", (event) => {
    const piece = event.target.closest("[data-piece]");
    if (!piece || event.detail) return;
    pressPiece("key", piece.dataset.piece, 0, 0);
    release("key", 0, 0);
  });

  // The hand that the keyboard and controller move.
  const held = new Set();
  let at = null; // where the hand is, once it's been used
  let rush = 0;
  function showHand() {
    if (!at) at = { x: view.cx, y: view.cy };
    hand.hidden = false;
    hand.style.transform = `translate(${at.x}px, ${at.y}px)`;
  }
  function hideHand() {
    hand.hidden = true;
    if (grabs.has("hand")) drop("hand");
    hand.classList.remove("grab");
  }
  function handDown() {
    showHand();
    hand.classList.add("grab");
    const under = document.elementFromPoint(at.x, at.y)?.closest("button");
    if (under?.dataset.piece)
      pressPiece("hand", under.dataset.piece, at.x, at.y);
    else if (under && dialog.contains(under)) under.click();
    else press("hand", at.x, at.y);
  }
  function handUp() {
    hand.classList.remove("grab");
    if (at) release("hand", at.x, at.y);
  }
  function moveHand(dt) {
    let dx = 0;
    let dy = 0;
    for (const code of held) {
      dx += MOVE[code][0];
      dy += MOVE[code][1];
    }
    dx = Math.sign(dx);
    dy = Math.sign(dy);
    if (!dx && !dy) {
      // Coming to rest near a dot or a piece slides onto it.
      if (rush > 0 && !grabs.has("hand")) {
        const w = toWorld(at.x, at.y);
        const dot = dotNear(w, 34 / view.s);
        const p = !dot && partNear(w);
        const to = dot ? dotAt(dot) : p;
        if (to) {
          at.x = view.cx + to.x * view.s;
          at.y = view.cy + to.y * view.s;
          showHand();
        }
      }
      rush = 0;
      return;
    }
    rush = Math.min(1, rush + dt * 1.6);
    const speed = ((190 + 620 * rush) * dt) / (dx && dy ? Math.SQRT2 : 1);
    at.x = clamp(at.x + dx * speed, 8, dialog.clientWidth - 8);
    at.y = clamp(at.y + dy * speed, 8, dialog.clientHeight - 8);
    showHand();
    move("hand", at.x, at.y);
  }

  dialog.addEventListener("keydown", (event) => {
    if (state === "book") {
      const dir = {
        ArrowUp: "up",
        ArrowDown: "down",
        ArrowLeft: "left",
        ArrowRight: "right",
      }[event.code];
      if (!dir) return;
      event.preventDefault();
      event.stopPropagation();
      const items = [...get("cards").querySelectorAll("button")];
      const middle = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      };
      const from = items.includes(document.activeElement)
        ? document.activeElement
        : items[0];
      const others = items.filter((el) => el !== from);
      const i = nearest(middle(from), others.map(middle), dir);
      if (i >= 0) others[i].focus();
      return;
    }
    if (state !== "playing" || event.metaKey || event.ctrlKey) return;
    if (MOVE[event.code]) {
      event.preventDefault();
      event.stopPropagation();
      showHand();
      held.add(event.code);
    } else if (event.code === "Space" || event.code === "Enter") {
      // A button reached with Tab is pressed by the browser as usual.
      if (event.target.closest?.("button")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) handDown();
    } else if (!event.repeat) {
      const act = {
        KeyX: () => at && removeAt(at.x, at.y),
        KeyU: goBack,
        KeyC: sweep,
        KeyB: openBook,
        KeyN: () => !get("next").hidden && next(),
      }[event.code];
      if (!act) return;
      event.preventDefault();
      event.stopPropagation();
      act();
    }
  });
  dialog.addEventListener("keyup", (event) => {
    held.delete(event.code);
    if (event.code === "Space" || event.code === "Enter") handUp();
  });

  // --- Screens --------------------------------------------------------------
  function letGo() {
    held.clear();
    hand.classList.remove("grab");
    for (const id of [...grabs.keys()]) drop(id);
  }
  function openBook() {
    if (state !== "playing") return;
    letGo();
    state = "book";
    for (const b of all("card")) {
      b.classList.toggle("star", saved.stars.includes(b.dataset.card));
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.card === (project?.id || "free")),
      );
    }
    get("cards").hidden = false;
    hand.hidden = true;
    get("cards").querySelector('[aria-pressed="true"]').focus();
  }
  function shutBook() {
    get("cards").hidden = true;
    state = "playing";
    svg.focus({ preventScroll: true });
  }
  function pause() {
    if (state === "paused") return;
    if (state === "book") shutBook();
    letGo();
    state = "paused";
    voice.hush();
    clearTimeout(promptTimer);
    clearTimeout(sayTimer);
    sfx.breeze(0);
    setPauseScreen(dialog, true);
  }
  function resume() {
    state = "playing";
    previous = performance.now();
    setPauseScreen(dialog, false, svg);
    sfx.resume();
    guide();
  }
  dialog.padPlaying = () => state === "playing";
  // X takes away what's under the hand and Y opens the book.
  dialog.padKeys = { pump: ["x", "KeyX"], y: ["b", "KeyB"] };
  bindDialogEscape(dialog, () => {
    if (state === "playing") pause();
    else if (state === "book") shutBook();
    else resume();
  });
  get("pause").onclick = pause;
  get("book").onclick = openBook;
  get("shut").onclick = shutBook;
  get("undo").onclick = goBack;
  get("sweep").onclick = sweep;
  get("next").onclick = next;
  get("prompt").onclick = () => {
    sfx.resume();
    voice.say(line(said));
  };
  for (const b of all("card"))
    b.onclick = () => {
      sfx.resume();
      shutBook();
      start(PROJECTS.find((p) => p.id === b.dataset.card) || null);
    };
  get("pause-home").onclick = () => dialog.close();
  get("pause-resume").onclick = resume;
  get("pause-restart").onclick = () => {
    resume();
    if (project) start(project);
    else sweep();
  };
  // A clicked button hands the keyboard back to the board.
  dialog.addEventListener("click", (event) => {
    if (state === "playing" && event.detail && event.target.closest("button"))
      svg.focus({ preventScroll: true });
  });

  // --- Every frame ----------------------------------------------------------
  function tick(now) {
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    if (state === "playing") {
      moveHand(dt);
      let wind = 0;
      let music = 0;
      for (const p of board.parts) {
        const v = views.get(p.id);
        const level = result.parts[p.id]?.level || 0;
        if (p.type === "fan") {
          const aim = Math.abs(level) >= LIT ? -level * 900 : 0;
          v.spin += (aim - v.spin) * Math.min(1, dt * (aim ? 2.5 : 1.2));
          if (Math.abs(v.spin) > 2) {
            v.turn = (v.turn + v.spin * dt) % 360;
            v.blades.setAttribute("transform", `rotate(${v.turn})`);
          }
          wind += Math.abs(v.spin) / 900;
        } else if (p.type === "buzzer" && Math.abs(level) >= LIT)
          music = Math.max(music, Math.abs(level));
      }
      for (const v of wireViews.values())
        if (v.speed) {
          v.shift = (v.shift - v.speed * dt) % 30;
          v.flow.style.strokeDashoffset = v.shift;
        }
      sfx.breeze(wind);
      if (!music) {
        step = 0;
        beat = 0;
      } else if ((beat -= dt) <= 0) {
        beat = 0.26;
        const freq = TUNE[step++ % TUNE.length];
        if (freq) sfx.note(freq, 0.03 + 0.05 * Math.min(music, 1.5));
      }
    }
    frame = requestAnimationFrame(tick);
  }

  const onResize = () => {
    letGo();
    layout();
    if (at)
      at = {
        x: clamp(at.x, 8, dialog.clientWidth - 8),
        y: clamp(at.y, 8, dialog.clientHeight - 8),
      };
  };
  window.addEventListener("resize", onResize);
  window.addEventListener("blur", pause);
  dialog.addEventListener(
    "close",
    () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", pause);
      clearTimeout(promptTimer);
      clearTimeout(sayTimer);
      voice.hush();
      save();
      sfx.audio?.close().catch(() => {});
      dialog.remove();
      document.querySelector("#deploy")?.focus();
    },
    { once: true },
  );

  dialog.showModal();
  sfx.resume();
  svg.focus({ preventScroll: true });
  // First time: the first project. After that, back to your own board.
  start(saved.stars.length || board.parts.length ? null : PROJECTS[0]);
  frame = requestAnimationFrame(tick);
}
