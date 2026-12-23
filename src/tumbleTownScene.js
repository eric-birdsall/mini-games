// Tumble Town: knock down toy-block buildings with a baseball, a squeaky
// hammer or a mini tornado. Three places: an ice kingdom, a candy village and
// a space port. Moved here from Wreck and Relax's Kids Mode.
// Each place is a slow roller-coaster ride through a world of about 4,000 toy
// blocks. The blocks and tracks are in src/iceCastle.js, src/candyVillage.js
// and src/spacePort.js; this file draws them, runs the ride and the physics.
// The player can also swap the coaster for a helicopter, which flies itself
// around the same place on a loop of its own (`flight` in those files).
import * as T from "three";
import * as C from "cannon-es";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { candyVillage } from "./candyVillage.js";
import { iceCastle } from "./iceCastle.js";
import { RAIL_DROP } from "./rideTrack.js";
import { spacePort } from "./spacePort.js";

const WORLDS = [iceCastle, candyVillage, spacePort];
export const PLACES = WORLDS.map((w) => w.name);
export const TOOLS = ["Baseball", "Squeaky hammer", "Mini tornado"];

// The two ways round. `speed`: metres per second on the flat. `reach`: how far
// off the player can knock things down. `throwing`: the ball's speed. `ahead`:
// how many metres down the path to look. `lean`: how much to tip into bends.
// `haze`: where the fog starts and ends.
const RIDES = [
  {
    speed: 1.5,
    reach: 38,
    throwing: 36,
    ahead: [4, 7, 10],
    lean: 0.3,
    haze: [45, 135],
  },
  {
    speed: 2.4,
    reach: 75,
    throwing: 46,
    ahead: [6, 11, 16],
    lean: 0.45,
    haze: [80, 230],
  },
];
const COASTER = 0;
const HELICOPTER = 1;
// Past this many moving blocks, knock-on bumps stop waking more of them (the
// tools always do), so a big crash can't slow the ride down.
const BUSY = 260;
const GRAVITY = 18;
// Phones and tablets get the same towns with less to work out: fewer blocks
// falling at once, one physics step a frame, simpler light and fewer shadow
// redraws. (iPads call themselves Macs, but Macs have no touchscreen.)
const isTouchDevice = () =>
  matchMedia("(pointer: coarse)").matches ||
  (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
// How sharp to draw, from best to fastest. It drops a step whenever frames
// keep taking longer than SLOW_FRAME seconds.
const SHARPNESS = [1.6, 1.25, 1, 0.8];
const SLOW_FRAME = 0.024;

// A toy block, 1 m each way, with its edges and corners cut off flat: about
// 40 triangles, where a rounded box takes over 100.
function bevelledBlock(cut = 0.07) {
  const inner = 0.5 - cut,
    spots = [],
    at = (axis, side, a, b) => {
      const p = [0, 0, 0];
      p[axis] = side * 0.5;
      p[(axis + 1) % 3] = a * inner;
      p[(axis + 2) % 3] = b * inner;
      return p;
    },
    // Every piece faces away from the middle, so put its corners in that order.
    face = (...points) => {
      const [a, b, c] = points.map((p) => new T.Vector3(...p)),
        out = b.clone().sub(a).cross(c.clone().sub(a));
      if (out.dot(a) < 0) points.reverse();
      for (let i = 2; i < points.length; i++)
        spots.push(...points[0], ...points[i - 1], ...points[i]);
    };
  for (let axis = 0; axis < 3; axis++)
    for (const s of [-1, 1]) {
      face(
        at(axis, s, -1, -1),
        at(axis, s, 1, -1),
        at(axis, s, 1, 1),
        at(axis, s, -1, 1),
      );
      // The edge between this side and the next one round.
      for (const t of [-1, 1])
        face(
          at(axis, s, t, -1),
          at(axis, s, t, 1),
          at((axis + 1) % 3, t, 1, s),
          at((axis + 1) % 3, t, -1, s),
        );
    }
  for (const x of [-1, 1])
    for (const y of [-1, 1])
      for (const z of [-1, 1])
        face(at(0, x, y, z), at(1, y, z, x), at(2, z, x, y));
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(spots, 3));
  g.computeVertexNormals();
  return g;
}

// A physics box. cannon-es looks for a gap between two boxes the way it would
// for any two shapes, corner by corner; for boxes the same answer comes
// straight from their sizes, several times faster.
export function quickBox(x, y, z) {
  const box = new C.Box(new C.Vec3(x, y, z)),
    hull = box.convexPolyhedronRepresentation,
    general = hull.findSeparatingAxis;
  hull.half = [x, y, z];
  hull.findSeparatingAxis = function (other, posA, turnA, posB, turnB, out) {
    if (!other.half) return general.apply(this, arguments);
    const a = axesOf(turnA, axesA),
      b = axesOf(turnB, axesB),
      ha = this.half,
      hb = other.half,
      dx = posB.x - posA.x,
      dy = posB.y - posA.y,
      dz = posB.z - posA.z;
    let least = Infinity;
    // Is there a gap along this direction? If not, note the shallowest overlap.
    const apart = (x, y, z) => {
      let room = -Math.abs(dx * x + dy * y + dz * z);
      for (let i = 0; i < 3; i++) {
        const j = i * 3;
        room +=
          ha[i] * Math.abs(a[j] * x + a[j + 1] * y + a[j + 2] * z) +
          hb[i] * Math.abs(b[j] * x + b[j + 1] * y + b[j + 2] * z);
      }
      if (room < 0) return true;
      if (room < least) {
        least = room;
        out.set(x, y, z);
      }
      return false;
    };
    for (let j = 0; j < 9; j += 3)
      if (apart(a[j], a[j + 1], a[j + 2])) return false;
    for (let j = 0; j < 9; j += 3)
      if (apart(b[j], b[j + 1], b[j + 2])) return false;
    for (let i = 0; i < 9; i += 3)
      for (let j = 0; j < 9; j += 3) {
        const x = a[i + 1] * b[j + 2] - a[i + 2] * b[j + 1],
          y = a[i + 2] * b[j] - a[i] * b[j + 2],
          z = a[i] * b[j + 1] - a[i + 1] * b[j],
          size = Math.hypot(x, y, z);
        if (size > 1e-6 && apart(x / size, y / size, z / size)) return false;
      }
    if (dx * out.x + dy * out.y + dz * out.z > 0) out.negate(out);
    return true;
  };
  return box;
}
const axesA = new Float64Array(9),
  axesB = new Float64Array(9);
