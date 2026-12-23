// The ice kingdom in Tumble Town: a big walled castle and the slow
// roller-coaster track that winds through it. Plain data (no rendering or
// physics) so tests/tumblePlaces.test.js can check that the ride stays clear.
import {
  blockSet,
  climb,
  flight,
  loopTrack,
  smoothstep,
  stretch,
} from "./rideTrack.js";

const ICE = [
  0x459ace, 0x77daff, 0xcdffff, 0x7d9bf6, 0xbbadff, 0x87eef6, 0xf4fdff,
];
const WHITE = 0xf4fdff;
const DEEP = 0x459ace;
const tint = (n) => ICE[((Math.floor(n) % 7) + 7) % 7];

const KEEP = { x: 0, z: -4 };
const crystal = (color) => ["crystal", color, 0, 1.2, 0, 1, 1, 1];
const gem = (color) => ["gem", color, 0, 0.95, 0, 1, 1, 1];

function blocks() {
  const { blocks: out, add } = blockSet();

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
            b.parts.push(crystal(dx === dz ? 0xb6faff : 0x8fa7ff));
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
    if (z % 3 === 0) ridge.parts.push(crystal(0xb6faff));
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
          b.parts.push(gem(0xbbadff));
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
  add(kx, 22, kz, 0x77daff).parts.push(crystal(0xb6faff));

  // ---- The crystal tunnel at the bottom of the hill.
  for (let z = 6; z <= 12; z += 2) {
    for (const side of [-3, 3])
      for (let y = 0; y < 5; y++) add(17 + side, y, z, tint(y + z / 2));
    add(17, 5, z, WHITE, 7);
    add(17, 6, z, tint(z), 3).parts.push(gem(0xbbadff));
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
    add(cx, 6, cz, 0x87eef6).parts.push(gem(0xbbadff));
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
      if (y === 3) b.parts.push(gem(0xbbadff));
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
  points.push(...climb(KEEP.x, KEEP.z, 10, -Math.PI / 4, 1, 2.2, 9.8));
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

// Outside the walls: look back at the castle, and go a bit faster.
const outside = (along) => stretch(along, 0.74, 0.9, 0.06);

// The helicopter: in high from the front, down among the roofs, round the
// tower and out high again.
const flightPoints = () => [
  [10.8, 22.6, 51],
  [12, 17.5, 36],
  [13, 14, 22],
  [13, 12.5, 9],
  // Once around the keep, climbing.
  ...climb(KEEP.x, KEEP.z, 13, 0, -1, 13, 21),
  [17, 22, -16],
  [27, 24, -26],
  [39, 25, -23],
  [46, 25, -6],
  [47, 25, 14],
  [43, 25.5, 34],
  [35, 26, 51],
  [24.5, 26.3, 61],
  [15, 25.4, 60],
];

export const iceCastle = {
  name: "Ice kingdom",
  blocks,
  track: () => loopTrack(trackPoints()),
  start: 0.985,
  // Things worth turning to look at: [x, y, z, how much (0 to 1)].
  gaze: (eye, along) => [
    [
      KEEP.x,
      eye.y + 0.5,
      KEEP.z,
      0.42 *
        smoothstep(eye.y, 2.3, 4) *
        (1 - smoothstep(Math.hypot(eye.x - KEEP.x, eye.z - KEEP.z), 10.5, 15)),
    ],
    [10, 5, 18, 0.62 * outside(along)],
  ],
  pace: (along) => 1 + 0.5 * outside(along),
  flight: flight(flightPoints(), KEEP, { x: 0, z: 0 }),
  look: {
    // Sunlight, sky light and the light bouncing off the ground.
    light: [0xffffff, 0xf2faff, 0xcfe6ff],
    ground: 0xd8f5ff,
    hills: [0xe9f8ff, 0xc3e6fb],
    rails: 0xff6fae,
    // A pine tree.
    tree: () => [
      ["cone", 0x5fb7a6, 1.6, 2.2, 2.6],
      ["cone", 0x5fb7a6, 3.1, 1.65, 2.6],
      ["cone", 0xf4fdff, 4.6, 1.1, 2.6],
    ],
  },
};
