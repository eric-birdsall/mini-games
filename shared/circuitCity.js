// Circuit City's electricity, projects and spoken lines (the game is
// src/circuitCity.js). A board is
//   { parts: [{ id, type, x, y, on, pressed, level, color }],
//     wires: [{ id, a: [partId, end], b: [partId, end] }] }
// where end 0 is a part's left metal dot and end 1 its right one. A battery's
// right dot is its + end.

export const VOLTS = 3;
const BATTERY_OHMS = 0.3;
const WIRE_OHMS = 0.02;
const LEAK = 1e-6; // ties loose pieces to ground so the sums always work out
const SHORT_AMPS = 5;
// A light, fan or buzzer needs this much of one battery's push to run.
export const LIT = 0.12;

export const PARTS = {
  battery: { name: "Battery" },
  light: { name: "Light", ohms: 10, load: true },
  switch: { name: "Switch" },
  button: { name: "Button" },
  fan: { name: "Fan", ohms: 15, load: true },
  buzzer: { name: "Music box", ohms: 20, load: true },
  dimmer: { name: "Dimmer" },
};
export const PART_TYPES = Object.keys(PARTS);
export const LIGHT_COLORS = 5;
export const DIMMER_OHMS = [1, 8, 20];

const closed = (part) =>
  part.type === "switch" ? !!part.on : part.type === "button" && !!part.pressed;

// Ohms through a part, or null when nothing can get through it.
function ohms(part) {
  if (part.type === "battery") return BATTERY_OHMS;
  if (part.type === "dimmer") return DIMMER_OHMS[part.level || 0];
  if (PARTS[part.type].load) return PARTS[part.type].ohms;
  return closed(part) ? WIRE_OHMS : null;
}

// Solve the whole board (nodal analysis: every metal dot is a node, every
// wire a tiny resistor, so each wire's own current comes out too).
// `parts[id]` is { level, amps }: level 1 is one battery's full push, and is
// negative when the electricity goes right to left. `wires[id]` is the amps
// from its a end to its b end. `shorted` lists the batteries with nothing
// in the way.
export function solve(board) {
  const node = new Map();
  board.parts.forEach((part, i) => node.set(part.id, i * 2));
  const n = board.parts.length * 2;
  const m = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let i = 0; i < n; i++) m[i][i] = LEAK;
  const join = (a, b, r) => {
    const g = 1 / r;
    m[a][a] += g;
    m[b][b] += g;
    m[a][b] -= g;
    m[b][a] -= g;
  };
  for (const part of board.parts) {
    const i = node.get(part.id);
    const r = ohms(part);
    if (r !== null) join(i, i + 1, r);
    if (part.type === "battery") {
      m[i][n] -= VOLTS / BATTERY_OHMS;
      m[i + 1][n] += VOLTS / BATTERY_OHMS;
    }
  }
  const dot = ([id, end]) => node.get(id) + end;
  for (const wire of board.wires) join(dot(wire.a), dot(wire.b), WIRE_OHMS);

  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++)
      if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = c + 1; r < n; r++) {
      const f = m[r][c] / m[c][c];
      if (f) for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  const v = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let sum = m[r][n];
    for (let k = r + 1; k < n; k++) sum -= m[r][k] * v[k];
    v[r] = sum / m[r][r];
  }

  const result = { parts: {}, wires: {}, shorted: [] };
  const tidy = (x) => (Math.abs(x) < 1e-4 ? 0 : x);
  for (const part of board.parts) {
    const i = node.get(part.id);
    const drop = v[i] - v[i + 1];
    const r = ohms(part);
    let amps = r === null ? 0 : drop / r;
    if (part.type === "battery") amps = (VOLTS + drop) / r; // out of its + end
    amps = tidy(amps);
    result.parts[part.id] = {
      level: r === null ? 0 : tidy(drop / VOLTS),
      amps,
    };
    if (part.type === "battery" && Math.abs(amps) > SHORT_AMPS)
      result.shorted.push(part.id);
  }
  for (const wire of board.wires)
    result.wires[wire.id] = tidy((v[dot(wire.a)] - v[dot(wire.b)]) / WIRE_OHMS);
  return result;
}

