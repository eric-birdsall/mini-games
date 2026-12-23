// The candy village in Tumble Town: gingerbread houses, a striped candy
// tower, a birthday cake and a candy-cane tunnel, with the ride through them.
import {
  blockSet,
  climb,
  flight,
  loopTrack,
  smoothstep,
  stretch,
} from "./rideTrack.js";

const PINK = 0xff507f;
const VANILLA = 0xffefcb;
const CREAM = 0xfff8e8;
const GINGER = 0xd98b49;
const RED = 0xf4484a;
const CHOCOLATE = 0x8a5230;
const SWEETS = [
  0xff5357, 0xffb927, 0x26bda1, 0x498df4, 0xa473ed, 0xff8550, 0xffde62,
];
const sweet = (n) => SWEETS[((n % 7) + 7) % 7];
const TOWER = { x: 6, z: -8 };

const PALETTES = [
  { wall: 0x9be27a, trim: 0xfff6e0, roof: 0x6fc4ff, door: 0x7a4a2c },
  { wall: 0xc9a0ff, trim: 0xfff6e0, roof: 0xffb32f, door: 0x7a4a2c },
  { wall: 0xffb3cf, trim: 0xfff6e0, roof: 0xff6fae, door: 0x7a4a2c },
  { wall: 0xffe08a, trim: 0xfff6e0, roof: 0x26bda1, door: 0xa35139 },
  { wall: GINGER, trim: VANILLA, roof: PINK, door: 0xa35139 },
];

