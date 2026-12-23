// Tumble Town: knock down toy-block buildings with a bouncy ball, a squeaky
// hammer or a mini tornado. Three places: an ice kingdom, a candy village and
// a space port. Moved here from Wreck and Relax's Kids Mode.
// The ice kingdom is a slow roller-coaster ride through a castle of about
// 3,900 blocks (src/iceCastle.js); the other two are fixed views.
import * as T from "three";
import * as C from "cannon-es";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  KEEP,
  RAIL_DROP,
  iceCastleBlocks,
  iceCastleTrack,
} from "./iceCastle.js";

export const PLACES = ["Ice kingdom", "Candy village", "Space port"];
export const TOOLS = ["Bouncy ball", "Squeaky hammer", "Mini tornado"];

// The ride: metres per second on the flat, how far ahead the rider can knock
// things down, and where the ride begins (just outside the front gate).
const RIDE_SPEED = 1.5;
const REACH = 38;
const RIDE_START = 0.985;
// Past this many moving blocks, knock-on bumps stop waking more of them (the
// tools always do), so a big crash can't slow the ride down.
const BUSY = 260;
const GRAVITY = 18;

export function createTumbleTownScene(canvas) {
  const V = T.Vector3,
    S = new T.Scene(),
    fixedCam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150),
    rideCam = new T.PerspectiveCamera(62, 1, 0.1, 260);
  let cam = rideCam,
    riding = true;
  let world,
    blocks,
    balls,
    flags,
    hammer,
    storm,
    tool = 0;
  const colors = [
    0xff5357, 0xffb927, 0x26bda1, 0x498df4, 0xa473ed, 0xff8550, 0xffde62,
  ];
  const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.088),
    sphere = new T.SphereGeometry(1, 24, 16),
    mat = new Map();
  function toy(parent, g, color, x, y, z, w, h = w, d = w) {
    if (!mat.has(color))
      mat.set(color, new T.MeshStandardMaterial({ color, roughness: 0.65 }));
    let o = new T.Mesh(g, mat.get(color));
    parent.add(o);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  // The castle has five times the blocks, so each gets a plainer bevel.
  const simple = new RoundedBoxGeometry(1, 1, 1, 1, 0.07);
  const brick = new T.InstancedMesh(
    rounded,
    new T.MeshStandardMaterial(),
    4200,
  );
  brick.castShadow = brick.receiveShadow = true;
  brick.frustumCulled = false;
  S.add(brick);
  const transform = new T.Object3D(),
    unit = new C.Box(new C.Vec3(0.5, 0.5, 0.5)),
    rubber = new C.Material(),
    plastic = new C.Material();
  function add(x, y, z, c, width = 1) {
    let b = new C.Body({
      mass: width,
      shape: width === 1 ? unit : new C.Box(new C.Vec3(width / 2, 0.5, 0.5)),
      position: new C.Vec3(x, y + 0.5, z),
      material: plastic,
      sleepSpeedLimit: 0.38,
      sleepTimeLimit: 0.48,
      angularDamping: 0.19,
    });
    b.width = width;
    // Which drawn block this is. (Not `index`: cannon-es sets that itself.)
    b.slot = blocks.length;
    // On the ride a block only joins the physics world when it's needed.
    if (!riding) world.addBody(b);
    b.sleep();
    brick.setColorAt(blocks.length, new T.Color(c));
    blocks.push(b);
    return b;
  }
  const banner = new T.ConeGeometry(0.4, 1, 3),
    stripe = new T.CylinderGeometry(1.005, 1.005, 0.26, 32);
  let sceneId = 0;
  const ice = [
    0x459ace, 0x77daff, 0xcdffff, 0x7d9bf6, 0xbbadff, 0x87eef6, 0xf4fdff,
  ];
  const crystal = new T.ConeGeometry(0.6, 1.55, 5),
    gem = new T.OctahedronGeometry(0.4);
  function detail(b) {
    let g = new T.Group();
    flags.push(g);
    S.add(g);
    g.block = b;
    return g;
  }
  // ---- Ice kingdom: the castle the ride goes through.
  function iceKingdom() {
    for (const { x, y, z, color, width, turn, top } of iceCastleBlocks()) {
      const b = add(x, y, z, color, width);
      if (turn) b.quaternion.setFromEuler(0, Math.PI / 2, 0);
      b.updateAABB();
      if (top)
        toy(
          detail(b),
          top.kind === "gem" ? gem : crystal,
          top.color,
          0,
          top.kind === "gem" ? 0.95 : 1.2,
          0,
          1,
        );
    }
  }
  // ---- Physics near the action only (ice kingdom).
  // Blocks at rest live in a grid of 2 m cells, outside the physics world.
  // Each frame the ones beside anything that moves join the world, and leave
  // it again once everything around them is still.
  const CELL = 2;
  let grid = new Map(),
    moving = new Set(),
    joined = new Set(),
    pending = [],
    changed = new Set(),
    frameNo = 0;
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
    b.since = frameNo;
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
    if (riding) {
      join(b);
      if (!moving.has(b)) unsettle(b);
    }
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
    for (const run of pending.splice(0)) run();
    for (const b of moving) joinAround(b.aabb.lowerBound, b.aabb.upperBound, 1);
    for (const { body } of balls)
      if (body.sleepState !== C.Body.SLEEPING) {
        body.updateAABB();
        joinAround(body.aabb.lowerBound, body.aabb.upperBound, 2.5);
      }
    world.step(1 / 60, dt, 3);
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
          frameNo - b.since > 240 &&
          b.velocity.lengthSquared() < 1.5 &&
          Math.abs(b.velocity.y) < 0.4;
        if (tired) b.sleep();
        if (asleep || tired) settle(b);
        else if (!b.dropped && b.position.distanceSquared(b.home) > 0.45 * 0.45)
          dropAbove(b);
      } else if (!asleep) {
        if (moving.size > BUSY) {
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
  // ---- Candy village: three gingerbread houses, a striped candy tower, lollipop trees and a candy-cane fence.
  function house(ox, oz, hw, hd, h, pal) {
    const { wall, trim, roof, door } = pal;
    for (let x = -hw; x <= hw; x++)
      for (let z = -hd; z <= hd; z++) {
        if (Math.abs(z) !== hd && Math.abs(x) !== hw) continue;
        for (let y = 0; y < h; y++) {
          let c = Math.abs(x) === hw ? (y % 2 ? roof : trim) : wall;
          if (z === hd) {
            if (!x && y < 3) c = door;
            if (hw >= 4 && Math.abs(x) === hw - 2 && (y === 1 || y === 2))
              c = 0x63ddf9;
            if ((Math.abs(x) === 1 && y < 3) || (!x && y === 3)) c = trim;
          }
          let b = add(ox + x, y, oz + z, c);
          if (!x && z === hd && y === 1)
            toy(detail(b), sphere, 0xffcc28, 0.27, 0, 0.54, 0.12);
          if (hw >= 4 && z === hd && Math.abs(x) === hw - 2 && y === 1) {
            let g = detail(b);
            toy(g, rounded, trim, 0, 0.5, 0.52, 0.09, 2, 0.08);
            toy(g, rounded, trim, 0, 0.5, 0.52, 1, 0.1, 0.08);
          }
        }
        let top = h + hw - 1 - Math.abs(x);
        for (let y = h; y < top; y++) {
          let b = add(ox + x, y, oz + z, y === top - 1 ? roof : wall);
          if (y === top - 1 && z === hd)
            toy(
              detail(b),
              sphere,
              colors[(x + hw + 7) % 7],
              0,
              0,
              0.49,
              0.3,
              0.3,
              0.16,
            );
        }
      }
    for (let x = -(hw - 1); x <= hw - 1; x++) {
      let b = add(ox + x, h + hw - 1 - Math.abs(x), oz, trim, 2 * hd + 1);
      b.quaternion.setFromEuler(0, Math.PI / 2, 0);
      b.aabbNeedsUpdate = true;
      let g = detail(b);
      for (let k = -hd + 1; k <= hd - 1; k += 2)
        toy(g, sphere, colors[(x + k + 14) % 7], k, 0.51, 0, 0.38, 0.44, 0.38);
      toy(g, sphere, x % 2 ? roof : 0xffb32f, -hd - 0.5, 0, 0, 0.16, 0.3, 0.3);
    }
    for (let z = -hd; z <= hd; z++) {
      add(ox + hw, h, oz + z, roof);
      add(ox - hw, h, oz + z, roof);
    }
    if (hw >= 4)
      for (let y = h + 2; y <= h + 4; y++)
        add(ox + hw - 2, y, oz - 1, y % 2 ? roof : trim);
  }
  function candyVillage() {
    const pink = 0xff507f,
      vanilla = 0xffefcb,
      ginger = 0xd98b49,
      red = 0xf4484a;
    house(0, -3, 5, 3, 5, {
      wall: ginger,
      trim: vanilla,
      roof: pink,
      door: 0xa35139,
    });
    house(-12, 1, 3, 2, 4, {
      wall: 0x9be27a,
      trim: 0xfff6e0,
      roof: 0x6fc4ff,
      door: 0x7a4a2c,
    });
    house(12, 0, 4, 3, 4, {
      wall: 0xc9a0ff,
      trim: 0xfff6e0,
      roof: 0xffb32f,
      door: 0x7a4a2c,
    });
    // Striped candy tower.
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        if (dx || dz)
          for (let y = 0; y < 9; y++)
            add(-10 + dx, y, -7 + dz, (y + dx + dz + 9) % 2 ? red : 0xfff8e8);
    for (let k = -1; k <= 1; k++) add(-10, 9, -7 + k, pink, 3);
    toy(detail(add(-10, 10, -7, 0xffb32f)), sphere, pink, 0, 1.05, 0, 0.75);
    // Lollipop trees.
    for (let [x, z, c] of [
      [-6, 5, 0xff6fae],
      [7, 5, 0x5fd0ff],
      [16, -7, 0xffcf3a],
      [9, -8, 0xa473ed],
      [-16, -5, 0x26bda1],
    ]) {
      for (let y = 0; y < 3; y++) {
        let b = add(x, y, z, 0xfff8e8);
        if (y === 2) {
          let g = detail(b);
          toy(g, sphere, c, 0, 1.25, 0, 1.05, 1.05, 0.45);
          toy(g, stripe, 0xffffff, 0, 1.25, 0, 0.8, 0.3, 0.8).rotation.x =
            Math.PI / 2;
        }
      }
    }
    // Candy-cane fence with an arched gate.
    for (let x = -16; x <= 16; x += 2) {
      if (!x) continue;
      let gate = Math.abs(x) === 2;
      for (let y = 0; y < (gate ? 4 : 2); y++)
        add(x, y, 8, y % 2 ? 0xfff8e8 : red);
    }
    add(0, 4, 8, pink, 5);
  }
  // ---- Space port: a launch pad with a big rocket, two small rockets, gantries, fuel tanks and a control room.
  function rocketBody(ox, oz, peak, shrink) {
    const red = 0xf4484a,
      navy = 0x254486,
      snow = 0xfff8e8;
    for (let x = -2; x <= 2; x++)
      for (let z = -1; z <= 1; z++) {
        let top = peak - shrink * Math.abs(x);
        for (let y = 1; y <= top; y++) {
          let c =
            y >= top - 2
              ? red
              : y === top - 3 || y === 2
                ? navy
                : y === 1
                  ? 0xff9728
                  : snow;
          let b = add(ox + x, y, oz + z, c);
          if (!x && z === 1 && y === Math.round(peak * 0.55)) {
            let g = detail(b);
            toy(g, sphere, navy, 0, 0, 0.54, 0.91, 0.91, 0.16);
            toy(g, sphere, 0x42d9fa, 0, 0, 0.65, 0.7, 0.7, 0.17);
            toy(g, sphere, snow, -0.2, 0.25, 0.8, 0.16);
          }
        }
      }
    for (let sign of [-1, 1]) {
      for (let y = 1; y <= Math.round(peak * 0.4); y++)
        add(ox + sign * 3, y, oz, red);
      for (let y = 1; y <= Math.round(peak * 0.25); y++)
        add(ox + sign * 4, y, oz, red);
    }
  }
  function spacePort() {
    const navy = 0x254486;
    for (let z = -8; z <= 8; z++)
      for (let x of [-10.5, -3.5, 3.5, 10.5]) {
        let rim = Math.abs(z) === 8;
        add(
          x,
          0,
          z,
          rim
            ? ((x + 10.5) / 7) % 2
              ? 0xffb32f
              : navy
            : Math.abs(z) <= 1
              ? 0xa4b6d6
              : 0x809ac1,
          7,
        );
      }
    rocketBody(0, -1, 13, 2);
    rocketBody(-9, -1, 10, 1);
    rocketBody(9, -1, 10, 1);
    // Gantry towers and service arms beside the big rocket.
    for (let sign of [-1, 1]) {
      for (let y = 1; y <= 11; y++)
        for (let z of [-4, -3]) {
          let b = add(sign * 5, y, z, y % 2 ? 0xffba24 : navy);
          if (y === 11) toy(detail(b), sphere, 0xf4484a, 0, 0.63, 0, 0.29);
        }
      for (let y = 1; y <= 9; y++)
        add(sign * 4, y, -3, y % 3 === 1 ? 0xffba24 : navy);
    }
    // Fuel tanks.
    for (let cx of [-12.5, 12.5]) {
      for (let y = 1; y <= 6; y++)
        for (let dx of [-0.5, 0.5])
          for (let dz of [-0.5, 0.5]) {
            let b = add(cx + dx, y, -6.5 + dz, y % 3 ? 0xe9eef6 : 0xf4484a);
            if (y === 6 && dx < 0 && dz < 0)
              toy(detail(b), sphere, 0xe9eef6, 0.5, 0.5, 0.5, 1.05, 0.6, 1.05);
          }
    }
    // Control room with a radar dish.
    for (let x = -14; x <= -9; x++)
      for (let z = 4; z <= 6; z++) {
        if (x !== -14 && x !== -9 && z !== 4 && z !== 6) continue;
        for (let y = 1; y <= 3; y++) {
          if (z === 6 && x === -11 && y < 3) continue;
          add(x, y, z, z === 6 && y === 2 && x !== -11 ? 0x42d9fa : 0xe9eef6);
        }
      }
    for (let z = 4; z <= 6; z++) add(-11.5, 4, z, navy, 6);
    {
      let g = detail(add(-11, 5, 5, 0xe9eef6));
      toy(g, sphere, 0xfff8e8, 0, 0.9, 0, 0.9, 0.35, 0.9);
      toy(g, sphere, 0xf4484a, 0, 1.2, 0, 0.15);
    }
    // A stack of supply crates.
    for (let y = 1; y <= 3; y++)
      for (let dx of [0, 1])
        for (let dz of [0, 1])
          if (y < 3 || dx === dz)
            add(
              11 + dx,
              y,
              4 + dz,
              [0xffb32f, 0x26bda1, 0xa473ed][(y + dx + dz) % 3],
            );
  }

  function reset() {
    if (flags) for (let o of [...flags, ...balls]) S.remove(o);
    mallet.visible = wind.visible = false;
    hammer = storm = null;
    world = new C.World({
      gravity: new C.Vec3(0, -GRAVITY, 0),
      allowSleep: true,
    });
    world.solver.iterations = 7;
    world.addEventListener("preStep", () => {
      for (const { body } of balls)
        if (body.floating) {
          body.force.y += body.mass * GRAVITY;
          if (body.position.distanceTo(body.initPosition) > body.slipUntil)
            body.collisionFilterMask = -1;
        }
    });
    world.broadphase = new C.SAPBroadphase(world);
    world.defaultContactMaterial.friction = 0.48;
    for (let m of [plastic, rubber])
      world.addContactMaterial(
        new C.ContactMaterial(rubber, m, { friction: 0.18, restitution: 0.76 }),
      );
    world.addBody(
      new C.Body({
        material: plastic,
        shape: new C.Box(new C.Vec3(65, 0.25, 65)),
        position: new C.Vec3(0, -0.25, 0),
      }),
    );
    blocks = [];
    flags = [];
    balls = [];
    grid = new Map();
    moving = new Set();
    joined = new Set();
    pending = [];
    changed = new Set();
    brick.geometry = riding ? simple : rounded;
    if (sceneId === 1) candyVillage();
    else if (sceneId === 2) spacePort();
    else iceKingdom();
    brick.count = blocks.length;
    brick.instanceColor.needsUpdate = true;
    if (riding) blocks.forEach(settle);
    sync();
  }
  function sync() {
    // Only redraw the shadows and re-send the blocks when something moved.
    const moved = !riding || changed.size > 0;
    r.shadowMap.autoUpdate = !riding;
    if (
      moved ||
      hammer ||
      balls.some((o) => o.body.sleepState !== C.Body.SLEEPING)
    )
      r.shadowMap.needsUpdate = true;
    for (const b of riding ? changed : blocks) {
      transform.position.copy(b.position);
      transform.quaternion.copy(b.quaternion);
      transform.scale.set(b.width, 0.999, 0.999);
      transform.updateMatrix();
      brick.setMatrixAt(b.slot, transform.matrix);
    }
    if (moved) {
      brick.instanceMatrix.needsUpdate = true;
      brick.boundingSphere = null;
    }
    for (let o of flags) {
      if (riding && !changed.has(o.block)) continue;
      o.position.copy(o.block.position);
      o.quaternion.copy(o.block.quaternion);
    }
    changed.clear();
    for (let o of balls) {
      o.position.copy(o.body.position);
      o.quaternion.copy(o.body.quaternion);
    }
  }
  function wake(p, r) {
    for (let b of blocks)
      if (
        Math.hypot(b.position.x - p.x, b.position.z - p.z) < r &&
        b.position.y > p.y - 2
      )
        rouse(b);
  }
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
      // On the ride the ball is thrown from the rider's lap and flies straight
      // to the crosshair; gravity takes over once it hits something.
      const size = riding ? 0.35 : 0.58;
      let start = riding
        ? cam.position.clone().addScaledVector(dir, 1.6)
        : p.clone().addScaledVector(dir, -8);
      if (riding) start.y -= 0.5;
      let o = toy(S, sphere, 0xff3744, ...start.toArray(), size);
      toy(o, stripe, 0xfff7cf, 0, 0, 0, 1);
      let b = (o.body = new C.Body({
        mass: 11,
        shape: new C.Sphere(size),
        position: new C.Vec3(...start.toArray()),
        material: rubber,
      }));
      if (riding) {
        const go = p.clone().sub(start);
        // It slips past anything it would only graze on the way.
        b.slipUntil = go.length() - 1.6;
        if (b.slipUntil > 0) b.collisionFilterMask = 0;
        go.setLength(36);
        b.velocity.set(go.x, go.y, go.z);
        b.floating = true;
      } else b.velocity.set(dir.x * 25, dir.y * 25 + 2.9, dir.z * 25);
      b.angularVelocity.set(4, 2, 0);
      world.addBody(b);
      b.addEventListener("collide", (e) => {
        b.floating = false;
        if (Math.abs(e.contact.getImpactVelocityAlongNormal()) > 3) {
          const at = b.position.clone(),
            burst = !o.burst && e.body !== world.bodies[0];
          if (burst) o.burst = true;
          const crash = () => {
            if (burst || !riding) wake(at, 2.6);
            if (burst)
              for (let q of blocks)
                if (q.position.distanceTo(at) < 3.1) {
                  rouse(q);
                  q.velocity.set(
                    dir.x * 9 + (q.position.x - at.x) * 3,
                    5,
                    dir.z * (riding ? 9 : 7),
                  );
                }
          };
          // Bodies can't join the world in the middle of a physics step.
          if (riding) pending.push(crash);
          else crash();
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
      mallet.scale.setScalar(
        riding ? Math.min(1.3, p.distanceTo(cam.position) * 0.13) : 1.3,
      );
      swingMallet();
      mallet.visible = true;
    } else {
      if (riding) {
        // Keep the tornado in front of the rider, not around them.
        const flat = new V(dir.x, 0, dir.z).normalize(),
          gap = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
        if (gap < 6) p = p.clone().addScaledVector(flat, 6 - gap);
      }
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
          let v = new V().copy(b.position).sub(p);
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
        let x = b.position.x - p.x,
          z = b.position.z - p.z,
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
    if (riding) {
      ride(dt);
      stepNearby(dt);
    } else world.step(1 / 60, dt, 3);
    sync();
  }
  // ---- The ride: the camera rolls along the track like a slow coaster.
  const track = iceCastleTrack(),
    trackLength = track.getLength(),
    calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
    eye = new V(),
    look = new V(),
    ahead = new V(),
    side = new V(),
    level = new T.Matrix4(),
    UP = new V(0, 1, 0);
  let along = RIDE_START,
    speed = RIDE_SPEED,
    bank = 0,
    // Where the player has turned to look, on top of the ride's own view.
    turned = 0,
    tilted = 0;
  const wrap = (u) => ((u % 1) + 1) % 1;
  // 1 on the stretch of track outside the walls, 0 inside.
  const outside = () =>
    T.MathUtils.smoothstep(along, 0.68, 0.74) *
    (1 - T.MathUtils.smoothstep(along, 0.9, 0.96));
  function placeRider(dt) {
    track.getPointAt(along, eye);
    // Look a little way down the track, averaged so bends come in softly.
    look.set(0, 0, 0);
    for (const metres of [4, 7, 10])
      look.add(track.getPointAt(wrap(along + metres / trackLength), ahead));
    look.divideScalar(3).sub(eye).normalize();
    // Lean into bends.
    track.getTangentAt(along, side);
    const bend = side.x * look.z - side.z * look.x;
    bank += ((calm ? 0 : -bend * 0.3) - bank) * Math.min(1, dt * 2);
    // While climbing around the keep, turn to admire it.
    const out = Math.hypot(eye.x - KEEP.x, eye.z - KEEP.z);
    const admire =
      0.42 *
      T.MathUtils.smoothstep(eye.y, 2.3, 4) *
      (1 - T.MathUtils.smoothstep(out, 10.5, 15));
    side.set(KEEP.x - eye.x, 0.5, KEEP.z - eye.z).normalize();
    look.lerp(side, admire).normalize();
    // Outside the walls, look back at the castle so there's always something
    // to knock down.
    side.set(10 - eye.x, 5 - eye.y, 18 - eye.z).normalize();
    look
      .lerp(side, 0.62 * outside())
      .normalize()
      .add(eye);
    rideCam.position.copy(eye);
    level.lookAt(eye, look, UP);
    rideCam.quaternion.setFromRotationMatrix(level);
    // Free look: all the way round, and up and down short of straight.
    const slope = Math.asin(T.MathUtils.clamp(look.y - eye.y, -1, 1));
    tilted = T.MathUtils.clamp(tilted, -1.2 - slope, 1.3 - slope);
    rideCam.rotateOnWorldAxis(UP, turned);
    rideCam.rotateX(tilted);
    rideCam.rotateZ(bank * Math.cos(turned));
    rideCam.updateMatrixWorld();
  }
  function ride(dt) {
    // A touch slower uphill and a touch faster downhill.
    track.getTangentAt(along, side);
    const target =
      RIDE_SPEED *
      (1 - side.y * (side.y > 0 ? 1.2 : 0.9)) *
      (1 + 0.5 * outside());
    speed += (target - speed) * Math.min(1, dt * 0.8);
    along = wrap(along + (speed * dt) / trackLength);
    placeRider(dt);
    // Sweep fallen blocks off the track, a little ahead of the rider, so none
    // ends up in their face. Blocks still in place are never that close.
    for (const b of blocks) {
      if (b.position.distanceSquared(eye) > 25) continue;
      const clear = b.fallen ? 2.1 : 1.3,
        ahead = b.fallen ? 1.2 : 0;
      track.getTangentAt(along, side);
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
      if (o.body.position.distanceTo(eye) < 70) return true;
      world.removeBody(o.body);
      S.remove(o);
      return false;
    });
  }
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  r.shadowMap.enabled = true;
  r.shadowMap.type = T.PCFShadowMap;
  const sun = new T.DirectionalLight(0xffeed2, 2.05);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -27,
    right: 27,
    top: 27,
    bottom: -27,
    far: 120,
  });
  sun.shadow.normalBias = 0.03;
  sun.shadow.mapSize.set(2048, 2048);
  sun.position.set(-18, 32, 18);
  const sky = new T.HemisphereLight(0xfffaff, 0xffecd1, 1.9);
  S.add(sun, sky);
  const fields = new T.Group(),
    snowland = new T.Group();
  S.add(fields, snowland);
  const meadow = toy(fields, rounded, 0x8ccc57, 0, -0.22, 4, 130, 0.42, 60);
  meadow.castShadow = false;
  for (let i = -7; i <= 7; i++) {
    toy(
      fields,
      sphere,
      i % 2 ? 0x63b97a : 0x7acc81,
      i * 8,
      -1,
      -24,
      7,
      4.5 + Math.cos(i) * 2,
      5.5,
    );
    for (let j = -1; j <= 1; j++)
      toy(
        fields,
        sphere,
        0xfffcf4,
        i * 11 + j * 1.8,
        10 + Math.cos(i * 4) * 3,
        -32,
        2.4,
        j ? 1 : 1.8,
        1.4,
      ).castShadow = false;
  }
  toy(fields, sphere, 0xffda4f, -17, 9, -28, 2).castShadow = false;
  for (let i = 0; i < 140; i++) {
    let a = i * 2.4,
      x = Math.sin(a) * (19 + (i % 9)),
      z = Math.cos(a) * 14 + 4;
    if (Math.abs(x) < 17 && z < 11) continue;
    toy(
      fields,
      sphere,
      i % 3 ? 0xfff7df : 0xffcb29,
      x,
      0.11,
      z,
      0.2,
      0.17,
      0.2,
    ).castShadow = false;
  }
  buildSnowland();
  function buildSnowland() {
    const ground = new T.Mesh(
      new T.CircleGeometry(240, 48),
      new T.MeshStandardMaterial({ color: 0xd8f5ff, roughness: 0.9 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    snowland.add(ground);
    // Snowy hills and pine trees all the way round.
    const cone = new T.ConeGeometry(1, 1, 8);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2,
        far = 92 + (i % 3) * 9;
      toy(
        snowland,
        sphere,
        i % 2 ? 0xc3e6fb : 0xe9f8ff,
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
      for (let k = 0; k < 3; k++)
        toy(
          snowland,
          cone,
          k === 2 ? 0xf4fdff : 0x5fb7a6,
          x,
          (1.6 + k * 1.5) * size,
          z,
          (2.2 - k * 0.55) * size,
          2.6 * size,
        );
    }
    // The coaster track: two rails, a tie every metre or so, and posts down
    // to the snow wherever nothing is in the way.
    const n = 702, // a multiple of 3, so the ties meet evenly
      rails = [[], []],
      ties = [],
      posts = [],
      p = new V(),
      t = new V(),
      across = new V(),
      castle = iceCastleBlocks(),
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
    const metal = new T.MeshStandardMaterial({
        color: 0xff6fae,
        roughness: 0.4,
      }),
      wood = new T.MeshStandardMaterial({ color: 0xfffdf4, roughness: 0.6 });
    for (const points of rails) {
      const rail = new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(points, true),
          n * 2,
          0.09,
          6,
          true,
        ),
        metal,
      );
      rail.castShadow = rail.receiveShadow = true;
      snowland.add(rail);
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
      snowland.add(m);
    }
  }
  fixedCam.position.set(9, 18, 40);
  fixedCam.lookAt(0, 5, 0);
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h0 = Math.max(1, canvas.clientHeight),
      aspect = w / h0,
      h = Math.max(30, 40 / aspect);
    Object.assign(fixedCam, {
      left: (-h * aspect) / 2,
      right: (h * aspect) / 2,
      top: h / 2,
      bottom: -h / 2,
    });
    fixedCam.updateProjectionMatrix();
    fixedCam.updateMatrixWorld();
    rideCam.aspect = aspect;
    rideCam.fov = aspect > 1 ? 62 : 76;
    rideCam.updateProjectionMatrix();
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
  function unlock() {
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    } catch {}
  }
  function theme() {
    riding = sceneId === 0;
    cam = riding ? rideCam : fixedCam;
    fields.visible = !riding;
    snowland.visible = riding;
    S.fog = riding ? new T.Fog(0xe4fcff, 45, 135) : null;
    meadow.material.color.set([0xd8f5ff, 0x8ccc57, 0x96b4d2][sceneId]);
    // Cooler light on the ice.
    sun.color.set(riding ? 0xffffff : 0xffeed2);
    sky.color.set(riding ? 0xf2faff : 0xfffaff);
    sky.groundColor.set(riding ? 0xcfe6ff : 0xffecd1);
    // The castle's shadows cover the whole grounds; the others stay close in.
    const half = riding ? 48 : 27;
    Object.assign(sun.shadow.camera, {
      left: -half,
      right: half,
      top: half,
      bottom: -half,
      far: riding ? 170 : 120,
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.position.set(-18, 32, 18).multiplyScalar(riding ? 2 : 1);
    if (riding) {
      along = RIDE_START;
      speed = RIDE_SPEED;
      bank = turned = tilted = 0;
      placeRider(0);
    }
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
    if (riding) {
      // Far-off taps still throw that way, as far as the rider can reach.
      if (!p || p.distanceTo(cam.position) > REACH)
        p = ray.ray.at(REACH, new V());
    } else if (!hit && (!p || Math.abs(p.x) > 17 || Math.abs(p.z) > 11))
      p = ray.ray
        .intersectPlane(new T.Plane(new V(0, 0, 1), 0), new V())
        .clamp(new V(-14, 0, 0), new V(14, 14, 0));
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
      tick(Math.min(0.05, dt));
    },
    render() {
      r.render(S, cam);
    },
    // For testing: where the ride is (0 to 1), and how much is simulated.
    get ride() {
      return { along, speed, inWorld: joined.size, moving: moving.size };
    },
    set ride(u) {
      along = wrap(u);
      placeRider(1);
    },
    get riding() {
      return riding;
    },
    // How much the ride's view takes in from top to bottom, in radians.
    get viewAngle() {
      return T.MathUtils.degToRad(rideCam.fov);
    },
    // Look around from the ride: radians to the right and down.
    lookAround(right, down) {
      if (!riding) return;
      turned = (turned - right) % (Math.PI * 2);
      tilted -= down;
    },
    get place() {
      return sceneId;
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
