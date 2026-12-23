// Shared by Tumble Town's three places (src/iceCastle.js, src/candyVillage.js,
// src/spacePort.js): the coaster track and the toy blocks beside it. Plain
// data, so tests/tumblePlaces.test.js can check every ride stays clear.
import { CatmullRomCurve3, Vector3 } from "three";

// The rails sit this far below the rider's eyes.
export const RAIL_DROP = 1.6;

// A closed loop through these eye positions.
export function loopTrack(points) {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(...p)),
    true,
    "centripetal",
  );
  curve.arcLengthDivisions = 1200;
  return curve;
}

// Once around (cx, cz), climbing from y0 to y1. Starts at `from` radians;
// `way` is 1 for clockwise seen from above, -1 for the other way.
export function climb(cx, cz, radius, from, way, y0, y1, steps = 9) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (way * i * Math.PI * 2) / steps;
    return [
      cx + Math.cos(a) * radius,
      y0 + ((y1 - y0) * i) / steps,
      cz + Math.sin(a) * radius,
    ];
  });
}

export function smoothstep(x, lo, hi) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// 1 between `lo` and `hi` along the track, easing to 0 over `ease` each side.
export const stretch = (along, lo, hi, ease = 0.05) =>
  smoothstep(along, lo - ease, lo) * (1 - smoothstep(along, hi, hi + ease));

// Helicopter mode: a loop flown by the same rules as the track. `points` are
// eye positions; the pilot faces the tower while circling it, and the town
// while out over the countryside.
export const flight = (points, tower, town) => ({
  track: () => loopTrack(points),
  start: 0,
  gaze: (eye) => [
    [
      tower.x,
      eye.y - 3,
      tower.z,
      0.5 *
        (1 - smoothstep(Math.hypot(eye.x - tower.x, eye.z - tower.z), 15, 22)),
    ],
    [
      town.x,
      4,
      town.z,
      0.94 * smoothstep(Math.hypot(eye.x - town.x, eye.z - town.z), 23, 36),
    ],
  ],
  // Quicker on the way round outside.
  pace: (along) => 1 + 0.6 * stretch(along, 0.68, 0.92, 0.06),
});

// Collects blocks. Each is one high and one deep and `width` long; x, z are
// its middle and y its base. `turn` lays the long side along z. `parts` are
// ornaments fixed to it: [shape, color, x, y, z, w, h, d, tip], measured from
// the block's middle.
export function blockSet() {
  const blocks = [];
  const add = (x, y, z, color, width = 1, turn = false) => {
    const block = { x, y, z, color, width, turn, parts: [] };
    blocks.push(block);
    return block;
  };
  return { blocks, add };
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
