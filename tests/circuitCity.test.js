import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  PART_TYPES,
  PROJECTS,
  nextStep,
  solve,
  voicePhrases,
} from "../shared/circuitCity.js";

const make = (types, joins = [], extra = {}) => ({
  parts: types.map((type, id) => ({ id, type, x: 0, y: 0, ...extra[id] })),
  wires: joins.map(([i, a, j, b], id) => ({ id, a: [i, a], b: [j, b] })),
});
const level = (board, id) => solve(board).parts[id].level;
const near = (a, b, by = 0.06) =>
  assert.ok(Math.abs(a - b) < by, `${a} is not near ${b}`);
const RING3 = [
  [0, 1, 1, 1],
  [1, 0, 2, 1],
  [2, 0, 0, 0],
];

test("a light needs a whole loop", () => {
  const loop = PROJECTS[0].wires;
  near(Math.abs(level(make(["battery", "light"], loop), 1)), 1);
  assert.equal(level(make(["battery", "light"], loop.slice(1)), 1), 0);
  assert.equal(level(make(["battery", "light"]), 1), 0);
  assert.deepEqual(solve(make([])).shorted, []);
});

test("lights in one loop share, lights in their own loops don't", () => {
  const row = make(["battery", "light", "light"], RING3);
  near(Math.abs(level(row, 1)), 0.5);
  const side = make(["battery", "light", "light"], PROJECTS[5].wires);
  near(Math.abs(level(side, 1)), 1, 0.08);
  near(Math.abs(level(side, 2)), 1, 0.08);
});

test("batteries nose to tail push harder, and head to head cancel out", () => {
  near(
    Math.abs(
      level(make(["battery", "battery", "light"], PROJECTS[6].wires), 2),
    ),
    1.9,
    0.1,
  );
  const against = make(
    ["battery", "battery", "light"],
    [
      [0, 1, 1, 1],
      [1, 0, 2, 1],
      [2, 0, 0, 0],
    ],
  );
  near(level(against, 2), 0);
});

test("a fan turns the other way when the battery is turned round", () => {
  const one = level(make(["battery", "fan"], PROJECTS[0].wires), 1);
  const other = level(
    make(
      ["battery", "fan"],
      [
        [0, 1, 1, 0],
        [1, 1, 0, 0],
      ],
    ),
    1,
  );
  near(one, -other);
  assert.ok(one * other < 0);
});

test("a shortcut is spotted, ordinary builds never are", () => {
  const short = make(
    ["battery", "light"],
    [...PROJECTS[0].wires, [0, 0, 0, 1]],
  );
  assert.deepEqual(solve(short).shorted, [0]);
  assert.ok(Math.abs(level(short, 1)) < 0.12);
  // Ten bright lights, each on its own loop.
  const many = make(
    ["battery", ...Array(10).fill("light")],
    Array.from({ length: 10 }, (_, i) => [
      [0, 1, i + 1, 1],
      [i + 1, 0, 0, 0],
    ]).flat(),
  );
  assert.deepEqual(solve(many).shorted, []);
});

test("the current in the wires adds up at every dot", () => {
  const p = PROJECTS.at(-1);
  const board = make(
    p.parts.map(([type]) => type),
    p.wires,
    { 1: { on: true } },
  );
  const r = solve(board);
  const out = r.wires[0]; // battery + to the switch
  near(out, r.parts[0].amps, 1e-3);
  near(out, 0.3 + 0.2 + 0.15, 0.08);
});

test("every project can be built by following its steps", () => {
  const lines = voicePhrases();
  for (const p of PROJECTS) {
    const board = { parts: [], wires: [] };
    const said = [];
    for (let turn = 0; turn < 30; turn++) {
      const step = nextStep(p, board);
      assert.ok(lines[step.key], step.key);
      said.push(step.key);
      if (step.key.startsWith("done_")) break;
      if (step.type) {
        const at = p.parts.findIndex(
          ([type, x, y]) =>
            type === step.type &&
            !board.parts.some((q) => q.x === x && q.y === y),
        );
        board.parts.push({
          id: board.parts.length,
          type: step.type,
          x: p.parts[at][1],
          y: p.parts[at][2],
          level: 0,
        });
      } else if (step.key === "wire")
        board.wires.push({
          id: board.wires.length,
          a: step.wires[0][0],
          b: step.wires[0][1],
        });
      else if (step.key === "flip")
        board.parts.find((q) => q.type === "switch").on = true;
      else if (step.key === "hold")
        board.parts.find((q) => q.type === "button").pressed = true;
      else if (step.key === "turn")
        board.parts.find((q) => q.type === "dimmer").level = 1;
      else assert.fail(`${p.id} is stuck on ${step.key}`);
      assert.deepEqual(solve(board).shorted, []);
    }
    assert.equal(said.at(-1), `done_${p.id}`);
  }
});

test("the see-through shapes fit on small screens and don't overlap", () => {
  for (const p of PROJECTS)
    p.parts.forEach(([type, x, y], i) => {
      assert.ok(PART_TYPES.includes(type));
      assert.ok(Math.abs(x) + 95 <= 230 && Math.abs(y) + 48 <= 240, p.id);
      for (const [, ox, oy] of p.parts.slice(i + 1))
        assert.ok(Math.abs(x - ox) >= 200 || Math.abs(y - oy) >= 110, p.id);
    });
});

test("every line has a recorded clip", () => {
  const file = new URL(
    "../src/assets/circuit-city/voice.json",
    import.meta.url,
  );
  assert.ok(existsSync(file));
  assert.deepEqual(
    Object.keys(JSON.parse(readFileSync(file))).sort(),
    Object.keys(voicePhrases()).sort(),
  );
});
