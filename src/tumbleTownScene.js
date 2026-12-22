// Tumble Town: knock down toy-block buildings with a bouncy ball, a squeaky
// hammer or a mini tornado. Three places: an ice kingdom, a candy village and
// a space port. Moved here from Wreck and Relax's Kids Mode.
import * as T from "three";
import * as C from "cannon-es";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const PLACES = ["Ice kingdom", "Candy village", "Space port"];
export const TOOLS = ["Bouncy ball", "Squeaky hammer", "Mini tornado"];

export function createTumbleTownScene(canvas) {
  const V = T.Vector3,
    S = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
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
  const brick = new T.InstancedMesh(
    rounded,
    new T.MeshStandardMaterial(),
    1600,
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
    world.addBody(b);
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
  // ---- Ice kingdom: a walled courtyard with six towers, a two-tier keep and two ice houses.
  function iceKingdom() {
    const white = 0xf4fdff;
    const tower = (cx, cz, height, shift) => {
      for (let y = 0; y < height; y++)
        for (let dx of [-0.5, 0.5])
          for (let dz of [-0.5, 0.5]) {
            let b = add(cx + dx, y, cz + dz, ice[(y + shift) % 7]);
            if (y === height - 1)
              toy(
                detail(b),
                crystal,
                dx === dz ? 0xb6faff : 0x8fa7ff,
                0,
                1.2,
                0,
                1,
              );
          }
    };
    for (let [cx, cz, h, k] of [
      [-12.5, -7.5, 12, 2],
      [12.5, -7.5, 12, 5],
      [-12.5, 7.5, 10, 0],
      [12.5, 7.5, 10, 3],
      [-3.5, 8.5, 8, 1],
      [3.5, 8.5, 8, 4],
    ])
      tower(cx, cz, h, k);
    // Curtain walls with battlements and an arched gate.
    for (let x = -13; x <= 13; x++)
      for (let z = -8; z <= 8; z++) {
        let rim = Math.abs(x) === 13 || Math.abs(z) === 8;
        if (
          !rim ||
          (Math.abs(x) >= 12 && Math.abs(z) >= 7) ||
          (z === 8 && Math.abs(x) >= 3 && Math.abs(x) <= 4)
        )
          continue;
        for (let y = 0; y < 6; y++) {
          if (z === 8 && Math.abs(x) <= 2 && y === 3) continue;
          if (z === 8 && Math.abs(x) <= 1 && y < 3) continue;
          if (y === 5 && (x + z) % 2) continue;
          add(
            x,
            y,
            z,
            z === 8 && Math.abs(x) <= 2 && y > 3
              ? white
              : ice[(y + Math.floor((x + z + 20) / 3)) % 7],
          );
        }
      }
    add(0, 3, 8, white, 5);
    // The keep: a hollow hall, a roof, an upper tower and a spire.
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
        for (let y = 0; y < 7; y++) {
          if (
            (dz === 2 && !dx && y < 2) ||
            (dz === 2 && Math.abs(dx) <= 1 && y === 2)
          )
            continue;
          let window = dz === 2 && Math.abs(dx) === 1 && (y === 3 || y === 4);
          add(dx, y, dz - 2, window ? 0x459ace : ice[(y + 3) % 7]);
        }
      }
    add(0, 2, 0, white, 3);
    for (let k = -2; k <= 2; k++) add(0, 7, k - 2, white, 5);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        if (dx || dz)
          for (let y = 8; y < 11; y++)
            add(dx, y, dz - 2, ice[(y + dx + dz + 7) % 7]);
    for (let k = -1; k <= 1; k++) add(0, 11, k - 2, white, 3);
    for (let y = 12; y < 14; y++) {
      let b = add(0, y, -2, y % 2 ? 0xbbadff : 0x77daff);
      if (y === 13) toy(detail(b), crystal, 0xb6faff, 0, 1.4, 0, 1.3);
    }
    // Two little ice houses in the courtyard.
    for (let cx of [-8, 8]) {
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++)
          if (dx || dz)
            for (let y = 0; y < 3; y++) {
              if (dz === 1 && ((!dx && y < 2) || y === 2)) continue;
              add(cx + dx, y, 1 + dz, ice[(y + dx + 5) % 7]);
            }
      add(cx, 2, 2, white, 3);
      for (let k = -1; k <= 1; k++) add(cx, 3, 1 + k, white, 3);
      toy(detail(add(cx, 4, 1, 0x87eef6)), gem, 0xbbadff, 0, 0.95, 0, 1.1);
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
    world = new C.World({ gravity: new C.Vec3(0, -18, 0), allowSleep: true });
    world.solver.iterations = 7;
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
    if (sceneId === 1) candyVillage();
    else if (sceneId === 2) spacePort();
    else iceKingdom();
    brick.count = blocks.length;
    brick.instanceColor.needsUpdate = true;
    sync();
  }
  function sync() {
    blocks.forEach((b, i) => {
      transform.position.copy(b.position);
      transform.quaternion.copy(b.quaternion);
      transform.scale.set(b.width, 0.999, 0.999);
      transform.updateMatrix();
      brick.setMatrixAt(i, transform.matrix);
    });
    brick.instanceMatrix.needsUpdate = true;
    brick.boundingSphere = null;
    for (let o of flags) {
      o.position.copy(o.block.position);
      o.quaternion.copy(o.block.quaternion);
    }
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
        b.wakeUp();
  }
  const mallet = new T.Group(),
    wind = new T.Group();
  S.add(mallet, wind);
  mallet.scale.setScalar(1.3);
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
  function use(p, dir) {
    if (tool === 0) {
      let start = p.clone().addScaledVector(dir, -8);
      let o = toy(S, sphere, 0xff3744, ...start.toArray(), 1.15);
      toy(o, stripe, 0xfff7cf, 0, 0, 0, 1);
      let b = (o.body = new C.Body({
        mass: 11,
        shape: new C.Sphere(1.15),
        position: new C.Vec3(...start.toArray()),
        material: rubber,
      }));
      b.velocity.set(dir.x * 25, dir.y * 25 + 2.9, dir.z * 25);
      b.angularVelocity.set(4, 2, 0);
      world.addBody(b);
      b.addEventListener("collide", (e) => {
        if (Math.abs(e.contact.getImpactVelocityAlongNormal()) > 3) {
          wake(b.position, 2.6);
          if (!o.burst && e.body !== world.bodies[0]) {
            o.burst = true;
            for (let q of blocks)
              if (q.position.distanceTo(b.position) < 3.1) {
                q.wakeUp();
                q.velocity.set(
                  dir.x * 9 + (q.position.x - b.position.x) * 3,
                  5,
                  dir.z * 7,
                );
              }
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
      hammer = { p, t: 0 };
      mallet.visible = true;
    } else {
      storm = { p, t: 0 };
      wind.visible = true;
      wind.position.copy(p);
      wind.position.y = Math.max(0, p.y - 1.7);
      tone(210, 660, 0.65);
    }
  }
  function tick(dt) {
    if (hammer) {
      let { p } = hammer,
        t = (hammer.t += dt);
      mallet.position.copy(p);
      mallet.position.y += 0.8 + Math.pow((t - 0.24) * 8, 2);
      mallet.rotation.z = (t - 0.24) * 1.4;
      if (t >= 0.24 && !hammer.hit) {
        hammer.hit = true;
        wake(p, 4.3);
        tone(950, 340, 0.21);
        for (let b of blocks) {
          let v = new V().copy(b.position).sub(p);
          if (v.length() < 3.2) {
            b.wakeUp();
            b.velocity.set(
              v.x * 5 + Math.random() - 0.5,
              v.y < -0.55 ? -5 : 5,
              v.z * 5 - 5,
            );
            b.angularVelocity.set(2, 3, 4);
          }
        }
      }
      if (t > 0.57) {
        hammer = null;
        mallet.visible = false;
      }
    }
    if (storm) {
      let { p } = storm,
        t = (storm.t += dt);
      wind.rotation.y += dt * 8;
      wind.scale.setScalar(1.3 * Math.min(1, t * 6, (3 - t) * 6));
      for (let b of blocks) {
        let x = b.position.x - p.x,
          z = b.position.z - p.z,
          r = Math.hypot(x, z);
        if (
          r < 4.8 &&
          b.position.y < wind.position.y + 8 &&
          b.position.y > wind.position.y - 2
        ) {
          b.wakeUp();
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
    world.step(1 / 60, dt, 3);
    sync();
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
  S.add(sun, new T.HemisphereLight(0xfffaff, 0xffecd1, 1.9));
  const meadow = toy(S, rounded, 0x8ccc57, 0, -0.22, 4, 130, 0.42, 60);
  meadow.castShadow = false;
  for (let i = -7; i <= 7; i++) {
    toy(
      S,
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
        S,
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
  toy(S, sphere, 0xffda4f, -17, 9, -28, 2).castShadow = false;
  for (let i = 0; i < 140; i++) {
    let a = i * 2.4,
      x = Math.sin(a) * (19 + (i % 9)),
      z = Math.cos(a) * 14 + 4;
    if (Math.abs(x) < 17 && z < 11) continue;
    toy(
      S,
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
  cam.position.set(9, 18, 40);
  cam.lookAt(0, 5, 0);
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h0 = Math.max(1, canvas.clientHeight),
      aspect = w / h0,
      h = Math.max(30, 40 / aspect);
    Object.assign(cam, {
      left: (-h * aspect) / 2,
      right: (h * aspect) / 2,
      top: h / 2,
      bottom: -h / 2,
    });
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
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
    meadow.material.color.set([0xd8f5ff, 0x8ccc57, 0x96b4d2][sceneId]);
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
    if (!hit && (!p || Math.abs(p.x) > 17 || Math.abs(p.z) > 11))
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
    get place() {
      return sceneId;
    },
    get tool() {
      return tool;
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