// Which way a turned box's three sides face.
function axesOf({ x, y, z, w }, out) {
  out[0] = 1 - 2 * (y * y + z * z);
  out[1] = 2 * (x * y + w * z);
  out[2] = 2 * (x * z - w * y);
  out[3] = 2 * (x * y - w * z);
  out[4] = 1 - 2 * (x * x + z * z);
  out[5] = 2 * (y * z + w * x);
  out[6] = 2 * (x * z + w * y);
  out[7] = 2 * (y * z - w * x);
  out[8] = 1 - 2 * (x * x + y * y);
  return out;
}

export function createTumbleTownScene(canvas) {
  const light = isTouchDevice(),
    busy = light ? 110 : BUSY,
    Paint = light ? T.MeshLambertMaterial : T.MeshStandardMaterial,
    paint = ({ roughness, ...look }) =>
      new Paint(light ? look : { roughness, ...look });
  const V = T.Vector3,
    S = new T.Scene(),
    cam = new T.PerspectiveCamera(62, 1, 0.1, 260);
  let sceneId = 0,
    place = WORLDS[0],
    mode = COASTER;
  let world,
    blocks,
    balls,
    hammer,
    storm,
    tool = 0;
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.088),
    sphere = new T.SphereGeometry(1, 24, 16),
    mat = new Map();
  function toy(parent, g, color, x, y, z, w, h = w, d = w) {
    if (!mat.has(color)) mat.set(color, paint({ color, roughness: 0.65 }));
    let o = new T.Mesh(g, mat.get(color));
    parent.add(o);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  // With this many blocks, each gets a plain bevel.
  const brick = new T.InstancedMesh(
    bevelledBlock(),
    paint({ roughness: 1 }),
    4200,
  );
  brick.castShadow = brick.receiveShadow = true;
  brick.frustumCulled = false;
  S.add(brick);
  const transform = new T.Object3D(),
    unit = quickBox(0.5, 0.5, 0.5),
    rubber = new C.Material(),
    plastic = new C.Material();
  function add(x, y, z, c, width = 1) {
    let b = new C.Body({
      mass: width,
      shape: width === 1 ? unit : quickBox(width / 2, 0.5, 0.5),
      position: new C.Vec3(x, y + 0.5, z),
      material: plastic,
      sleepSpeedLimit: 0.38,
      sleepTimeLimit: 0.48,
      angularDamping: 0.19,
    });
    b.width = width;
    // Which drawn block this is. (Not `index`: cannon-es sets that itself.)
    b.slot = blocks.length;
    b.sleep();
    brick.setColorAt(blocks.length, new T.Color(c));
    blocks.push(b);
    return b;
  }
  // ---- Ornaments: gems, sweets, lamps and windows fixed to the blocks. Each
  // shape is drawn in one go, however many there are.
  const stripe = new T.CylinderGeometry(1.005, 1.005, 0.26, 32),
    cone = new T.ConeGeometry(1, 1, 12),
    shapes = {
      block: bevelledBlock(0.088),
      ball: new T.SphereGeometry(1, light ? 10 : 14, light ? 7 : 10),
      cone,
      ring: stripe,
      crystal: new T.ConeGeometry(0.6, 1.55, 5),
      gem: new T.OctahedronGeometry(0.4),
    },
    ornaments = {};
  for (const [name, geometry] of Object.entries(shapes)) {
    const mesh = new T.InstancedMesh(geometry, paint({ roughness: 0.65 }), 640);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    ornaments[name] = mesh;
    S.add(mesh);
  }
  const tint = new T.Color(),
    placed = new T.Matrix4();
  function build() {
    for (const mesh of Object.values(ornaments)) mesh.count = 0;
    for (const { x, y, z, color, width, turn, parts } of place.blocks()) {
      const b = add(x, y, z, color, width);
      if (turn) b.quaternion.setFromEuler(0, Math.PI / 2, 0);
      b.updateAABB();
      b.parts = parts.map(([shape, color, px, py, pz, w, h, d, tip]) => {
        const mesh = ornaments[shape],
          slot = mesh.count++;
        mesh.setColorAt(slot, tint.set(color));
        transform.position.set(px, py, pz);
        transform.rotation.set(tip ? Math.PI / 2 : 0, 0, 0);
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        return { mesh, slot, local: transform.matrix.clone() };
      });
    }
    for (const mesh of Object.values(ornaments))
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  // ---- Physics near the action only.
  // Blocks at rest live in a grid of 2 m cells, outside the physics world.
  // Each frame the ones beside anything that moves join the world, and leave
  // it again once everything around them is still.
  const CELL = 2;
  let grid = new Map(),
    moving = new Set(),
    joined = new Set(),
    pending = [],
    changed = new Set(),
    frameNo = 0,
    clock = 0; // seconds played
  const cellKey = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  function eachCell(lo, hi, pad, fn) {
    const f = (v) => Math.max(-500, Math.min(500, Math.floor(v / CELL)));
    for (let x = f(lo.x - pad); x <= f(hi.x + pad); x++)
      for (let y = f(lo.y - pad); y <= f(hi.y + pad); y++)
        for (let z = f(lo.z - pad); z <= f(hi.z + pad); z++)
          fn(cellKey(x, y, z));
  }
  function settle(b) {
    b.cells = [];
    b.updateAABB();
    eachCell(b.aabb.lowerBound, b.aabb.upperBound, 0, (k) => {
      let cell = grid.get(k);
      if (!cell) grid.set(k, (cell = new Set()));
      cell.add(b);
      b.cells.push(k);
    });
    b.home = b.position.clone();
    b.homeTurn = b.quaternion.clone();
    const { lowerBound: l, upperBound: h } = b.aabb;
    b.foot = [l.x, h.x, l.z, h.z];
    b.dropped = false;
    // A resting block only wakes for a proper bump, not a brush.
    b.sleepSpeedLimit = 2;
    moving.delete(b);
    changed.add(b);
  }
  function unsettle(b) {
    for (const k of b.cells) grid.get(k).delete(b);
    b.cells = [];
    b.sleepSpeedLimit = 0.7;
    b.since = clock;
    moving.add(b);
  }
  function join(b) {
    b.near = frameNo;
    if (joined.has(b)) return;
    joined.add(b);
    world.addBody(b);
  }
  // Wake a block, wherever it is.
  function rouse(b) {
    join(b);
    if (!moving.has(b)) unsettle(b);
    b.wakeUp();
  }
  function joinAround(lo, hi, pad) {
    eachCell(lo, hi, pad, (k) => {
      const cell = grid.get(k);
      if (cell) for (const b of cell) join(b);
    });
  }
  // A block has left its place: whatever was standing on it falls too.
  function dropAbove(b) {
    b.dropped = b.fallen = true;
    const { home } = b,
      reach = b.width / 2,
      lo = { x: home.x - reach, y: home.y + 1, z: home.z - reach },
      hi = { x: home.x + reach, y: home.y + 1, z: home.z + reach },
      above = new Set();
    eachCell(lo, hi, 0, (k) => {
      for (const q of grid.get(k) || []) above.add(q);
    });
    for (const q of above) {
      const { lowerBound: l, upperBound: h } = q.aabb;
      if (
        Math.abs(q.position.y - home.y - 1) < 0.35 &&
        l.x < b.foot[1] - 0.05 &&
        h.x > b.foot[0] + 0.05 &&
        l.z < b.foot[3] - 0.05 &&
        h.z > b.foot[2] + 0.05
      )
        rouse(q);
    }
  }
  function stepNearby(dt) {
    frameNo++;
    clock += dt;
    for (const run of pending.splice(0)) run();
    for (const b of moving) joinAround(b.aabb.lowerBound, b.aabb.upperBound, 1);
    for (const { body } of balls)
      if (body.sleepState !== C.Body.SLEEPING) {
        body.updateAABB();
        joinAround(body.aabb.lowerBound, body.aabb.upperBound, 2.5);
      }
    // One step a frame on a tablet: catching up on missed ones is what makes
    // a slow moment slower.
    if (light) world.step(Math.max(1 / 120, Math.min(1 / 30, dt)));
    else world.step(1 / 60, dt, 3);
    for (const b of joined) {
      const asleep = b.sleepState === C.Body.SLEEPING;
      if (moving.has(b)) {
        changed.add(b);
        // Squeezed through the floor: pop back up.
        if (b.position.y < 0) {
          b.position.y = 0.6;
          b.velocity.set(0, 0, 0);
        }
        // Blocks still jostling in a heap after a few seconds call it a day.
        const tired =
          clock - b.since > (light ? 2.5 : 4) &&
          b.velocity.lengthSquared() < 1.5 &&
          Math.abs(b.velocity.y) < 0.4;
        if (tired) b.sleep();
        if (asleep || tired) settle(b);
        else if (!b.dropped && b.position.distanceSquared(b.home) > 0.45 * 0.45)
          dropAbove(b);
      } else if (!asleep) {
        if (moving.size > busy) {
          b.sleep();
          b.position.copy(b.home);
          b.quaternion.copy(b.homeTurn);
          continue;
        }
        unsettle(b);
        changed.add(b);
      } else if (frameNo - b.near > 40) {
        joined.delete(b);
        world.removeBody(b);
      }
    }
  }
  function reset() {
    for (const o of balls || []) S.remove(o);
    mallet.visible = wind.visible = false;
    hammer = storm = null;
    world = new C.World({
      gravity: new C.Vec3(0, -GRAVITY, 0),
      allowSleep: true,
    });
    world.solver.iterations = light ? 5 : 7;
    world.addEventListener("preStep", () => {
      for (const { body } of balls)
        if (body.floating) {
          body.force.y += body.mass * GRAVITY;
          if (body.position.distanceTo(body.initPosition) > body.slipUntil)
            body.collisionFilterMask = -1;
        }
    });
    world.broadphase = new C.SAPBroadphase(world);
    world.broadphase.useBoundingBoxes = true;
    world.defaultContactMaterial.friction = 0.48;
    for (let m of [plastic, rubber])
      world.addContactMaterial(
        new C.ContactMaterial(rubber, m, { friction: 0.18, restitution: 0.76 }),
      );
    world.addBody(
      new C.Body({
        material: plastic,
        shape: quickBox(65, 0.25, 65),
        position: new C.Vec3(0, -0.25, 0),
      }),
    );
    blocks = [];
    balls = [];
    grid = new Map();
    moving = new Set();
    joined = new Set();
    pending = [];
    changed = new Set();
    build();
    brick.count = blocks.length;
    brick.instanceColor.needsUpdate = true;
    blocks.forEach(settle);
    sync();
  }
  let shadowsDue = false,
    sinceShadows = 0;
  function sync() {
    // Only redraw the shadows and re-send the blocks when something moved.
    const moved = changed.size > 0;
    if (
      moved ||
      hammer ||
      balls.some((o) => o.body.sleepState !== C.Body.SLEEPING)
    )
      shadowsDue = true;
    if (shadowsDue && ++sinceShadows >= (light ? 3 : 1)) {
      r.shadowMap.needsUpdate = true;
      shadowsDue = false;
      sinceShadows = 0;
    }
    for (const b of changed) {
      transform.position.copy(b.position);
      transform.quaternion.copy(b.quaternion);
      transform.scale.set(b.width, 0.999, 0.999);
      transform.updateMatrix();
      brick.setMatrixAt(b.slot, transform.matrix);
      if (!b.parts.length) continue;
      transform.scale.set(1, 1, 1);
      transform.updateMatrix();
      for (const { mesh, slot, local } of b.parts) {
        mesh.setMatrixAt(
          slot,
          placed.multiplyMatrices(transform.matrix, local),
        );
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
    if (moved) {
      brick.instanceMatrix.needsUpdate = true;
      brick.boundingSphere = null;
    }
    changed.clear();
    for (let o of balls) {
      o.position.copy(o.body.position);
      o.quaternion.copy(o.body.quaternion);
    }
  }
  // From p to the nearest point along the middle of a block (the long planks
  // reach well past their centres).
  const alongBlock = new C.Vec3();
  function offsetFrom(p, b) {
    const reach = (b.width - 1) / 2;
    if (reach > 0) {
      b.quaternion.vmult(new C.Vec3(1, 0, 0), alongBlock);
      const { x, y, z } = b.position,
        slide = Math.max(
          -reach,
          Math.min(
            reach,
            (p.x - x) * alongBlock.x +
              (p.y - y) * alongBlock.y +
              (p.z - z) * alongBlock.z,
          ),
        );
      return new V(
        x + alongBlock.x * slide - p.x,
        y + alongBlock.y * slide - p.y,
        z + alongBlock.z * slide - p.z,
      );
    }
    return new V().copy(b.position).sub(p);
  }
  // Is a block's middle within `r` of p (plus its own length), seen from above?
  const beside = (p, b, r) =>
    Math.abs(b.position.x - p.x) < r + b.width / 2 &&
    Math.abs(b.position.z - p.z) < r + b.width / 2;
  function wake(p, r) {
    if (light) r *= 0.75;
    for (let b of blocks) {
      if (b.position.y <= p.y - 2 || !beside(p, b, r)) continue;
      const away = offsetFrom(p, b);
      if (Math.hypot(away.x, away.z) < r) rouse(b);
    }
  }
  // The red stitching round a baseball: one seam that curls over both sides,
  // with little stitches across it.
  const seamPoint = (t) =>
    new V(
      0.76 * Math.cos(t) + 0.24 * Math.cos(3 * t),
      0.76 * Math.sin(t) - 0.24 * Math.sin(3 * t),
      2 * Math.sqrt(0.76 * 0.24) * Math.sin(2 * t),
    );
  const stitching = (() => {
    const line = new T.CatmullRomCurve3(
        Array.from({ length: 48 }, (_, i) => seamPoint((i / 48) * Math.PI * 2)),
        true,
      ),
      pieces = [new T.TubeGeometry(line, 96, 0.035, 5, true)],
      turn = new T.Matrix4();
    for (let i = 0; i < 44; i++) {
      const out = line.getPointAt(i / 44).normalize(),
        along = line.getTangentAt(i / 44),
        across = new V().crossVectors(along, out).normalize();
      pieces.push(
        new T.BoxGeometry(0.26, 0.04, 0.045).applyMatrix4(
          turn
            .makeBasis(across, new V().crossVectors(out, across), out)
            .setPosition(out.multiplyScalar(1.0)),
        ),
      );
    }
    return mergeGeometries(pieces);
  })();
  const mallet = new T.Group(),
    wind = new T.Group();
  S.add(mallet, wind);
  toy(mallet, rounded, 0x8548cf, 0, 1.2, 0, 0.52, 3, 0.52);
  toy(mallet, rounded, 0xffb622, 0, 0, 0, 3, 1.45, 1.55);
  for (let x of [-1.3, 1.3])
    toy(mallet, rounded, 0xff4556, x, 0, 0, 0.51, 1.8, 1.8);
  for (let i = 0; i < 10; i++) {
    let o = toy(
      wind,
      new T.TorusGeometry(0.32 + 0.16 * i, 0.085, 6, 32, 5.1),
      i % 2 ? 0xb8faff : 0x549bff,
      0,
      i * 0.46,
      0,
      1,
    );
    o.rotation.set(1.42, 0, i * 2.3);
    o.castShadow = false;
  }
  // The hammer sweeps level with the ground, from the right to the left like a
  // bat, held on the player's side. It reaches the target at HAMMER_HIT.
  const HAMMER_HIT = 0.28,
    HAMMER_END = 0.6,
    arm = new V(),
    sweep = new V(),
    grip = new T.Matrix4();
  function swingMallet() {
    const { p, t, forward, right } = hammer,
      size = mallet.scale.x,
      reach = 3.4 * size,
      after = Math.min(1, (t - HAMMER_HIT) / (HAMMER_END - HAMMER_HIT)),
      angle =
        t < HAMMER_HIT
          ? 1.9 * (1 - (t / HAMMER_HIT) ** 2)
          : -1.5 * (1 - (1 - after) ** 2);
    arm
      .copy(forward)
      .multiplyScalar(Math.cos(angle))
      .addScaledVector(right, Math.sin(angle));
    // Stop just short of the wall, and never dig into the ground.
    mallet.position.copy(p).addScaledVector(forward, -reach - 0.5 * size);
    mallet.position.addScaledVector(arm, reach);
    mallet.position.y = Math.max(p.y, 0.95 * size);
    // The handle points back to the hands and a striking face leads the way.
    arm.negate();
    sweep.set(-arm.z, 0, arm.x);
    mallet.quaternion.setFromRotationMatrix(
      grip.makeBasis(sweep, arm, new V().crossVectors(sweep, arm)),
    );
  }
  function use(p, dir) {
    if (tool === 0) {
      // The baseball is thrown from the rider's lap and flies straight to the
      // crosshair; gravity takes over once it hits something.
      const size = 0.35,
        start = cam.position.clone().addScaledVector(dir, 1.6);
      start.y -= 0.5;
      let o = toy(S, sphere, 0xfffdf6, ...start.toArray(), size);
      toy(o, stitching, 0xe0243c, 0, 0, 0, 1);
      let b = (o.body = new C.Body({
        mass: 11,
        shape: new C.Sphere(size),
        position: new C.Vec3(...start.toArray()),
        material: rubber,
      }));
      const go = p.clone().sub(start);
      // It slips past anything it would only graze on the way.
      b.slipUntil = go.length() - 1.6;
      if (b.slipUntil > 0) b.collisionFilterMask = 0;
      go.setLength(RIDES[mode].throwing);
      b.velocity.set(go.x, go.y, go.z);
      b.floating = true;
      b.angularVelocity.set(4, 2, 0);
      world.addBody(b);
      b.addEventListener("collide", (e) => {
        b.floating = false;
        if (Math.abs(e.contact.getImpactVelocityAlongNormal()) > 3) {
          const at = b.position.clone(),
            burst = !o.burst && e.body !== world.bodies[0];
          // Bodies can't join the world in the middle of a physics step.
          if (burst) {
            o.burst = true;
            pending.push(() => {
              wake(at, 2.6);
              for (let q of blocks)
                if (beside(at, q, 3.1) && offsetFrom(at, q).length() < 3.1) {
                  rouse(q);
                  q.velocity.set(
                    dir.x * 9 + (q.position.x - at.x) * 3,
                    5,
                    dir.z * 9,
                  );
                }
            });
          }
          tone(280, 115, 0.19);
        }
      });
      balls.push(o);
      if (balls.length > 5) {
        let old = balls.shift();
        world.removeBody(old.body);
        S.remove(old);
      }
      tone(320, 760, 0.15);
    } else if (tool === 1) {
      const forward = new V(dir.x, 0, dir.z).normalize();
      hammer = { p, t: 0, forward, right: new V(-forward.z, 0, forward.x) };
      mallet.scale.setScalar(Math.min(1.3, p.distanceTo(cam.position) * 0.13));
      swingMallet();
      mallet.visible = true;
    } else {
      // Keep the tornado in front of the rider, not around them.
      const flat = new V(dir.x, 0, dir.z).normalize(),
        gap = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
      if (gap < 6) p = p.clone().addScaledVector(flat, 6 - gap);
      storm = { p, t: 0 };
      wind.visible = true;
      wind.position.copy(p);
      wind.position.y = Math.max(0, p.y - 0.85);
      tone(210, 660, 0.65);
    }
  }
  function tick(dt) {
    if (hammer) {
      let { p, forward, right } = hammer,
        t = (hammer.t += dt);
      swingMallet();
      if (t >= HAMMER_HIT && !hammer.hit) {
        hammer.hit = true;
        wake(p, 4.3);
        tone(950, 340, 0.21);
        for (let b of blocks) {
          if (!beside(p, b, 3.2)) continue;
          let v = offsetFrom(p, b);
          if (v.length() < 3.2) {
            rouse(b);
            b.velocity.set(
              // Knocked sideways the way the hammer is going, and away.
              v.x * 3 - right.x * 9 + forward.x * 4 + Math.random() - 0.5,
              3,
              v.z * 3 - right.z * 9 + forward.z * 4,
            );
            b.angularVelocity.set(2, 3, 4);
          }
        }
      }
      if (t > HAMMER_END) {
        hammer = null;
        mallet.visible = false;
      }
    }
    if (storm) {
      let { p } = storm,
        t = (storm.t += dt);
      wind.rotation.y += dt * 8;
      wind.scale.setScalar(0.65 * Math.min(1, t * 6, (3 - t) * 6));
      for (let b of blocks) {
        if (!beside(p, b, 2.4)) continue;
        let { x, z } = offsetFrom(p, b),
          r = Math.hypot(x, z);
        if (
          r < 2.4 &&
          b.position.y < wind.position.y + 4 &&
          b.position.y > wind.position.y - 1
        ) {
          rouse(b);
          let a = Math.min(1, dt * 5);
          b.velocity.x += (z * 3 - x - b.velocity.x) * a;
          b.velocity.z += (-x * 3 - z - b.velocity.z) * a;
          b.velocity.y += (9 - b.velocity.y) * a;
          b.angularVelocity.y = 4;
        }
      }
      if (t >= 3) {
        storm = null;
        wind.visible = false;
      }
    }
    ride(dt);
    stepNearby(dt);
    sync();
  }
  // ---- The ride: the camera rolls along the track like a slow coaster, or
  // flies round in the helicopter. Each keeps its own place on its own loop.
  const routes = WORLDS.map((w) =>
    [w, w.flight].map((path) => {
      const track = path.track();
      return {
        path,
        track,
        length: track.getLength(),
        along: path.start,
        speed: 0,
      };
    }),
  );
  let route = routes[0][COASTER];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
    eye = new V(),
    look = new V(),
    facing = new V(),
    ahead = new V(),
    side = new V(),
    level = new T.Matrix4(),
    UP = new V(0, 1, 0);
  let bank = 0,
    // Where the player has turned to look, on top of the ride's own view.
    turned = 0,
    tilted = 0;
  const wrap = (u) => ((u % 1) + 1) % 1;
  function placeRider(dt) {
    const { track, length, along, path } = route,
      { ahead: metresAhead, lean } = RIDES[mode];
    track.getPointAt(along, eye);
    // Look a little way down the track, averaged so bends come in softly.
    look.set(0, 0, 0);
    for (const metres of metresAhead)
      look.add(track.getPointAt(wrap(along + metres / length), ahead));
    look.divideScalar(3).sub(eye).normalize();
    // Lean into bends.
    track.getTangentAt(along, side);
    const bend = side.x * look.z - side.z * look.x;
    bank += ((calm ? 0 : -bend * lean) - bank) * Math.min(1, dt * 2);
    // Turn a little towards whatever is worth looking at here.
    for (const [x, y, z, much] of path.gaze(eye, along)) {
      side.set(x - eye.x, y - eye.y, z - eye.z).normalize();
      look.lerp(side, much).normalize();
    }
    // The helicopter swings round gently, however sharply that changes.
    if (mode === HELICOPTER) {
      if (dt > 0 && dt < 1) facing.lerp(look, Math.min(1, dt * 0.75));
      else facing.copy(look);
      // (A half turn would pass through nothing at all: go round instead.)
      if (facing.length() < 0.2) facing.set(-look.z, look.y, look.x);
      look.copy(facing.normalize());
    }
    look.add(eye);
    cam.position.copy(eye);
    level.lookAt(eye, look, UP);
    cam.quaternion.setFromRotationMatrix(level);
    // The cockpit faces the way the helicopter does; the player looks around
    // inside it.
    cockpit.position.copy(eye);
    cockpit.quaternion.copy(cam.quaternion);
    cockpit.rotateZ(bank);
    // Free look: all the way round, and up and down short of straight.
    const slope = Math.asin(T.MathUtils.clamp(look.y - eye.y, -1, 1));
    tilted = T.MathUtils.clamp(tilted, -1.2 - slope, 1.3 - slope);
    cam.rotateOnWorldAxis(UP, turned);
    cam.rotateX(tilted);
    cam.rotateZ(bank * Math.cos(turned));
    cam.updateMatrixWorld();
  }
  function ride(dt) {
    const { track, length, path } = route,
      flying = mode === HELICOPTER;
    // A touch slower uphill and a touch faster downhill.
    track.getTangentAt(route.along, side);
    const target =
      RIDES[mode].speed *
      (1 - side.y * (side.y > 0 ? 1.2 : 0.9)) *
      path.pace(route.along);
    route.speed += (target - route.speed) * Math.min(1, dt * 0.8);
    route.along = wrap(route.along + (route.speed * dt) / length);
    placeRider(dt);
    if (flying) rotor.rotation.y += dt * (calm ? 1.5 : 5);
    // Sweep fallen blocks off the track (or out of the air), a little ahead of the rider, so none
    // ends up in their face. Blocks still in place are never that close.
    for (const b of blocks) {
      if (b.position.distanceSquared(eye) > 25) continue;
      if (flying && !b.fallen && !moving.has(b)) continue;
      const clear = b.fallen ? 2.1 : 1.3,
        ahead = b.fallen ? 1.2 : 0;
      track.getTangentAt(route.along, side);
      const near = b.pointToLocalFrame(
        new C.Vec3(eye.x + side.x * ahead, eye.y - 0.3, eye.z + side.z * ahead),
      );
      const half = b.width / 2;
      near.x -= Math.max(-half, Math.min(half, near.x));
      near.y -= Math.max(-0.5, Math.min(0.5, near.y));
      near.z -= Math.max(-0.5, Math.min(0.5, near.z));
      const gap = near.length();
      if (gap > clear) continue;
      rouse(b);
      // Out to whichever side of the track it's already on.
      const right =
          -side.z * (b.position.x - eye.x) + side.x * (b.position.z - eye.z),
        way = right < 0 ? -1 : 1,
        sx = -side.z * way,
        sz = side.x * way;
      b.velocity.set(sx * 7, 2, sz * 7);
      if (gap < 1) {
        b.position.x += sx * (1 - gap);
        b.position.z += sz * (1 - gap);
      }
    }
    // Balls left far behind go away.
    balls = balls.filter((o) => {
      if (o.body.position.distanceTo(eye) < 110) return true;
      world.removeBody(o.body);
      S.remove(o);
      return false;
    });
  }
  // ---- The helicopter's cockpit: a glass bubble with a dashboard at the
  // bottom, so there's little in the way when looking around.
  const cockpit = new T.Group(),
    dash = new T.Group(),
    rotor = new T.Group();
  cockpit.add(dash);
  cockpit.visible = false;
  S.add(cockpit);
  buildCockpit();
  function buildCockpit() {
    const part = (parent, g, color, ...where) => {
      const o = toy(parent, g, color, ...where);
      o.castShadow = o.receiveShadow = false;
      return o;
    };
    const RED = 0xf4484a,
      NAVY = 0x254486,
      CREAM = 0xfff8e8;
    // A low dashboard, with a pair of dials in a pod at each end.
    part(dash, rounded, NAVY, 0, -0.9, -1.35, 2.1, 0.5, 0.42);
    part(dash, rounded, RED, 0, -0.645, -1.35, 2.14, 0.05, 0.46);
    const dial = new T.CylinderGeometry(1, 1, 1, 24);
    for (const [x, color, turn] of [
      [-0.83, 0x63ddf9, 0.7],
      [-0.63, 0xffcb21, -0.5],
      [0.63, 0x7ee08a, 1.1],
      [0.83, 0xff8550, -0.9],
    ]) {
      part(dash, rounded, NAVY, x, -0.56, -1.3, 0.21, 0.21, 0.16);
      for (const [c, size, out] of [
        [CREAM, 0.085, 0],
        [color, 0.066, 0.012],
      ])
        part(
          cockpit,
          dial,
          c,
          x,
          -0.56,
          -1.215 + out,
          size,
          0.02,
          size,
        ).rotation.x = Math.PI / 2;
      part(dash, rounded, NAVY, x, -0.56, -1.185, 0.016, 0.1, 0.01).rotation.z =
        turn;
    }
    // The window frame: posts at the front corners and the back, joined by a
    // rail above and a sill below on each side.
    const bar = (from, to, thick, color) => {
      const a = new V(...from),
        b = new V(...to),
        o = part(
          cockpit,
          rounded,
          color,
          0,
          0,
          0,
          thick,
          thick,
          a.distanceTo(b),
        );
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.lookAt(b);
    };
    for (const s of [-1, 1]) {
      bar([s * 1.02, -0.72, -1.4], [s * 0.86, 0.98, -0.75], 0.075, RED);
      bar([s * 0.86, 0.98, -0.75], [s * 0.86, 0.98, 1], 0.075, RED);
      bar([s * 1.02, -0.8, -1.4], [s * 1.02, -0.8, 1], 0.1, RED);
      bar([s * 0.86, 0.98, 1], [s * 1.02, -0.8, 1], 0.075, RED);
      // The landing skids, for anyone looking down.
      bar([s * 1.05, -1.75, -1.7], [s * 1.05, -1.75, 1.2], 0.09, CREAM);
      for (const z of [-0.9, 0.6])
        bar([s * 1.02, -0.8, z], [s * 1.05, -1.75, z], 0.06, CREAM);
    }
    bar([-0.86, 0.98, -0.75], [0.86, 0.98, -0.75], 0.075, RED);
    bar([-0.86, 0.98, 1], [0.86, 0.98, 1], 0.075, RED);
    // Four blades turning overhead, in a faint blur.
    rotor.position.set(0, 1.5, 0.1);
    cockpit.add(rotor);
    part(rotor, dial, NAVY, 0, 0, 0, 0.16, 0.2, 0.16);
    const blur = new T.Mesh(
      new T.CircleGeometry(5.05, 48),
      new T.MeshBasicMaterial({
        color: NAVY,
        transparent: true,
        opacity: 0.09,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    blur.rotation.x = Math.PI / 2;
    rotor.add(blur);
    for (let i = 0; i < 4; i++) {
      const blade = new T.Group();
      blade.rotation.y = (i * Math.PI) / 2;
      rotor.add(blade);
      part(blade, rounded, NAVY, 0, 0, -2.4, 0.24, 0.035, 4.6);
      part(blade, rounded, 0xffcb21, 0, 0, -4.8, 0.25, 0.037, 0.5);
    }
  }
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  let sharpness = light ? 1 : 0,
    pace = 0,
    settling = 0;
  r.setPixelRatio(Math.min(devicePixelRatio, SHARPNESS[sharpness]));
  // Told how long each frame took, draw less sharply if it can't keep up.
  function keepUp(dt) {
    pace += (dt - pace) * 0.04;
    settling += dt;
    if (settling < 2 || pace < SLOW_FRAME || !SHARPNESS[sharpness + 1]) return;
    settling = pace = 0;
    r.setPixelRatio(Math.min(devicePixelRatio, SHARPNESS[++sharpness]));
    resize();
  }
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  const sun = new T.DirectionalLight(0xffeed2, 2.05);
  sun.castShadow = true;
  // Shadows cover the whole grounds, and are only redrawn when something moves.
  Object.assign(sun.shadow.camera, {
    left: -48,
    right: 48,
    top: 48,
    bottom: -48,
    far: 170,
  });
  r.shadowMap.autoUpdate = false;
  sun.shadow.normalBias = 0.03;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  sun.position.set(-36, 64, 36);
  const sky = new T.HemisphereLight(0xfffaff, 0xffecd1, 1.9);
  S.add(sun, sky);
  S.fog = new T.Fog(0xe4fcff, ...RIDES[mode].haze);
  // ---- The countryside and the coaster track, made the first time a place is
  // visited.
  const scenery = [];
  function buildScenery() {
    const land = new T.Group(),
      {
        ground: groundColor,
        hills,
        rails: railColor,
        tree,
        sky: extras,
      } = place.look;
    S.add(land);
    const ground = new T.Mesh(
      new T.CircleGeometry(240, 48),
      paint({ color: groundColor, roughness: 0.9 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    land.add(ground);
    // Hills and trees all the way round.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2,
        far = 92 + (i % 3) * 9;
      toy(
        land,
        sphere,
        hills[i % 2],
        Math.sin(a) * far,
        -3,
        Math.cos(a) * far + 6,
        17,
        12 + (i % 4) * 3,
        17,
      );
    }
    for (let i = 0; i < 44; i++) {
      const a = i * 2.4,
        far = 50 + ((i * 7) % 24),
        x = Math.sin(a) * far,
        z = Math.cos(a) * far + 10,
        size = 1 + (i % 3) * 0.3;
      if (Math.abs(x) < 40 && z > -30 && z < 56) continue;
      for (const [shape, color, y, w, h] of tree(i))
        toy(land, shapes[shape], color, x, y * size, z, w * size, h * size);
    }
    for (const [shape, color, ...where] of extras || [])
      toy(land, shapes[shape], color, ...where).castShadow = false;
    const { track } = routes[sceneId][COASTER];
    // The coaster track: two rails, a tie every metre or so, and posts down
    // to the ground wherever nothing is in the way.
    const n = 702, // a multiple of 3, so the ties meet evenly
      rails = [[], []],
      ties = [],
      posts = [],
      p = new V(),
      t = new V(),
      across = new V(),
      castle = place.blocks(),
      line = Array.from({ length: n }, (_, i) => track.getPointAt(i / n));
    for (let i = 0; i < n; i++) {
      p.copy(line[i]);
      p.y -= RAIL_DROP;
      track.getTangentAt(i / n, t);
      across.set(-t.z, 0, t.x).normalize();
      rails[0].push(p.clone().addScaledVector(across, 0.55));
      rails[1].push(p.clone().addScaledVector(across, -0.55));
      if (i % 3 === 0) ties.push([p.clone(), Math.atan2(t.x, t.z)]);
      if (i % 12 === 0 && p.y > 1.2) {
        const clear =
          !castle.some(
            (b) =>
              b.y < p.y &&
              Math.abs(b.x - p.x) < b.width / 2 + 0.8 &&
              Math.abs(b.z - p.z) < b.width / 2 + 0.8,
          ) &&
          !line.some(
            (q) => q.y < p.y && Math.hypot(q.x - p.x, q.z - p.z) < 1.8,
          );
        if (clear) posts.push(p.clone());
      }
    }
    const metal = paint({ color: railColor, roughness: 0.4 }),
      wood = paint({ color: 0xfffdf4, roughness: 0.6 });
    for (const points of rails) {
      const rail = new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points, true),
          light ? n : n * 2,
          0.09,
          light ? 4 : 6,
          true,
        ),
        metal,
      );
      rail.castShadow = rail.receiveShadow = true;
      land.add(rail);
    }
    const box = new T.BoxGeometry(1, 1, 1),
      sleepers = new T.InstancedMesh(box, wood, ties.length),
      legs = new T.InstancedMesh(box, metal, posts.length),
      o = new T.Object3D();
    ties.forEach(([at, yaw], i) => {
      o.position.copy(at);
      o.position.y -= 0.12;
      o.rotation.set(0, yaw, 0);
      o.scale.set(1.5, 0.1, 0.26);
      o.updateMatrix();
      sleepers.setMatrixAt(i, o.matrix);
    });
    o.rotation.set(0, 0, 0);
    posts.forEach((at, i) => {
      const tall = at.y - 0.15;
      o.position.set(at.x, tall / 2, at.z);
      o.scale.set(0.26, tall, 0.26);
      o.updateMatrix();
      legs.setMatrixAt(i, o.matrix);
    });
    for (const m of [sleepers, legs]) {
      m.castShadow = m.receiveShadow = true;
      land.add(m);
    }
    return land;
  }
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h0 = Math.max(1, canvas.clientHeight),
      aspect = w / h0;
    cam.aspect = aspect;
    cam.fov = aspect > 1 ? 62 : 76;
    // On an upright phone more shows below, so the dashboard sits lower.
    dash.position.y = aspect > 1 ? 0 : -0.27;
    cam.updateProjectionMatrix();
    r.setSize(w, h0, false);
  }
  let audio,
    lastTone = -1;
  function tone(f, to, time) {
    if (
      !audio ||
      audio.state !== "running" ||
      audio.currentTime - lastTone < 0.07
    )
      return;
    let t = (lastTone = audio.currentTime),
      o = audio.createOscillator(),
      g = audio.createGain();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + time);
    o.connect(g);
    g.connect(audio.destination);
    o.start();
    o.stop(t + time);
  }
  // A soft chop-chop-chop while flying: low noise, pulsing with the blades.
  let chop;
  function hum() {
    if (!audio) return;
    if (!chop) {
      const seconds = 2,
        noise = audio.createBuffer(
          1,
          audio.sampleRate * seconds,
          audio.sampleRate,
        ),
        data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const beat = ((i / audio.sampleRate) * 9) % 1;
        data[i] = (Math.random() * 2 - 1) * (0.15 + 0.85 * (1 - beat) ** 3);
      }
      const source = audio.createBufferSource(),
        soft = audio.createBiquadFilter();
      source.buffer = noise;
      source.loop = true;
      soft.type = "lowpass";
      soft.frequency.value = 260;
      chop = audio.createGain();
      chop.gain.value = 0;
      source.connect(soft).connect(chop).connect(audio.destination);
      source.start();
    }
    chop.gain.setTargetAtTime(
      mode === HELICOPTER ? 0.11 : 0,
      audio.currentTime,
      0.25,
    );
  }
  function unlock() {
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
      hum();
    } catch {}
  }
  function theme() {
    place = WORLDS[sceneId];
    scenery[sceneId] ??= buildScenery();
    scenery.forEach((land, i) => (land.visible = i === sceneId));
    const [sunColor, skyColor, glow] = place.look.light;
    sun.color.set(sunColor);
    sky.color.set(skyColor);
    sky.groundColor.set(glow);
    for (const [i, start] of routes[sceneId].entries()) {
      start.along = start.path.start;
      start.speed = RIDES[i].speed;
    }
    board();
  }
  // Get on the coaster or into the helicopter, wherever it had got to.
  function board() {
    route = routes[sceneId][mode];
    cockpit.visible = mode === HELICOPTER;
    [S.fog.near, S.fog.far] = RIDES[mode].haze;
    bank = turned = tilted = 0;
    placeRider(0);
  }
  const ray = new T.Raycaster(),
    floor = new T.Plane(new V(0, 1, 0), 0);
  // Use the current tool at a point on the screen (client coordinates).
  function tap(clientX, clientY) {
    unlock();
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      {
        x: ((clientX - box.left) / box.width) * 2 - 1,
        y: 1 - ((clientY - box.top) / box.height) * 2,
      },
      cam,
    );
    let hit = ray.intersectObject(brick, false)[0];
    let p = hit?.point || ray.ray.intersectPlane(floor, new V());
    // Far-off taps still go that way, as far as the rider can reach.
    const { reach } = RIDES[mode];
    if (!p || p.distanceTo(cam.position) > reach)
      p = ray.ray.at(reach, new V());
    use(p, ray.ray.direction.clone());
  }
  theme();
  reset();
  resize();
  return {
    tap,
    unlock,
    resize,
    step(dt) {
      keepUp(dt);
      tick(Math.min(0.05, dt));
    },
    render() {
      r.render(S, cam);
    },
    // For testing: where the ride is (0 to 1), and how much is simulated.
    get ride() {
      const { along, speed } = route;
      return { along, speed, inWorld: joined.size, moving: moving.size };
    },
    set ride(u) {
      route.along = wrap(u);
      placeRider(1);
    },
    // Look around from the ride: radians to the right and down.
    lookAround(right, down) {
      turned = (turned - right) % (Math.PI * 2);
      tilted -= down;
    },
    get place() {
      return sceneId;
    },
    // Flying the helicopter, rather than riding the coaster?
    get flying() {
      return mode === HELICOPTER;
    },
    setFlying(on) {
      mode = on ? HELICOPTER : COASTER;
      board();
      unlock();
      tone(on ? 260 : 620, on ? 720 : 240, 0.4);
    },
    // Silence while the game is paused; `unlock` brings the sound back.
    hush() {
      audio?.suspend?.().catch?.(() => {});
    },
    get tool() {
      return tool;
    },
    get camera() {
      return cam;
    },
    get renderer() {
      return r;
    },
    get blocks() {
      return blocks;
    },
    get bodies() {
      return world.bodies;
    },
    setPlace(i) {
      if (i === sceneId) return;
      sceneId = i;
      theme();
      reset();
      unlock();
      tone(360, 820, 0.28);
    },
    setTool(i) {
      tool = i;
      unlock();
      tone(440, 620, 0.12);
    },
    rebuild() {
      reset();
      unlock();
      tone(380, 920, 0.36);
    },
    dispose() {
      S.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
      r.dispose();
      audio?.close?.().catch?.(() => {});
    },
  };
}