const sameDot = (a, b) => a[0] === b[0] && a[1] === b[1];
export const hasWire = (board, a, b) =>
  board.wires.some(
    (w) =>
      (sameDot(w.a, a) && sameDot(w.b, b)) ||
      (sameDot(w.a, b) && sameDot(w.b, a)),
  );

// The lights, fans and music boxes that are running.
export function running(board, result = solve(board)) {
  return board.parts.filter(
    (p) => PARTS[p.type].load && Math.abs(result.parts[p.id].level) >= LIT,
  );
}

const without = (board, id) => ({
  parts: board.parts.filter((p) => p.id !== id),
  wires: board.wires.filter((w) => w.a[0] !== id && w.b[0] !== id),
});
const allOpen = (board) => ({
  ...board,
  parts: board.parts.map((p) => ({ ...p, on: false, pressed: false })),
});
const runs = (board, type, r) => running(board, r).some((p) => p.type === type);
// Running now, and off once every switch and button is let go.
const switched = (board, type, r) =>
  runs(board, type, r) && !runs(allOpen(board), type);
const lit = (board, r) => running(board, r).filter((p) => p.type === "light");
const has = (board, type) => board.parts.some((p) => p.type === type);

// The project cards. `parts` is [type, x, y] for the see-through shapes on
// the board and `wires` joins them ([part index, end] pairs). Any build that
// passes `done` counts, wherever its pieces are.
export const PROJECTS = [
  {
    id: "light",
    parts: [
      ["battery", 0, 90],
      ["light", 0, -80],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 0, 0],
    ],
    done: (b, r) => runs(b, "light", r),
  },
  {
    id: "switch",
    parts: [
      ["battery", 0, 100],
      ["switch", 105, -70],
      ["light", -105, -70],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 2, 1],
      [2, 0, 0, 0],
    ],
    done: (b, r) => has(b, "switch") && switched(b, "light", r),
  },
  {
    id: "fan",
    parts: [
      ["battery", 0, 100],
      ["button", 105, -70],
      ["fan", -105, -70],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 2, 1],
      [2, 0, 0, 0],
    ],
    done: (b, r) => switched(b, "fan", r),
  },
  {
    id: "doorbell",
    parts: [
      ["battery", 0, 100],
      ["button", 105, -70],
      ["buzzer", -105, -70],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 2, 1],
      [2, 0, 0, 0],
    ],
    done: (b, r) => switched(b, "buzzer", r),
  },
  {
    id: "row",
    parts: [
      ["battery", 0, 100],
      ["light", 105, -70],
      ["light", -105, -70],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 2, 1],
      [2, 0, 0, 0],
    ],
    // One loop: take a light away and another goes out.
    done: (b, r) => {
      const on = lit(b, r);
      return on.some((l) => lit(without(b, l.id)).length < on.length - 1);
    },
  },
  {
    id: "bright",
    parts: [
      ["battery", 0, 140],
      ["light", 0, 0],
      ["light", 0, -140],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 0, 0],
      [1, 1, 2, 1],
      [2, 0, 1, 0],
    ],
    // Two loops: both lights at full brightness.
    done: (b, r) =>
      lit(b, r).filter((l) => Math.abs(r.parts[l.id].level) > 0.8).length > 1,
  },
  {
    id: "super",
    parts: [
      ["battery", -105, 90],
      ["battery", 105, 90],
      ["light", 0, -80],
    ],
    wires: [
      [0, 1, 1, 0],
      [1, 1, 2, 1],
      [2, 0, 0, 0],
    ],
    done: (b, r) => lit(b, r).some((l) => Math.abs(r.parts[l.id].level) > 1.4),
  },
  {
    id: "dimmer",
    parts: [
      ["battery", 0, 100],
      ["dimmer", 105, -70],
      ["light", -105, -70],
    ],
    wires: [
      [0, 1, 1, 1],
      [1, 0, 2, 1],
      [2, 0, 0, 0],
    ],
    // The knob has been turned, and turning it back changes a light.
    done: (b, r) =>
      b.parts.some((d) => {
        if (d.type !== "dimmer" || !d.level) return false;
        const up = solve({
          ...b,
          parts: b.parts.map((p) => (p === d ? { ...p, level: 0 } : p)),
        });
        return lit(b, r).some(
          (l) =>
            Math.abs(up.parts[l.id].level) >
            Math.abs(r.parts[l.id].level) + 0.1,
        );
      }),
  },
  {
    id: "party",
    parts: [
      ["battery", -105, 180],
      ["switch", 105, 180],
      ["buzzer", 0, 60],
      ["fan", 0, -60],
      ["light", 0, -180],
    ],
    wires: [
      [0, 1, 1, 0],
      [1, 1, 2, 1],
      [2, 0, 0, 0],
      [2, 1, 3, 1],
      [3, 0, 2, 0],
      [3, 1, 4, 1],
      [4, 0, 3, 0],
    ],
    done: (b, r) => ["light", "fan", "buzzer"].every((t) => switched(b, t, r)),
  },
];

