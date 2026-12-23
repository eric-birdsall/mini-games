import assert from "node:assert/strict";
import test from "node:test";
import {
  RAIL_DROP,
  blockDistance,
  iceCastleBlocks,
  iceCastleTrack,
} from "../src/iceCastle.js";

const blocks = iceCastleBlocks();
const track = iceCastleTrack();
const box = (b) => {
  const hx = b.turn ? 0.5 : b.width / 2;
  const hz = b.turn ? b.width / 2 : 0.5;
  return [b.x - hx, b.x + hx, b.z - hz, b.z + hz];
};
const overlap = (a, b) => {
  const [p, q] = [box(a), box(b)];
  const e = 1e-6;
  return (
    p[0] < q[1] - e && q[0] < p[1] - e && p[2] < q[3] - e && q[2] < p[3] - e
  );
};

test("the ice castle has about five times the 789 blocks it used to", () => {
  assert.ok(blocks.length > 789 * 4.8, `${blocks.length}`);
  assert.ok(blocks.length < 789 * 5.3, `${blocks.length}`);
});

test("every block rests on something and none overlap", () => {
  const layers = new Map();
  for (const b of blocks) layers.set(b.y, [...(layers.get(b.y) || []), b]);
  for (const b of blocks) {
    const at = `${b.x},${b.y},${b.z}`;
    if (b.y > 0)
      assert.ok(
        (layers.get(b.y - 1) || []).some((o) => overlap(o, b)),
        `floating block at ${at}`,
      );
    assert.ok(
      !layers.get(b.y).some((o) => o !== b && overlap(o, b)),
      `overlapping block at ${at}`,
    );
  }
});

test("the ride never touches the castle or its own track", () => {
  const steps = 900;
  const points = Array.from({ length: steps }, (_, i) =>
    track.getPointAt(i / steps),
  );
  points.forEach((p, i) => {
    assert.ok(p.y - RAIL_DROP > 0.1, `rails underground at ${i}`);
    const rail = { x: p.x, y: p.y - RAIL_DROP, z: p.z };
    for (const b of blocks) {
      // Too far off to matter (the longest block reaches 4.5 from its middle).
      if (Math.abs(b.x - p.x) > 7 || Math.abs(b.z - p.z) > 7) continue;
      assert.ok(
        blockDistance(b, p) > 1.4,
        `head hits ${b.x},${b.y},${b.z} at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`,
      );
      assert.ok(
        blockDistance(b, rail) > 0.95,
        `rails hit ${b.x},${b.y},${b.z} at ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}`,
      );
    }
    for (let j = i + 40; j < Math.min(steps, i + steps - 40); j++) {
      const q = points[j];
      if (Math.hypot(p.x - q.x, p.z - q.z) < 2)
        assert.ok(Math.abs(p.y - q.y) > RAIL_DROP + 1, `track crosses at ${i}`);
    }
  });
});

test("hills and bends stay gentle", () => {
  const steps = 600;
  const length = track.getLength();
  let last = track.getTangentAt(0);
  for (let i = 1; i <= steps; i++) {
    const t = track.getTangentAt(i / steps);
    assert.ok(Math.abs(t.y) < 0.6, `too steep at ${i}`);
    const radius = length / steps / Math.max(1e-6, last.angleTo(t));
    assert.ok(radius > 2.6, `bend of ${radius.toFixed(1)} m at ${i}`);
    last = t;
  }
});
