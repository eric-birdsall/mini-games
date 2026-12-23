import test from "node:test";
import assert from "node:assert/strict";
import * as C from "cannon-es";
import { quickBox } from "../src/tumbleTownScene.js";

test("the quick box check agrees with cannon-es's own", () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spin = () => {
    const q = new C.Quaternion(
      random() - 0.5,
      random() - 0.5,
      random() - 0.5,
      random() - 0.5,
    );
    q.normalize();
    return q;
  };
  let touching = 0;
  for (let i = 0; i < 4000; i++) {
    const sizes = [0, 1].map(() => [0.5 + (i % 3), 0.5, 0.5]);
    const places = [
      new C.Vec3(),
      spin(),
      new C.Vec3(random() * 3 - 1.5, random() * 3 - 1.5, random() * 3 - 1.5),
      spin(),
    ];
    const [found, depth] = [
      sizes.map((s) => new C.Box(new C.Vec3(...s))),
      sizes.map((s) => quickBox(...s)),
    ].map(([a, b]) => {
      const axis = new C.Vec3();
      const hull = a.convexPolyhedronRepresentation;
      const other = b.convexPolyhedronRepresentation;
      const hit = hull.findSeparatingAxis(other, ...places, axis);
      return { hit, axis };
    });
    assert.equal(found.hit, depth.hit, `pair ${i}`);
    if (!found.hit) continue;
    touching++;
    assert.ok(found.axis.almostEquals(depth.axis, 1e-5), `direction ${i}`);
  }
  assert.ok(touching > 500 && touching < 3800, `${touching} touching`);
});