function blocks() {
  const { blocks: out, add } = blockSet();

  // A gingerbread house facing +z. `open` leaves a way through the middle
  // for the track.
  function house(ox, oz, hw, hd, h, { wall, trim, roof, door }, open = false) {
    for (let x = -hw; x <= hw; x++)
      for (let z = -hd; z <= hd; z++) {
        const end = Math.abs(z) === hd;
        if (!end && Math.abs(x) !== hw) continue;
        const front = z === hd;
        for (let y = 0; y < h; y++) {
          if (open && end && Math.abs(x) <= 2 && y < 5) continue;
          if (open && end && Math.abs(x) <= 3 && y === 5) continue;
          let c = Math.abs(x) === hw ? (y % 2 ? roof : trim) : wall;
          const pane =
            hw >= 4 &&
            end &&
            Math.abs(x) === (open ? hw - 3 : hw - 2) &&
            (y === 1 || y === 2);
          if (pane) c = 0x63ddf9;
          if (!open && front) {
            if ((Math.abs(x) === 1 && y < 3) || (!x && y === 3)) c = trim;
            if (!x && y < 3) c = door;
          }
          if (open && end && Math.abs(x) === 3) c = y % 2 ? RED : CREAM;
          const b = add(ox + x, y, oz + z, c);
          if (!open && front && !x && y === 1)
            b.parts.push(["ball", 0xffcc28, 0.27, 0, 0.54, 0.12, 0.12, 0.12]);
          if (pane && front && y === 1)
            b.parts.push(
              ["block", trim, 0, 0.5, 0.52, 0.09, 2, 0.08],
              ["block", trim, 0, 0.5, 0.52, 1, 0.1, 0.08],
            );
        }
        // The pointed ends.
        const top = h + hw - 1 - Math.abs(x);
        for (let y = h; y < top; y++) {
          const b = add(ox + x, y, oz + z, y === top - 1 ? roof : wall);
          if (y === top - 1 && front)
            b.parts.push(["ball", sweet(x + hw), 0, 0, 0.49, 0.3, 0.3, 0.16]);
        }
      }
    if (open)
      for (const z of [-hd, hd]) {
        const b = add(ox, 5, oz + z, PINK, 7);
        for (let k = -3; k <= 3; k++)
          b.parts.push([
            "ball",
            sweet(k + 3),
            k,
            0,
            z > 0 ? 0.5 : -0.5,
            0.3,
            0.3,
            0.2,
          ]);
      }
    // The roof: long sweets-studded planks, stepped like stairs.
    for (let x = -(hw - 1); x <= hw - 1; x++) {
      const b = add(
        ox + x,
        h + hw - 1 - Math.abs(x),
        oz,
        x % 2 ? trim : roof,
        2 * hd + 1,
        true,
      );
      for (let k = -hd + 1; k <= hd - 1; k += 2)
        b.parts.push(["ball", sweet(x + k), k, 0.51, 0, 0.38, 0.44, 0.38]);
    }
    for (let z = -hd; z <= hd; z++)
      for (const side of [-hw, hw]) add(ox + side, h, oz + z, roof);
  }

  // ---- The chocolate wall, with a gate at each end of the ride's street.
  const W = 32;
  const BACK = -29;
  const FRONT = 28;
  for (let x = -W; x <= W; x++)
    for (let z = BACK; z <= FRONT; z++) {
      if (Math.abs(x) !== W && z !== BACK && z !== FRONT) continue;
      const gate =
        z === FRONT ? Math.min(Math.abs(x + 12), Math.abs(x - 22)) : 99;
      if (gate <= 2) continue;
      // Candy-cane posts every four blocks, and tall ones at the gates.
      const post = gate === 3 || (gate > 4 && (x + z) % 4 === 0);
      const tall = gate === 3 ? 5 : post ? 4 : 3;
      for (let y = 0; y < tall; y++) {
        const b = add(
          x,
          y,
          z,
          post ? (y % 2 ? CREAM : RED) : y === 2 ? 0xa8683f : CHOCOLATE,
        );
        if (post && gate > 4 && y === tall - 1)
          b.parts.push(["ball", sweet(x + z), 0, 0.75, 0, 0.42, 0.42, 0.42]);
      }
    }
  for (const x of [-12, 22]) {
    add(x, 5, FRONT, PINK, 7);
    add(x, 6, FRONT, VANILLA, 5);
    const b = add(x, 7, FRONT, PINK, 3);
    for (const k of [-1, 0, 1])
      b.parts.push(["ball", sweet(k + 3), k, 0.7, 0, 0.42, 0.42, 0.42]);
  }

  // ---- The big gingerbread house: the track goes straight through.
  house(-12, 8, 8, 6, 8, PALETTES[4], true);

  // ---- The striped tower the ride climbs around, with a giant lollipop.
  const { x: tx, z: tz } = TOWER;
  for (let y = 0; y < 14; y++)
    for (let dx = -3; dx <= 3; dx++)
      for (let dz = -3; dz <= 3; dz++)
        if (Math.abs(dx) === 3 || Math.abs(dz) === 3)
          add(
            tx + dx,
            y,
            tz + dz,
            // Stripes winding up the outside.
            ((dx + dz + y * 2 + 60) >> 1) % 3 ? CREAM : RED,
          );
  for (let k = -3; k <= 3; k++) add(tx, 14, tz + k, PINK, 7);
  for (let dx = -3; dx <= 3; dx += 2)
    for (let dz = -3; dz <= 3; dz += 2)
      if (Math.abs(dx) === 3 || Math.abs(dz) === 3)
        add(tx + dx, 15, tz + dz, VANILLA).parts.push([
          "ball",
          sweet(dx + dz + 7),
          0,
          0.75,
          0,
          0.45,
          0.45,
          0.45,
        ]);
  for (let y = 15; y < 19; y++) {
    const b = add(tx, y, tz, y % 2 ? CREAM : RED);
    if (y === 18)
      b.parts.push(
        ["ball", PINK, 0, 2.6, 0, 2.3, 2.3, 0.8],
        ["ring", 0xffffff, 0, 2.6, 0, 1.4, 5.2, 1.4, true],
        ["ring", PINK, 0, 2.6, 0, 0.8, 5.5, 0.8, true],
      );
  }

  // ---- The birthday cake.
  const cake = { x: 8, z: 13 };
  let base = 0;
  for (const [half, high, side, icing] of [
    [5, 4, 0xffb3cf, CREAM],
    [3, 3, 0xffe08a, PINK],
    [1, 2, 0xc9a0ff, CREAM],
  ]) {
    for (let y = 0; y < high; y++)
      for (let dx = -half; dx <= half; dx++)
        for (let dz = -half; dz <= half; dz++)
          if (Math.abs(dx) === half || Math.abs(dz) === half) {
            const drip = y === high - 1 || (y === high - 2 && (dx + dz) % 2);
            add(cake.x + dx, base + y, cake.z + dz, drip ? icing : side);
          }
    for (let k = -half; k <= half; k++) {
      const b = add(cake.x, base + high, cake.z + k, icing, half * 2 + 1);
      if (Math.abs(k) === half)
        for (let j = -half; j <= half; j += 2)
          b.parts.push(["ball", RED, j, 0.65, 0, 0.32, 0.32, 0.32]);
    }
    base += high + 1;
  }
  for (const [dx, dz] of [
    [-1, 0],
    [0, 0],
    [1, 0],
  ])
    for (let y = 0; y < (dx ? 1 : 2); y++) {
      const b = add(cake.x + dx, base + y, cake.z + dz, dx ? 0x6fc4ff : PINK);
      if (y === (dx ? 0 : 1))
        b.parts.push(["ball", 0xffcc28, 0, 0.85, 0, 0.22, 0.42, 0.22]);
    }

  // ---- The candy-cane tunnel at the bottom of the hill.
  for (let z = 11; z <= 21; z += 2) {
    for (const side of [-3, 3])
      for (let y = 0; y < 5; y++)
        add(22 + side, y, z, (y + (z >> 1)) % 2 ? CREAM : RED);
    add(22, 5, z, (z >> 1) % 2 ? CREAM : RED, 7);
    add(22, 6, z, sweet(z), 3).parts.push([
      "ball",
      sweet(z + 3),
      0,
      0.7,
      0,
      0.5,
      0.5,
      0.5,
    ]);
  }

  // ---- The rest of the village.
  for (const [x, z, hw, hd, h, k] of [
    [-19, 22, 3, 2, 4, 0],
    [-4, 22, 3, 2, 4, 1],
    [5, 24, 3, 2, 4, 2],
    [14, 24, 3, 2, 4, 3],
    [-26, 21, 3, 2, 4, 3],
    [-26, 11, 3, 2, 4, 2],
    [-24, -4, 4, 3, 5, 1],
    [-24, -14, 4, 3, 5, 3],
    [-23, -23, 4, 3, 5, 0],
    [-11, -24, 4, 2, 5, 2],
    [0, -24, 4, 2, 5, 1],
    [11, -24, 4, 2, 5, 3],
    [22, -24, 4, 2, 5, 0],
    [28, -15, 3, 2, 4, 2],
    [28, 3, 3, 2, 4, 1],
  ])
    house(x, z, hw, hd, h, PALETTES[k]);

  // ---- Lollipop trees, also lining the way in.
  for (const [x, z, k] of [
    [-16, 32, 0],
    [-8, 32, 1],
    [-16, 37, 3],
    [-8, 37, 5],
    [-16, 42, 4],
    [-8, 42, 2],
    [-17, -6, 5],
    [-17, -13, 0],
    [-7, -5, 3],
    [15, 4, 4],
    [28, 10, 5],
    [28, 16, 0],
    [28, 22, 3],
    [28, -6, 6],
    [2, 34, 6],
    [10, 35, 3],
    [-1, 5, 2],
    [17, 7, 1],
  ])
    for (let y = 0; y < 3; y++) {
      const b = add(x, y, z, CREAM);
      if (y === 2)
        b.parts.push(
          ["ball", sweet(k), 0, 1.35, 0, 1.05, 1.05, 0.45],
          ["ring", 0xffffff, 0, 1.35, 0, 0.55, 3.1, 0.55, true],
        );
    }
  return out;
}