// Which placed part stands in for each see-through shape: the nearest unused
// one of its type, or null.
export function matchParts(project, board) {
  const free = new Set(board.parts);
  return project.parts.map(([type, x, y]) => {
    let best = null;
    for (const p of free)
      if (
        p.type === type &&
        (!best ||
          Math.hypot(p.x - x, p.y - y) < Math.hypot(best.x - x, best.y - y))
      )
        best = p;
    free.delete(best);
    return best;
  });
}

// What to do next in a project: { key } of the line to say, plus the part
// type to fetch or the wires still to join.
export function nextStep(project, board, result = solve(board)) {
  if (project.done(board, result)) return { key: `done_${project.id}` };
  const match = matchParts(project, board);
  const gap = match.indexOf(null);
  if (gap >= 0) {
    const type = project.parts[gap][0];
    return { key: `add_${type}`, type };
  }
  const wires = project.wires
    .map(([i, a, j, b]) => [
      [match[i].id, a],
      [match[j].id, b],
    ])
    .filter(([a, b]) => !hasWire(board, a, b));
  // Everything is on the board: now something has to be switched on.
  const lever = match.find((p) => p.type === "switch" && !p.on);
  const button = match.find((p) => p.type === "button");
  const knob = match.find((p) => p.type === "dimmer");
  if (!wires.length) {
    if (lever) return { key: "flip" };
    if (button) return { key: "hold" };
    if (knob) return { key: "turn" };
  }
  if (result.shorted.length) return { key: "short", wires };
  return { key: wires.length ? "wire" : "loop", wires };
}

// Every line the game says. tools/make_circuit_voice.py records these.
const PHRASES = {
  free: "Build anything you like!",
  add_battery: "Drag the battery onto the board!",
  add_light: "Drag a light onto the board!",
  add_switch: "Drag the switch onto the board!",
  add_button: "Drag the button onto the board!",
  add_fan: "Drag the fan onto the board!",
  add_buzzer: "Drag the music box onto the board!",
  add_dimmer: "Drag the dimmer knob onto the board!",
  wire: "Now add the wires! Touch one shiny dot, then another.",
  flip: "Tap the switch to turn it on!",
  hold: "Press the big red button and hold it down!",
  turn: "Tap the knob to turn it!",
  loop: "Electricity needs a loop. Out of the battery, all the way around, and back again!",
  short:
    "Oops, a shortcut! The battery is getting warm. Put a light in the loop!",
  works: "It works! The electricity goes all the way around!",
  done_light: "You did it! The light is on!",
  done_switch: "You made a light switch, just like at home!",
  done_fan: "Whoosh! You made a fan!",
  done_doorbell: "Ding dong! You made a doorbell!",
  done_row:
    "Two lights in one loop! They share the electricity, so they glow softly.",
  done_bright: "Two loops! Now both lights are bright!",
  done_super: "Two batteries push harder. That light is super bright!",
  done_dimmer: "You turned the light down low. So cozy!",
  done_party: "Lights, music, and a breeze! It's a city party!",
  all_done: "You finished every project! You are a real inventor!",
  name_battery: "Battery! It pushes the electricity.",
  name_light: "Light! Tap it to change the color.",
  name_switch: "Switch! Tap it to turn it on and off.",
  name_button: "Button! Hold it down to let the electricity through.",
  name_fan: "Fan! It spins when electricity goes through.",
  name_buzzer: "Music box! It plays a tune.",
  name_dimmer: "Dimmer knob! Tap it to turn the electricity up or down.",
};
export const voicePhrases = () => ({ ...PHRASES });
export const line = (key) => ({ text: PHRASES[key], keys: [key] });
