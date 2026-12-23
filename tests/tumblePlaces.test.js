import assert from "node:assert/strict";
import test from "node:test";
import { candyVillage } from "../src/candyVillage.js";
import { iceCastle } from "../src/iceCastle.js";
import { RAIL_DROP, blockDistance } from "../src/rideTrack.js";
import { spacePort } from "../src/spacePort.js";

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
const spot = (p) => [p.x, p.y, p.z].map((v) => +v.toFixed(1)).join(",");

for (const place of [iceCastle, candyVillage, spacePort]) {
  const blocks = place.blocks();
  const track = place.track();

  test(`${place.name}: 3,300 to 4,200 blocks`, () => {
    assert.ok(blocks.length >= 3300 && blocks.length <= 4200, blocks.length);
  });

  test(`${place.name}: every block rests on something and none overlap`, () => {
    const layers = new Map();
    for (const b of blocks) {
      if (!layers.has(b.y)) layers.set(b.y, []);
      layers.get(b.y).push(b);
    }
    const bad = [];
    for (const b of blocks) {
      if (b.y > 0 && !(layers.get(b.y - 1) || []).some((o) => overlap(o, b)))
        bad.push(`floating ${spot(b)}`);
      if (layers.get(b.y).some((o) => o !== b && overlap(o, b)))
        bad.push(`overlapping ${spot(b)}`);
    }
    assert.deepEqual(bad.slice(0, 12), []);
  });

  test(`${place.name}: the ride never touches a block or its own track`, () => {
    const steps = 900;
    const points = Array.from({ length: steps }, (_, i) =>
      track.getPointAt(i / steps),
    );
    const bad = new Set();
    points.forEach((p, i) => {
      if (p.y - RAIL_DROP < 0.1) bad.add(`rails underground at ${spot(p)}`);
      const rail = { x: p.x, y: p.y - RAIL_DROP, z: p.z };
      for (const b of blocks) {
        // Too far off to matter (the longest block reaches 6.5).
        if (Math.abs(b.x - p.x) > 9 || Math.abs(b.z - p.z) > 9) continue;
        if (blockDistance(b, p) < 1.4) bad.add(`head hits ${spot(b)}`);
        if (blockDistance(b, rail) < 0.95) bad.add(`rails hit ${spot(b)}`);
      }
      for (let j = i + 40; j < Math.min(steps, i + steps - 40); j++) {
        const q = points[j];
        if (
          Math.hypot(p.x - q.x, p.z - q.z) < 2 &&
          Math.abs(p.y - q.y) < RAIL_DROP + 1
        )
          bad.add(`track meets itself at ${spot(p)}`);
      }
    });
    assert.deepEqual([...bad].slice(0, 12), []);
  });

  test(`${place.name}: hills and bends stay gentle`, () => {
    const steps = 600;
    const length = track.getLength();
    const bad = [];
    let last = track.getTangentAt(0);
    for (let i = 1; i <= steps; i++) {
      const t = track.getTangentAt(i / steps);
      const at = spot(track.getPointAt(i / steps));
      if (Math.abs(t.y) > 0.6) bad.push(`steep at ${at}`);
      const radius = length / steps / Math.max(1e-6, last.angleTo(t));
      if (radius < 2.6) bad.push(`bend of ${radius.toFixed(1)} m at ${at}`);
      last = t;
    }
    assert.deepEqual(bad.slice(0, 12), []);
  });

  test(`${place.name}: the helicopter keeps clear of everything`, () => {
    const path = place.flight.track();
    const length = path.getLength();
    const steps = 700;
    const rails = Array.from({ length: steps }, (_, i) =>
      track.getPointAt(i / steps),
    );
    const bad = new Set();
    let last = path.getTangentAt(0);
    let [low, high] = [Infinity, 0];
    for (let i = 1; i <= steps; i++) {
      const p = path.getPointAt(i / steps);
      const t = path.getTangentAt(i / steps);
      low = Math.min(low, p.y);
      high = Math.max(high, p.y);
      for (const b of blocks) {
        if (Math.abs(b.x - p.x) > 10 || Math.abs(b.z - p.z) > 10) continue;
        const gap = blockDistance(b, p);
        if (gap < 2.4)
          bad.add(`${gap.toFixed(1)} m from ${spot(b)} at ${spot(p)}`);
      }
      for (const q of rails)
        if (p.distanceTo(q) < 2.5) bad.add(`near the track at ${spot(p)}`);
      if (Math.abs(t.y) > 0.5) bad.add(`steep at ${spot(p)}`);
      const radius = length / steps / Math.max(1e-6, last.angleTo(t));
      if (radius < 5) bad.add(`bend of ${radius.toFixed(1)} m at ${spot(p)}`);
      last = t;
    }
    assert.deepEqual([...bad].slice(0, 14), []);
    assert.ok(low < 14 && high > 22, `flies between ${low} and ${high} m`);
    assert.ok(length > 230 && length < 380, `${length} m`);
  });
}