const trackPoints = () => [
  [-12, 2, 43],
  [-12, 2, 36],
  [-12, 2, 26],
  [-12, 2, 16],
  [-12, 2, 6],
  [-12, 2, -3],
  [-11, 2, -9.5],
  [-6.5, 2, -15],
  [-0.5, 2, -17],
  // Once around the striped tower, climbing.
  ...climb(TOWER.x, TOWER.z, 9, -Math.PI / 2, 1, 2.2, 10.4),
  [13.5, 9.6, -16],
  [19.4, 7.9, -11.5],
  [22, 5.4, -4],
  [22.2, 3, 3.5],
  [22, 2, 11],
  [22, 2, 20],
  [22, 2, 30],
  [20.4, 2.6, 37],
  [14.5, 3.8, 43.4],
  [5, 4.8, 47],
  [-4, 3.8, 49.2],
  [-10, 2.4, 47.6],
];

const outside = (along) => stretch(along, 0.77, 0.9, 0.05);

// The helicopter: in high from the front, down among the roofs, round the
// tower and out high again.
const flightPoints = () => [
  [-1, 21.5, 47],
  [-0.5, 16, 36],
  [-0.5, 11.5, 25],
  // Down between the gingerbread house and the birthday cake.
  [-0.5, 9, 15],
  [-0.4, 9.8, 6],
  [-3, 12, -1.4],
  // Once around the striped tower, climbing.
  ...climb(TOWER.x, TOWER.z, 11, Math.PI, 1, 12.4, 20),
  [-8, 21, -19],
  [-17, 22.5, -29],
  [-30, 23.5, -29],
  [-40, 24, -17],
  [-44, 24, 2],
  [-42, 24.5, 24],
  [-32, 25, 42],
  [-19, 25.5, 54],
  [-7, 24.5, 55],
];

