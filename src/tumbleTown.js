import preview from "./assets/modes/tumble-town.jpg";
import {
  bindDialogEscape,
  pauseScreen,
  setPauseScreen,
} from "./pauseActions.js";
import { PLACES, TOOLS, createTumbleTownScene } from "./tumbleTownScene.js";
import "./tumbleTown.css";

const TITLE = "Tumble Town";
const HOW_TO =
  "Knock down the toy-block buildings! Pick a tool at the bottom: the bouncy ball, the squeaky hammer or the mini tornado. Then tap or click a building to use it. In the ice kingdom the tool hits whatever is under the circle in the middle. Pick a place at the top: the ice kingdom, where you ride a slow roller coaster through the castle and move the mouse or drag a finger to look around, the candy village or the space port. The green button builds everything again. Keyboard: arrows or WASD aim, Space uses the tool, R switches tools. On Xbox, either stick looks around on the ride and the left stick aims elsewhere, A uses the tool, X switches tools, and the pause menu picks a place.";
const ICONS = {
  "Ice kingdom":
    '<svg viewBox="0 0 64 64"><path fill="#4687db" d="M6 23H21V35H43V23H58V58H6Z"/><path fill="#77dafa" d="M22 17H42V55H22Z"/><path fill="#906def" d="M2 24L13 6 25 24M19 18L32 0 45 18M39 24L51 6 62 24"/><path fill="white" d="M26 58V47Q32 36 38 47V58M32 21L38 29 32 37 26 29"/></svg>',
  "Candy village":
    '<svg viewBox="0 0 64 64"><path fill="#d38445" d="M8 29L32 7 56 29V58H8Z"/><path d="M4 32L32 7 60 32" fill="none" stroke="#fc477c" stroke-width="10" stroke-linecap="round"/><path fill="#fff5d7" d="M24 58V43Q32 30 40 43V58"/><circle cx="32" cy="25" r="6" fill="#7be4ef"/><path d="M5 31L32 7 59 31" stroke="white" stroke-dasharray="4 7" stroke-width="5" fill="none"/></svg>',
  "Space port":
    '<svg viewBox="0 0 64 64"><path fill="#21468d" d="M8 57V15H16V57M48 57V15H56V57"/><path fill="#ffab13" d="M4 55H60V62H4ZM25 45H39L32 55Z"/><path fill="#f64854" d="M22 30V15L32 1 42 15V30L48 47 32 42 16 47Z"/><path fill="#84e4ff" d="M22 16H42V38H22Z"/><circle fill="#274684" cx="32" cy="26" r="7"/></svg>',
  "Bouncy ball":
    '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#e33054"/><circle cx="30" cy="28" r="25" fill="#ff5946"/><path d="M5 22Q28 48 59 21Q62 27 60 32Q28 58 3 32" fill="#fff8dc"/><ellipse cx="21" cy="16" rx="8" ry="4" transform="rotate(-35 21 16)" fill="white"/></svg>',
  "Squeaky hammer":
    '<svg viewBox="0 0 64 64"><g transform="rotate(32 32 32)"><rect x="25" y="17" width="14" height="45" rx="6" fill="#834cc9"/><rect x="8" y="6" width="48" height="24" rx="6" fill="#ffaf16"/><rect x="4" y="3" width="12" height="30" rx="5" fill="#fa555d"/><rect x="48" y="3" width="12" height="30" rx="5" fill="#fa555d"/><path d="M20 12H43" stroke="#ffe994" stroke-width="5"/></g></svg>',
  "Mini tornado":
    '<svg viewBox="0 0 64 64" stroke-linecap="round" fill="none"><path d="M7 15C9 2 63 2 58 16S1 26 13 16Q27 10 43 15M14 31Q39 34 51 26M22 40Q35 43 45 36M27 50Q36 51 39 46M31 57L26 60" stroke="#5082ea" stroke-width="6"/><path d="M16 27L49 23M23 37L43 34M29 46L39 44" stroke="#62d6ef" stroke-width="4"/></svg>',
  "Build it again":
    '<svg viewBox="0 0 64 64"><path d="M13 22A22 22 0 1 1 11 40" fill="none" stroke="white" stroke-width="8" stroke-linecap="round"/><path d="M3 6L4 31 29 28" fill="white"/></svg>',
};
// Crosshair speed in screen heights per second (keyboard and controller).
const AIM_SPEED = 0.75;
const AIM_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};
// Looking around on the ice kingdom's ride: I J K L or the right stick (the
// aiming keys and left stick do the same there).
const LOOK_KEYS = {
  KeyI: [0, -1],
  KeyK: [0, 1],
  KeyJ: [-1, 0],
  KeyL: [1, 0],
};
const LOOK_SPEED = 1.6; // radians per second (keys, stick, screen edges)
const MOUSE_LOOK = 2.2; // radians for a mouse move the width of the screen
const TAP_SLOP = 12; // a finger that moves less than this (px) is a tap
const EDGE = 0.03; // resting the mouse this close to an edge keeps turning

