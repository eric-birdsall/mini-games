// The ice kingdom in Tumble Town: a big walled castle and the slow
// roller-coaster track that winds through it. Plain data (no rendering or
// physics) so tests/iceCastle.test.js can check that the ride stays clear.
import { CatmullRomCurve3, Vector3 } from "three";

const ICE = [
  0x459ace, 0x77daff, 0xcdffff, 0x7d9bf6, 0xbbadff, 0x87eef6, 0xf4fdff,
];
const WHITE = 0xf4fdff;
const DEEP = 0x459ace;
const tint = (n) => ICE[((Math.floor(n) % 7) + 7) % 7];

export const KEEP = { x: 0, z: -4 };
// The rails sit this far below the rider's eyes.
export const RAIL_DROP = 1.6;

// Every block: x, z at its middle, y at its base, one high and one deep, and
// `width` long. `turn` lays the long side along z. `top` is an ornament.
export function iceCastleBlocks() {
  const out = [];
  const add = (x, y, z, color, width = 1, turn = false) => {
    const block = { x, y, z, color, width, turn, top: null };
    out.push(block);
    return block;
  };

  // A hollow square tower, `half` blocks from its middle to its wall.
  function tower(cx, cz, half, height, shift) {
    const small = half === 0.5;
    const steps = [];
    for (let d = -half; d <= half; d++) steps.push(d);
    for (let y = 0; y < height; y++)
      for (const dx of steps)
        for (const dz of steps) {
          const corner = Math.abs(dx) === half && Math.abs(dz) === half;
          if (Math.abs(dx) !== half && Math.abs(dz) !== half) continue;
          // Battlements on the big towers.
          if (!small && y === height - 1 && !corner && (dx + dz) % 2) continue;
          const b = add(cx + dx, y, cz + dz, tint(y + shift));
          if (y === height - 1 && corner)
            b.top = { kind: "crystal", color: dx === dz ? 0xb6faff : 0x8fa7ff };
        }
  }

  // ---- The curtain wall, with a front gate and an east gate on the track.
  const W = 26;
  const BACK = -22;
  const FRONT = 26;
  const EAST_GATE = 19;
  const WALL = 9;
  for (let x = -W; x <= W; x++)
    for (let z = BACK; z <= FRONT; z++) {
      if (Math.abs(x) !== W && z !== BACK && z !== FRONT) continue;
      if (Math.abs(x) >= W - 2 && (z <= BACK + 2 || z >= FRONT - 2)) continue;
      const front = z === FRONT ? Math.abs(x) : 99;
      const east = x === W ? Math.abs(z - EAST_GATE) : 99;
      const gate = Math.min(front, east);
      if (front >= 4 && front <= 6) continue; // the gate towers
      for (let y = 0; y < WALL; y++) {
        if (gate <= 2 && y < 5) continue;
        if (gate <= 3 && y === 5) continue; // the lintel
        if (y === WALL - 1 && (x + z) % 2) continue;
        add(x, y, z, gate <= 3 ? WHITE : tint(y + (x + z + 60) / 3));
      }
    }
  add(0, 5, FRONT, WHITE, 7);
  add(W, 5, EAST_GATE, WHITE, 7, true);
  for (const [x, z, h, k] of [
    [-W, BACK, 15, 2],
    [W, BACK, 15, 5],
    [-W, FRONT, 13, 0],
    [W, FRONT, 13, 3],
  ])
    tower(x, z, 2, h, k);
  tower(-5, FRONT, 1, 12, 1);
  tower(5, FRONT, 1, 12, 4);

  // ---- The great hall: the track runs straight down the middle.
  for (let z = 9; z <= 20; z++) {
    const end = z === 9 || z === 20;
    const window = z % 3 === 1 && z < 18; // z = 10, 13, 16
    for (const side of [-4, 4])
      for (let y = 0; y < 6; y++) {
        if (window && (y === 2 || y === 3)) continue;
        if (y === 4 && z < 18) {
          // Long blocks bridge the windows.
          if (window) add(side, y, z, WHITE, 3, true);
          continue;
        }
        add(side, y, z, tint(y + (z >> 1)));
      }
    if (end) {
      for (const side of [-3, 3])
        for (let y = 0; y < 5; y++) add(side, y, z, y % 2 ? WHITE : DEEP);
      add(0, 5, z, WHITE, 7);
    }
    add(0, 6, z, tint(z + 1), 9);
    add(0, 7, z, tint(z + 3), 5);
    const ridge = add(0, 8, z, z % 2 ? WHITE : 0x77daff);
    if (z % 3 === 0) ridge.top = { kind: "crystal", color: 0xb6faff };
  }

  // ---- The keep: the track goes in the front door, out of the back, then
  // climbs once around the outside.
  const { x: kx, z: kz } = KEEP;
  for (let dx = -4; dx <= 4; dx++)
    for (let dz = -4; dz <= 4; dz++) {
      if (Math.abs(dx) !== 4 && Math.abs(dz) !== 4) continue;
      const door = Math.abs(dz) === 4 && Math.abs(dx) <= 3;
      for (let y = 0; y < 10; y++) {
        if (door && Math.abs(dx) <= 2 && y < 4) continue;
        if (door && y === 4) continue;
        const pane =
          (Math.abs(dz) === 4 && Math.abs(dx) === 2) ||
          (Math.abs(dx) === 4 && Math.abs(dz) === 2);
        add(
          kx + dx,
          y,
          kz + dz,
          pane && y >= 6 && y <= 8 ? DEEP : tint(y + 3 + (Math.abs(dx) >> 1)),
        );
      }
    }
  for (const side of [-4, 4]) add(kx, 4, kz + side, WHITE, 7);
  for (let k = -4; k <= 4; k++) add(kx, 10, kz + k, WHITE, 9);
  for (let dx = -4; dx <= 4; dx += 2)
    for (let dz = -4; dz <= 4; dz += 2)
      if (Math.abs(dx) === 4 || Math.abs(dz) === 4) {
        const b = add(kx + dx, 11, kz + dz, 0x87eef6);
        if (Math.abs(dx) === 4 && Math.abs(dz) === 4)
          b.top = { kind: "gem", color: 0xbbadff };
      }
  for (let dx = -2; dx <= 2; dx++)
    for (let dz = -2; dz <= 2; dz++)
      if (Math.abs(dx) === 2 || Math.abs(dz) === 2)
        for (let y = 11; y < 16; y++)
          add(kx + dx, y, kz + dz, tint(y + dx + dz));
  for (let k = -2; k <= 2; k++) add(kx, 16, kz + k, WHITE, 5);
  for (let dx = -1; dx <= 1; dx++)
    for (let dz = -1; dz <= 1; dz++)
      if (dx || dz)
        for (let y = 17; y < 20; y++) add(kx + dx, y, kz + dz, tint(y + dx));
  for (let k = -1; k <= 1; k++) add(kx, 20, kz + k, WHITE, 3);
  add(kx, 21, kz, 0xbbadff);
  add(kx, 22, kz, 0x77daff).top = { kind: "crystal", color: 0xb6faff };

  // ---- The crystal tunnel at the bottom of the hill.
  for (let z = 6; z <= 12; z += 2) {
    for (const side of [-3, 3])
      for (let y = 0; y < 5; y++) add(17 + side, y, z, tint(y + z / 2));
    add(17, 5, z, WHITE, 7);
    add(17, 6, z, tint(z), 3).top = { kind: "gem", color: 0xbbadff };
  }

  // ---- Little ice houses.
  for (const [cx, cz] of [
    [-19, 14],
    [-19, 4],
    [-19, -7],
    [-12, -17],
    [21, -12],
  ]) {
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++)
        if (Math.abs(dx) === 2 || Math.abs(dz) === 2)
          for (let y = 0; y < 4; y++) {
            if (dz === 2 && ((!dx && y < 2) || (Math.abs(dx) <= 1 && y === 2)))
              continue;
            add(cx + dx, y, cz + dz, tint(y + dx + cz + 40));
          }
    add(cx, 2, cz + 2, WHITE, 3);
    for (let k = -2; k <= 2; k++) add(cx, 4, cz + k, WHITE, 5);
    for (let k = -1; k <= 1; k++) add(cx, 5, cz + k, 0xcdffff, 3);
    add(cx, 6, cz, 0x87eef6).top = { kind: "gem", color: 0xbbadff };
  }

  // ---- Slim towers around the courtyards.
  for (const [x, z, h, k] of [
    [-9.5, 12.5, 10, 2],
    [-9.5, 19.5, 8, 5],
    [9.5, 12.5, 10, 6],
    [9.5, 19.5, 8, 3],
    [-14.5, 9.5, 7, 1],
    [-15.5, -1.5, 9, 4],
    [-2.5, -18.5, 9, 0],
    [4.5, -18.5, 11, 2],
    [12.5, -17.5, 9, 5],
    [22.5, -4.5, 8, 1],
    [22.5, 3.5, 7, 6],
  ])
    tower(x, z, 0.5, h + 1, k);

  // ---- An avenue of ice posts leading up to the front gate, and a few by
  // the bend outside.
  for (const [x, z] of [
    [-4, 30],
    [4, 30],
    [-4, 34],
    [4, 34],
    [-4, 38],
    [4, 38],
    [28, 32],
    [22, 36],
    [14, 41],
  ])
    for (let y = 0; y < 4; y++) {
      const b = add(x, y, z, tint(y + z));
      if (y === 3) b.top = { kind: "gem", color: 0xbbadff };
    }
  return out;
}