export const candyVillage = {
  name: "Candy village",
  blocks,
  track: () => loopTrack(trackPoints()),
  start: 0.99,
  gaze: (eye, along) => [
    [
      TOWER.x,
      eye.y + 0.5,
      TOWER.z,
      0.42 *
        smoothstep(eye.y, 2.3, 4) *
        (1 - smoothstep(Math.hypot(eye.x - TOWER.x, eye.z - TOWER.z), 9.5, 14)),
    ],
    [2, 5, 18, 0.62 * outside(along)],
  ],
  pace: (along) => 1 + 0.5 * outside(along),
  flight: flight(flightPoints(), TOWER, { x: 0, z: 0 }),
  look: {
    // Sunlight, sky light and the light bouncing off the ground.
    light: [0xffeed2, 0xfffaff, 0xffecd1],
    // Sun and clouds.
    sky: [
      ["ball", 0xffda4f, -34, 40, -72, 6, 6, 6],
      ...[
        [-58, 30, -48],
        [16, 38, -78],
        [62, 32, -34],
        [68, 36, 34],
        [-66, 34, 22],
        [20, 34, 96],
        [-34, 38, 88],
      ].flatMap(([x, y, z]) => [
        ["ball", 0xfffcf4, x, y, z, 6, 3.6, 5],
        ["ball", 0xfffcf4, x - 5, y - 0.8, z + 2, 5, 2.4, 4],
        ["ball", 0xfffcf4, x + 5, y - 0.8, z - 2, 5, 2.4, 4],
      ]),
    ],
    ground: 0x8ccc57,
    hills: [0x7acc81, 0x63b97a],
    rails: 0x498df4,
    // A round tree of candy floss.
    tree: (i) => [
      ["block", CREAM, 1, 0.5, 2.4],
      ["ball", [0xffa3cd, 0xa5dcff, 0xd7bcff][i % 3], 3.2, 1.9, 1.8],
    ],
  },
};
