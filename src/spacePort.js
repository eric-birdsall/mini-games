// The space port in Tumble Town: a giant rocket on its pad, a hangar, small
// rockets with gantries, fuel tanks and a control centre, with the ride
// through them.
import {
  blockSet,
  climb,
  flight,
  loopTrack,
  smoothstep,
  stretch,
} from "./rideTrack.js";

const RED = 0xf4484a;
const NAVY = 0x254486;
const SNOW = 0xfff8e8;
const STEEL = 0xe9eef6;
const SLATE = 0x809ac1;
const SKY = 0x42d9fa;
const AMBER = 0xffb32f;
const TEAL = 0x26bda1;
const VIOLET = 0xa473ed;
const ROCKET = { x: -6, z: -6 };

function blocks() {
  const { blocks: out, add } = blockSet();
  // The outline of a square, `half` blocks from its middle to its edge.
  const ring = (half, fn) => {
    for (let dx = -half; dx <= half; dx++)
      for (let dz = -half; dz <= half; dz++)
        if (Math.abs(dx) === half || Math.abs(dz) === half) fn(dx, dz);
  };

  // ---- The fence: hazard stripes, lamps, and two gates for the track.
  const W = 32;
  const BACK = -30;
  const FRONT = 28;
  for (let x = -W; x <= W; x++)
    for (let z = BACK; z <= FRONT; z++) {
      if (Math.abs(x) !== W && z !== BACK && z !== FRONT) continue;
      const gate =
        z === FRONT ? Math.min(Math.abs(x - 14), Math.abs(x + 24)) : 99;
      if (gate <= 2) continue;
      const lamp = gate > 4 && (x + z) % 6 === 0;
      const tall = gate === 3 ? 5 : lamp ? 5 : 3;
      for (let y = 0; y < tall; y++) {
        const b = add(
          x,
          y,
          z,
          gate === 3 || y === 2
            ? (x + y + z) % 2
              ? AMBER
              : NAVY
            : lamp
              ? STEEL
              : y
                ? 0xa4b6d6
                : SLATE,
        );
        if (lamp && y === tall - 1)
          b.parts.push(["ball", SKY, 0, 0.72, 0, 0.4, 0.4, 0.4]);
      }
    }
  for (const x of [14, -24]) {
    add(x, 5, FRONT, AMBER, 7);
    const b = add(x, 6, FRONT, NAVY, 5);
    for (const k of [-2, 0, 2])
      b.parts.push(["ball", RED, k, 0.65, 0, 0.3, 0.3, 0.3]);
  }

  // ---- The giant rocket on its pad. The ride climbs around it.
  const { x: rx, z: rz } = ROCKET;
  for (let k = -5; k <= 5; k++)
    add(rx, 0, rz + k, Math.abs(k) % 2 ? AMBER : NAVY, 11);
  for (let y = 1; y <= 18; y++)
    ring(2, (dx, dz) => {
      const b = add(
        rx + dx,
        y,
        rz + dz,
        y <= 2 ? 0xff9728 : y === 3 || y === 14 ? NAVY : y >= 16 ? RED : SNOW,
      );
      // Round windows on all four sides.
      if ((y === 7 || y === 11) && (!dx || !dz)) {
        const sx = Math.sign(dx);
        const sz = Math.sign(dz);
        const disc = (color, out, size) => [
          "ball",
          color,
          sx * out,
          0,
          sz * out,
          sx ? 0.16 : size,
          size,
          sz ? 0.16 : size,
        ];
        b.parts.push(disc(NAVY, 0.52, 0.95), disc(SKY, 0.62, 0.72));
      }
    });
  for (let k = -2; k <= 2; k++) add(rx, 19, rz + k, RED, 5);
  for (let y = 20; y <= 22; y++)
    ring(1, (dx, dz) => add(rx + dx, y, rz + dz, y === 21 ? SNOW : RED));
  for (let k = -1; k <= 1; k++) add(rx, 23, rz + k, RED, 3);
  add(rx, 24, rz, RED).parts.push(["cone", RED, 0, 1.5, 0, 0.6, 2, 0.6]);
  for (const [sx, sz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    for (const [out, high] of [
      [3, 8],
      [4, 5],
      [5, 3],
    ])
      for (let y = 1; y <= high; y++)
        add(rx + sx * out, y, rz + sz * out, y === high ? NAVY : RED);

  // ---- The hangar: the track runs through it.
  for (let z = 4; z <= 22; z++) {
    const end = z === 4 || z === 22;
    for (const side of [-6, 6])
      for (let y = 0; y < 7; y++) {
        const pane = !end && z % 4 && (y === 3 || y === 4);
        add(
          14 + side,
          y,
          z,
          pane ? SKY : y === 0 || end ? NAVY : y === 6 ? RED : STEEL,
        );
      }
    if (end)
      for (const side of [-5, -4, 4, 5])
        for (let y = 0; y < 7; y++)
          add(14 + side, y, z, (y + side + 6) % 2 ? AMBER : NAVY);
    add(14, 7, z, z % 2 ? STEEL : 0xc9d6ea, 13);
    add(14, 8, z, z % 2 ? 0xc9d6ea : STEEL, 9);
    const ridge = add(14, 9, z, end ? RED : NAVY, 5);
    if (z % 4 === 2)
      ridge.parts.push(["ball", SKY, 0, 0.6, 0, 0.35, 0.35, 0.35]);
  }

  // ---- Small rockets, each with a gantry tower.
  function rocket(x, z, high, body, trim, gantry) {
    for (let y = 0; y < high; y++)
      ring(1, (dx, dz) => {
        const b = add(
          x + dx,
          y,
          z + dz,
          y === 0 ? 0xff9728 : y === 1 || y >= high - 2 ? trim : body,
        );
        if (y === Math.round(high * 0.6) && !dx && dz === 1)
          b.parts.push(
            ["ball", NAVY, 0, 0, 0.52, 0.72, 0.72, 0.16],
            ["ball", SKY, 0, 0, 0.62, 0.52, 0.52, 0.17],
          );
      });
    for (let k = -1; k <= 1; k++) add(x, high, z + k, trim, 3);
    add(x, high + 1, z, trim).parts.push([
      "cone",
      trim,
      0,
      1.2,
      0,
      0.6,
      1.5,
      0.6,
    ]);
    for (const [sx, sz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      for (let y = 0; y < 4; y++) add(x + sx * 2, y, z + sz * 2, trim);
    for (let y = 0; y < high + 1; y++)
      for (const dx of [0, 1])
        for (const dz of [0, 1]) {
          const b = add(x + gantry + dx, y, z + dz - 1, y % 2 ? AMBER : NAVY);
          if (y === high && dx === dz)
            b.parts.push(["ball", RED, 0, 0.63, 0, 0.29, 0.29, 0.29]);
        }
  }
  rocket(-26, -24, 11, SNOW, TEAL, 4);
  rocket(-14, -25, 9, STEEL, VIOLET, 4);
  rocket(-2, -25, 11, SNOW, RED, 4);
  rocket(10, -25, 9, STEEL, AMBER, 4);
  rocket(23, -24, 12, SNOW, 0x498df4, -5);
  rocket(-14, 13, 9, SNOW, VIOLET, 4);
  rocket(-2, 13, 10, STEEL, TEAL, 4);

  // ---- The control centre, with a radar dish on top.
  const cx = 25;
  const cz = -8;
  for (let y = 0; y < 5; y++)
    for (let dx = -5; dx <= 5; dx++)
      for (let dz = -4; dz <= 4; dz++)
        if (Math.abs(dx) === 5 || Math.abs(dz) === 4)
          add(
            cx + dx,
            y,
            cz + dz,
            (y === 2 || y === 3) && (dx + dz) % 3
              ? SKY
              : y === 4
                ? NAVY
                : STEEL,
          );
  for (let k = -4; k <= 4; k++) add(cx, 5, cz + k, k % 2 ? SLATE : NAVY, 11);
  for (let y = 6; y < 9; y++)
    ring(2, (dx, dz) => add(cx + dx, y, cz + dz, y === 7 ? SKY : STEEL));
  for (let k = -2; k <= 2; k++) add(cx, 9, cz + k, NAVY, 5);
  for (let y = 10; y < 12; y++) {
    const b = add(cx, y, cz, STEEL);
    if (y === 11)
      b.parts.push(
        ["ball", SNOW, 0, 1.1, 0, 1.9, 0.6, 1.9],
        ["ball", RED, 0, 1.9, 0, 0.3, 0.3, 0.3],
      );
  }

  // ---- Fuel tanks.
  for (const [x, z, color] of [
    [23.5, 3, RED],
    [28.5, 3, TEAL],
    [23.5, 9, AMBER],
    [28.5, 9, RED],
    [23.5, 15, TEAL],
    [28.5, 15, AMBER],
    [23.5, 21, RED],
    [28.5, 21, TEAL],
  ]) {
    for (let y = 0; y < 6; y++)
      ring(1, (dx, dz) => add(x + dx, y, z + dz, y % 3 === 1 ? color : STEEL));
    for (let k = -1; k <= 1; k++) {
      const b = add(x, 6, z + k, STEEL, 3);
      if (!k) b.parts.push(["ball", STEEL, 0, 0.5, 0, 1.5, 0.9, 1.5]);
    }
  }

  // ---- The scanner tunnel at the bottom of the hill.
  for (let z = 10; z <= 20; z += 2) {
    const glow = [SKY, VIOLET, TEAL][(z >> 1) % 3];
    for (const side of [-3, 3])
      for (let y = 0; y < 5; y++) add(-24 + side, y, z, y % 2 ? glow : NAVY);
    add(-24, 5, z, glow, 7);
    add(-24, 6, z, NAVY, 3).parts.push([
      "ball",
      glow,
      0,
      0.65,
      0,
      0.42,
      0.42,
      0.42,
    ]);
  }

  // ---- Stacks of supply crates.
  for (const [x, z] of [
    [-16, 23],
    [-8, 23],
    [0, 23],
    [-28, -14],
    [-28, 2],
    [15, -14],
    [5, 33],
    [-10, 34],
  ])
    for (const [half, y] of [
      [2, 0],
      [1, 1],
      [0, 2],
    ])
      for (let dx = -half; dx <= half; dx++)
        for (let dz = -half; dz <= half; dz++)
          add(x + dx, y, z + dz, [AMBER, TEAL, VIOLET][(dx + dz + y + 6) % 3]);

  // ---- Runway lights on the way in.
  for (const x of [10, 18])
    for (const z of [32, 37, 42])
      for (let y = 0; y < 3; y++) {
        const b = add(x, y, z, y % 2 ? AMBER : NAVY);
        if (y === 2) b.parts.push(["ball", SKY, 0, 0.8, 0, 0.5, 0.5, 0.5]);
      }
  return out;
}

const trackPoints = () => [
  [14, 2, 43],
  [14, 2, 36],
  [14, 2, 27],
  [14, 2, 17],
  [14, 2, 7],
  [14, 2, -1],
  [12.6, 2, -8],
  [8, 2, -13.6],
  [1.5, 2, -15.9],
  // Once around the giant rocket, climbing.
  ...climb(ROCKET.x, ROCKET.z, 10, -Math.PI / 2, -1, 2.3, 12),
  [-14, 11, -14.8],
  [-20, 9, -10.4],
  [-23.3, 6.4, -3.4],
  [-24.2, 3.4, 4],
  [-24, 2, 11],
  [-24, 2, 20],
  [-24, 2, 30],
  [-22.4, 2.6, 37],
  [-16.5, 3.8, 43.4],
  [-7, 5, 47],
  [3, 4.4, 49.4],
  [10.6, 2.8, 48.4],
];

const outside = (along) => stretch(along, 0.78, 0.9, 0.05);

// The helicopter: in high from the front, down among the roofs, round the
// tower and out high again.
const flightPoints = () => [
  [7.4, 20.6, 47],
  [6, 16, 33],
  [6, 14, 20],
  [7.4, 11.6, 6],
  // Once around the giant rocket, climbing.
  ...climb(ROCKET.x, ROCKET.z, 14, 0, -1, 10, 20),
  [12, 21, -18],
  [22, 23, -29],
  [35, 24, -28],
  [44, 24, -11],
  [46, 24.5, 12],
  [41, 25, 34],
  [32, 25.5, 50],
  [21, 25.5, 59],
  [11.6, 24, 57],
];

export const spacePort = {
  name: "Space port",
  blocks,
  track: () => loopTrack(trackPoints()),
  start: 0.99,
  gaze: (eye, along) => [
    [
      ROCKET.x,
      eye.y + 1.5,
      ROCKET.z,
      0.42 *
        smoothstep(eye.y, 2.4, 4) *
        (1 -
          smoothstep(Math.hypot(eye.x - ROCKET.x, eye.z - ROCKET.z), 10.5, 15)),
    ],
    [-4, 7, 14, 0.62 * outside(along)],
  ],
  pace: (along) => 1 + 0.5 * outside(along),
  flight: flight(flightPoints(), ROCKET, { x: 0, z: 0 }),
  look: {
    // Sunlight, sky light and the light bouncing off the ground.
    light: [0xffffff, 0xf4f6ff, 0xd5def2],
    // A ringed planet and two moons.
    sky: [
      ["ball", 0xffb98a, -40, 44, -70, 9, 9, 9],
      ["ring", 0xffe3b8, -40, 44, -70, 15, 1.4, 15],
      ["ball", 0xd7bcff, 58, 40, -40, 4.5, 4.5, 4.5],
      ["ball", 0xe9eef6, 30, 46, 92, 6, 6, 6],
    ],
    ground: 0x96b4d2,
    hills: [0xa9bfdc, 0x8aa5cb],
    rails: 0xff9728,
    // A dome on a stalk.
    tree: (i) => [
      ["block", STEEL, 1.4, 0.35, 3],
      ["ball", [SKY, VIOLET, TEAL][i % 3], 3.2, 1.3, 1.1],
    ],
  },
};