// Eye positions along the track. It is a closed loop.
function trackPoints() {
  const points = [
    [0, 2, 38],
    [0, 2, 30],
    [0, 2, 22],
    [0, 2, 14],
    [0, 2, 6],
    [0, 2, -2],
    [0, 2, -8.1],
    [1.2, 2, -11.1],
    [4.1, 2, -12.3],
  ];
  // Once around the keep, climbing.
  const turns = 9;
  for (let i = 0; i <= turns; i++) {
    const a = -Math.PI / 4 + (i / turns) * Math.PI * 2;
    const climb = i / turns;
    points.push([
      KEEP.x + Math.cos(a) * 10,
      2.2 + 7.6 * climb,
      KEEP.z + Math.sin(a) * 10,
    ]);
  }
  points.push(
    [13, 8.6, -6],
    [16.4, 5.6, -0.5],
    [17, 2.7, 5],
    [17, 2, 10],
    [18.6, 2, 15.6],
    [23, 2, 18.8],
    [28, 2, 19.2],
    [33, 2.6, 23],
    [34, 4.2, 32],
    [29, 5.6, 41],
    [19, 6, 47.5],
    [8, 4.6, 49.5],
    [1.6, 2.8, 45.5],
  );
  return points;
}

export function iceCastleTrack() {
  const curve = new CatmullRomCurve3(
    trackPoints().map((p) => new Vector3(...p)),
    true,
    "centripetal",
  );
  curve.arcLengthDivisions = 1200;
  return curve;
}

// Straight-line distance from a point to the nearest part of a resting block.
export function blockDistance(block, p) {
  const hx = block.turn ? 0.5 : block.width / 2;
  const hz = block.turn ? block.width / 2 : 0.5;
  return Math.hypot(
    Math.max(0, Math.abs(p.x - block.x) - hx),
    Math.max(0, block.y - p.y, p.y - block.y - 1),
    Math.max(0, Math.abs(p.z - block.z) - hz),
  );
}