export function installTumbleTown() {
  const games = document.querySelector('.choice-row[aria-label="Game"]');
  if (!games) return;
  const entry = document.createElement("button");
  entry.className = "choice";
  entry.dataset.game = "tumbletown";
  entry.setAttribute("aria-pressed", "false");
  entry.innerHTML = `<span class="map-thumb"><img src="${preview}" alt="A pink roller-coaster track into a toy-block ice castle, with a bouncy ball flying at it" draggable="false"></span><strong>${TITLE}</strong><small>Knock down toy-block towns with a bouncy ball, a squeaky hammer or a mini tornado.</small>`;
  games.append(entry);
  entry.onclick = () => open();
}

const iconButton = (label, attr, i, pressed) =>
  `<button type="button" ${attr}="${i}" aria-label="${label}" title="${label}" aria-pressed="${pressed}">${ICONS[label]}</button>`;

function open() {
  document.exitPointerLock?.();
  const dialog = document.createElement("dialog");
  dialog.className = "tumble-town";
  dialog.setAttribute("aria-label", TITLE);
  dialog.innerHTML = `
    <canvas tabindex="-1" aria-label="Tap the buildings to play"></canvas>
    <div class="tt-aim" data-aim hidden aria-hidden="true"></div>
    <button type="button" class="tt-pause" data-pause aria-label="Pause" title="Pause">Ⅱ</button>
    <section class="tt-places" aria-label="Choose a place">
      ${PLACES.map((p, i) => iconButton(p, "data-place", i, i === 0)).join("")}
    </section>
    <nav class="tt-tools" aria-label="Choose a tool">
      ${TOOLS.map((t, i) => iconButton(t, "data-tool", i, i === 0)).join("")}
      <button type="button" class="tt-again" data-again aria-label="Build it again" title="Build it again">${ICONS["Build it again"]}</button>
    </nav>
    ${pauseScreen(TITLE, HOW_TO)}`;
  document.body.append(dialog);
  // The pause card also picks a place, so a controller can reach them.
  const card = dialog.querySelector(".game-pause-card");
  const picker = document.createElement("div");
  picker.className = "tt-pause-places";
  picker.innerHTML = PLACES.map((p, i) =>
    iconButton(p, "data-pause-place", i, i === 0),
  ).join("");
  card.querySelector("details").before(picker);

  const get = (key) => dialog.querySelector(`[data-${key}]`);
  const all = (key) => [...dialog.querySelectorAll(`[data-${key}]`)];
  const canvas = dialog.querySelector("canvas");
  const aimDot = get("aim");
  const scene = createTumbleTownScene(canvas);

  let state = "playing"; // playing | paused
  let frame;
  let previous = performance.now();
  const held = new Set();
  const looking = new Set();
  const fingers = new Map(); // on the ride: fingers down, and if they've dragged
  let mouse = null; // where the mouse last was, while it's over the game
  const aim = { x: 0.5, y: 0.45, shown: false };

  function showPicks() {
    for (const b of all("place"))
      b.setAttribute("aria-pressed", String(+b.dataset.place === scene.place));
    for (const b of all("pause-place"))
      b.setAttribute(
        "aria-pressed",
        String(+b.dataset.pausePlace === scene.place),
      );
    for (const b of all("tool"))
      b.setAttribute("aria-pressed", String(+b.dataset.tool === scene.tool));
  }
  const setPlace = (i) => {
    scene.setPlace(i);
    fingers.clear();
    aim.shown = false;
    dialog.classList.toggle("tt-riding", scene.riding);
    placeAim();
    showPicks();
  };
  const setTool = (i) => {
    scene.setTool(i);
    showPicks();
  };
  // On the ride the crosshair stays in the middle and the view turns; in the
  // other places the view stays put and the crosshair moves.
  function placeAim() {
    const { riding } = scene;
    aimDot.hidden = !(riding || aim.shown) || state !== "playing";
    aimDot.style.left = riding ? "50%" : `${aim.x * 100}%`;
    aimDot.style.top = riding ? "50%" : `${aim.y * 100}%`;
  }
  function useAtAim() {
    const box = canvas.getBoundingClientRect();
    if (scene.riding) {
      scene.tap(box.left + box.width / 2, box.top + box.height / 2);
      return;
    }
    aim.shown = true;
    placeAim();
    scene.tap(box.left + aim.x * box.width, box.top + aim.y * box.height);
  }

  function tick(now) {
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    if (state === "playing") {
      let dx = 0;
      let dy = 0;
      for (const code of held) {
        dx += AIM_KEYS[code][0];
        dy += AIM_KEYS[code][1];
      }
      if ((dx || dy) && !scene.riding) {
        const box = canvas.getBoundingClientRect();
        const step = AIM_SPEED * dt;
        aim.x = Math.min(
          0.98,
          Math.max(0.02, aim.x + (dx * step * box.height) / box.width),
        );
        aim.y = Math.min(0.95, Math.max(0.05, aim.y + dy * step));
        aim.shown = true;
        placeAim();
      }
      let lx = scene.riding ? dx : 0;
      let ly = scene.riding ? dy : 0;
      for (const code of looking) {
        lx += LOOK_KEYS[code][0];
        ly += LOOK_KEYS[code][1];
      }
      if (mouse && !mouse.onButton) {
        const box = canvas.getBoundingClientRect();
        const mx = (mouse.x - box.left) / box.width;
        const my = (mouse.y - box.top) / box.height;
        lx += +(mx > 1 - EDGE) - +(mx < EDGE);
        ly += +(my > 1 - EDGE) - +(my < EDGE);
      }
      if (lx || ly)
        scene.lookAround(
          Math.sign(lx) * LOOK_SPEED * dt,
          Math.sign(ly) * LOOK_SPEED * 0.7 * dt,
        );
      scene.step(dt);
    }
    scene.render();
    frame = requestAnimationFrame(tick);
  }

  function resume() {
    state = "playing";
    previous = performance.now();
    setPauseScreen(dialog, false, canvas);
    placeAim();
  }
  function pause() {
    if (state !== "playing") return;
    state = "paused";
    held.clear();
    looking.clear();
    fingers.clear();
    mouse = null;
    placeAim();
    setPauseScreen(dialog, true);
  }

  dialog.padPlaying = () => state === "playing";
  for (const b of all("place")) b.onclick = () => setPlace(+b.dataset.place);
  for (const b of all("pause-place"))
    b.onclick = () => {
      setPlace(+b.dataset.pausePlace);
      resume();
    };
  for (const b of all("tool")) b.onclick = () => setTool(+b.dataset.tool);
  get("again").onclick = () => scene.rebuild();
  get("pause").onclick = pause;
  get("pause-home").onclick = () => dialog.close();
  get("pause-resume").onclick = resume;
  get("pause-restart").onclick = () => {
    scene.rebuild();
    resume();
  };
  bindDialogEscape(dialog, () => {
    if (state === "playing") pause();
    else resume();
  });

  dialog.addEventListener("keydown", (event) => {
    if (state !== "playing") return;
    if (AIM_KEYS[event.code]) {
      event.preventDefault();
      event.stopPropagation();
      held.add(event.code);
    } else if (LOOK_KEYS[event.code]) {
      event.preventDefault();
      event.stopPropagation();
      looking.add(event.code);
    } else if (event.code === "Space" || event.code === "Enter") {
      if (event.target.closest?.("button")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) useAtAim();
    } else if (event.code === "KeyR") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) setTool((scene.tool + 1) % TOOLS.length);
    } else if (/^Digit[1-3]$/.test(event.code)) {
      setTool(+event.code.slice(5) - 1);
    }
  });
  dialog.addEventListener("keyup", (event) => {
    held.delete(event.code);
    looking.delete(event.code);
  });

  // Moving the mouse looks around. The cursor stays free, so it can still
  // reach the buttons.
  dialog.addEventListener("pointermove", (event) => {
    if (state !== "playing" || event.pointerType !== "mouse") return;
    if (mouse) {
      const scale = MOUSE_LOOK / canvas.clientWidth;
      scene.lookAround(
        (event.clientX - mouse.x) * scale,
        (event.clientY - mouse.y) * scale,
      );
    }
    mouse = {
      x: event.clientX,
      y: event.clientY,
      onButton: !!event.target.closest?.("button"),
    };
  });
  dialog.addEventListener("pointerleave", () => (mouse = null));

  canvas.addEventListener("pointerdown", (event) => {
    if (state !== "playing" || event.button !== 0) return;
    if (scene.riding) {
      if (event.pointerType === "mouse") {
        useAtAim();
        return;
      }
      // A finger might be about to drag, so a tap counts when it lifts.
      fingers.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
        dragging: false,
      });
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {}
      return;
    }
    if (!event.isPrimary) return;
    aim.shown = false;
    placeAim();
    scene.tap(event.clientX, event.clientY);
  });

  // Dragging a finger pulls the view along with it.
  canvas.addEventListener("pointermove", (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger || state !== "playing") return;
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    if (!finger.dragging && Math.hypot(dx, dy) < TAP_SLOP) return;
    finger.dragging = true;
    finger.x = event.clientX;
    finger.y = event.clientY;
    const scale = scene.viewAngle / canvas.clientHeight;
    scene.lookAround(-dx * scale, -dy * scale);
  });
  canvas.addEventListener("pointerup", (event) => {
    const finger = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    if (finger && !finger.dragging && state === "playing") {
      scene.unlock();
      useAtAim();
    }
  });
  canvas.addEventListener("pointercancel", (event) =>
    fingers.delete(event.pointerId),
  );

  const onResize = () => scene.resize();
  window.addEventListener("resize", onResize);
  window.addEventListener("blur", pause);
  dialog.addEventListener(
    "close",
    () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", pause);
      scene.dispose();
      dialog.remove();
      document.querySelector("#deploy")?.focus();
    },
    { once: true },
  );

  dialog.showModal();
  dialog.classList.toggle("tt-riding", scene.riding);
  placeAim();
  scene.resize();
  canvas.focus({ preventScroll: true });
  frame = requestAnimationFrame(tick);
}
