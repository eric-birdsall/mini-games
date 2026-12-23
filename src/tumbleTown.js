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
  "Ride a slow roller coaster through a toy-block world and knock it down! Pick a tool at the bottom: the baseball, the squeaky hammer or the mini tornado. It hits whatever is under the circle in the middle of the screen. Drag a finger or move the mouse to look around, and tap or click to use the tool. The helicopter button at the top swaps the coaster for a helicopter that flies itself around the town, and back again. Pick a place at the top: the ice kingdom, the candy village or the space port. The green button builds everything again. Keyboard: arrows or WASD look around, Space uses the tool, 1, 2 and 3 pick a tool, 4, 5 and 6 pick a place, R builds it again, H swaps the coaster and the helicopter, and Esc pauses and frees the mouse. On Xbox, either stick looks around, A uses the tool, X switches tools, Y swaps the coaster and the helicopter, and the pause menu picks a place.";
const ICONS = {
  "Ice kingdom":
    '<svg viewBox="0 0 64 64"><path fill="#4687db" d="M6 23H21V35H43V23H58V58H6Z"/><path fill="#77dafa" d="M22 17H42V55H22Z"/><path fill="#906def" d="M2 24L13 6 25 24M19 18L32 0 45 18M39 24L51 6 62 24"/><path fill="white" d="M26 58V47Q32 36 38 47V58M32 21L38 29 32 37 26 29"/></svg>',
  "Candy village":
    '<svg viewBox="0 0 64 64"><path fill="#d38445" d="M8 29L32 7 56 29V58H8Z"/><path d="M4 32L32 7 60 32" fill="none" stroke="#fc477c" stroke-width="10" stroke-linecap="round"/><path fill="#fff5d7" d="M24 58V43Q32 30 40 43V58"/><circle cx="32" cy="25" r="6" fill="#7be4ef"/><path d="M5 31L32 7 59 31" stroke="white" stroke-dasharray="4 7" stroke-width="5" fill="none"/></svg>',
  "Space port":
    '<svg viewBox="0 0 64 64"><path fill="#21468d" d="M8 57V15H16V57M48 57V15H56V57"/><path fill="#ffab13" d="M4 55H60V62H4ZM25 45H39L32 55Z"/><path fill="#f64854" d="M22 30V15L32 1 42 15V30L48 47 32 42 16 47Z"/><path fill="#84e4ff" d="M22 16H42V38H22Z"/><circle fill="#274684" cx="32" cy="26" r="7"/></svg>',
  Baseball:
    '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" fill="#c9bfa8"/><circle cx="31" cy="30" r="27" fill="#fffdf6"/><g fill="none" stroke="#e0243c" stroke-width="3" stroke-linecap="round"><path d="M14 10Q27 31 14 51M49 10Q36 31 49 51"/><path d="M13 19L22 16M15 26L24 25M15 35L24 36M13 43L22 46M50 19L41 16M48 26L39 25M48 35L39 36M50 43L41 46" stroke-width="2.5"/></g></svg>',
  Helicopter:
    '<svg viewBox="0 0 64 64"><path d="M4 11H60" stroke="#254486" stroke-width="5" stroke-linecap="round"/><path d="M31 11V22" stroke="#254486" stroke-width="5"/><path fill="#f4484a" d="M36 32L58 28V22H63V38L40 43Z"/><path fill="#f4484a" d="M24 19H33Q44 21 44 34T31 48H18Q4 46 4 37Q8 20 24 19Z"/><path fill="#84e4ff" d="M23 25V37H9Q12 26 23 25Z"/><path d="M15 48L13 56M33 48L35 56M6 57H44" fill="none" stroke="#254486" stroke-width="4.5" stroke-linecap="round"/></svg>',
  "Roller coaster":
    '<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round"><path d="M3 54Q17 54 24 34T44 14Q56 14 61 32" stroke="#ff5a9e" stroke-width="6"/><path d="M24 36V60M40 17V60M55 22V60" stroke="#254486" stroke-width="4"/><g transform="rotate(-62 21 36)"><rect x="10" y="21" width="24" height="13" rx="5" fill="#ffb622"/><circle cx="16" cy="19" r="4.5" fill="#498df4"/><circle cx="27" cy="19" r="4.5" fill="#26bda1"/></g></svg>',
  "Squeaky hammer":
    '<svg viewBox="0 0 64 64"><g transform="rotate(32 32 32)"><rect x="25" y="17" width="14" height="45" rx="6" fill="#834cc9"/><rect x="8" y="6" width="48" height="24" rx="6" fill="#ffaf16"/><rect x="4" y="3" width="12" height="30" rx="5" fill="#fa555d"/><rect x="48" y="3" width="12" height="30" rx="5" fill="#fa555d"/><path d="M20 12H43" stroke="#ffe994" stroke-width="5"/></g></svg>',
  "Mini tornado":
    '<svg viewBox="0 0 64 64" stroke-linecap="round" fill="none"><path d="M7 15C9 2 63 2 58 16S1 26 13 16Q27 10 43 15M14 31Q39 34 51 26M22 40Q35 43 45 36M27 50Q36 51 39 46M31 57L26 60" stroke="#5082ea" stroke-width="6"/><path d="M16 27L49 23M23 37L43 34M29 46L39 44" stroke="#62d6ef" stroke-width="4"/></svg>',
  "Build it again":
    '<svg viewBox="0 0 64 64"><path d="M13 22A22 22 0 1 1 11 40" fill="none" stroke="white" stroke-width="8" stroke-linecap="round"/><path d="M3 6L4 31 29 28" fill="white"/></svg>',
};
// Looking around: arrows, WASD (the left stick) or I J K L (the right stick).
const LOOK_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyI: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyK: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyJ: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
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
  entry.innerHTML = `<span class="map-thumb"><img src="${preview}" alt="A blue roller-coaster track into a toy-block candy village, with a baseball knocking the gate apart" draggable="false"></span><strong>${TITLE}</strong><small>Knock down toy-block towns with a baseball, a squeaky hammer or a mini tornado.</small>`;
  games.append(entry);
  entry.onclick = () => open();
}

// `key` shows a keycap on the button: the number that picks it.
const iconButton = (label, attr, i, pressed, key = "") =>
  `<button type="button" ${attr}="${i}" aria-label="${label}" title="${label}" aria-pressed="${pressed}">${ICONS[label]}${key && `<kbd aria-hidden="true">${key}</kbd>`}</button>`;

function open() {
  document.exitPointerLock?.();
  const dialog = document.createElement("dialog");
  dialog.className = "tumble-town";
  dialog.setAttribute("aria-label", TITLE);
  dialog.innerHTML = `
    <canvas tabindex="-1" aria-label="Drag to look around, tap to play"></canvas>
    <div class="tt-aim" data-aim hidden aria-hidden="true"></div>
    <button type="button" class="tt-pause" data-pause aria-label="Pause" title="Pause">Ⅱ<kbd aria-hidden="true">Esc</kbd></button>
    <section class="tt-places" aria-label="Choose a place">
      ${PLACES.map((p, i) => iconButton(p, "data-place", i, i === 0, i + 4)).join("")}
      <button type="button" class="tt-ride" data-ride></button>
    </section>
    <nav class="tt-tools" aria-label="Choose a tool">
      ${TOOLS.map((t, i) => iconButton(t, "data-tool", i, i === 0, i + 1)).join("")}
      <button type="button" class="tt-again" data-again aria-label="Build it again" title="Build it again">${ICONS["Build it again"]}<kbd aria-hidden="true">R</kbd></button>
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
  picker.insertAdjacentHTML(
    "beforeend",
    '<button type="button" class="tt-ride" data-pause-ride></button>',
  );
  card.querySelector("details").before(picker);

  const get = (key) => dialog.querySelector(`[data-${key}]`);
  const all = (key) => [...dialog.querySelectorAll(`[data-${key}]`)];
  const canvas = dialog.querySelector("canvas");
  const aimDot = get("aim");
  const scene = createTumbleTownScene(canvas);

  let state = "playing"; // playing | paused
  let frame;
  let previous = performance.now();
  const looking = new Set();
  const fingers = new Map(); // fingers down, and if they've dragged
  let mouse = null; // where a free mouse last was, while it's over the game
  let lockLost = 0; // when Escape last let go of the mouse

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
    // The ride button shows the one you'd swap to.
    const other = scene.flying ? "Roller coaster" : "Helicopter";
    for (const b of [get("ride"), get("pause-ride")]) {
      b.innerHTML = `${ICONS[other]}${b.dataset.ride === undefined ? "" : '<kbd aria-hidden="true">H</kbd>'}`;
      b.title = `Switch to the ${other.toLowerCase()}`;
      b.setAttribute("aria-label", b.title);
    }
  }
  const swapRide = () => {
    scene.setFlying(!scene.flying);
    fingers.clear();
    showPicks();
  };
  const setPlace = (i) => {
    scene.setPlace(i);
    fingers.clear();
    showPicks();
  };
  const setTool = (i) => {
    scene.setTool(i);
    showPicks();
  };
  // The crosshair is always in the middle: the view turns instead.
  const showAim = () => (aimDot.hidden = state !== "playing");
  function useAtAim() {
    const box = canvas.getBoundingClientRect();
    scene.tap(box.left + box.width / 2, box.top + box.height / 2);
  }

  // With a mouse, the cursor is locked to the crosshair while playing, so the
  // two can't drift apart. The browser refuses for a second or so after Escape,
  // hence the one retry; until it works the hidden cursor still looks around.
  const locked = () => document.pointerLockElement === canvas;
  function lockMouse(retry = true) {
    if (state !== "playing" || locked() || !dialog.open) return;
    if (!matchMedia("(any-hover: hover) and (any-pointer: fine)").matches)
      return;
    const again = () => retry && setTimeout(() => lockMouse(false), 1400);
    try {
      canvas.requestPointerLock?.()?.catch?.(again);
    } catch {}
  }
  // Caught at the window, so the arena's own mouse-lock code (src/main.js)
  // doesn't take these for its own.
  const onLockError = (event) => event.stopPropagation();
  function onLockChange(event) {
    event.stopPropagation();
    mouse = null;
    if (locked()) {
      if (state !== "playing") document.exitPointerLock();
    } else if (state === "playing") {
      lockLost = performance.now();
      pause();
    }
  }

  function tick(now) {
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    if (state === "playing") {
      let lx = 0;
      let ly = 0;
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
    showAim();
    scene.unlock();
    lockMouse();
  }
  function pause() {
    if (state !== "playing") return;
    state = "paused";
    looking.clear();
    fingers.clear();
    mouse = null;
    showAim();
    scene.hush();
    if (locked()) document.exitPointerLock();
    setPauseScreen(dialog, true);
  }

  dialog.padPlaying = () => state === "playing";
  // X switches tools with T, because R builds everything again.
  // Y swaps the coaster and the helicopter.
  dialog.padKeys = { pump: ["t", "KeyT"], y: ["h", "KeyH"] };
  for (const b of all("place")) b.onclick = () => setPlace(+b.dataset.place);
  for (const b of all("pause-place"))
    b.onclick = () => {
      setPlace(+b.dataset.pausePlace);
      resume();
    };
  for (const b of all("tool")) b.onclick = () => setTool(+b.dataset.tool);
  get("ride").onclick = swapRide;
  get("pause-ride").onclick = () => {
    swapRide();
    resume();
  };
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
    // The Escape that let go of the mouse has already paused.
    else if (performance.now() - lockLost > 300) resume();
  });

  // The tool and rebuild buttons are for fingers; a mouse player uses the keys
  // on them. A mouse press there counts as one on the game behind.
  const tools = dialog.querySelector(".tt-tools");
  let mouseDown = false;
  tools.addEventListener("pointerdown", (event) => {
    mouseDown = event.pointerType === "mouse";
    if (!mouseDown || event.button !== 0 || state !== "playing") return;
    lockMouse();
    useAtAim();
  });
  // Keep the keyboard on the game, too.
  tools.addEventListener("mousedown", (event) => {
    if (mouseDown) event.preventDefault();
  });
  tools.addEventListener(
    "click",
    (event) => {
      // Enter on a focused button and scripts have no `detail`.
      if (mouseDown && event.detail) event.stopPropagation();
    },
    true,
  );

  // After a click on a button, hand the keyboard back to the game, so Space
  // uses the tool instead of pressing that button again. (Keyboard presses
  // have no `detail`, so tabbing through the buttons still works.)
  dialog.addEventListener("click", (event) => {
    if (state === "playing" && event.detail && event.target.closest("button"))
      canvas.focus();
  });

  dialog.addEventListener("keydown", (event) => {
    if (state !== "playing") return;
    if (LOOK_KEYS[event.code]) {
      event.preventDefault();
      event.stopPropagation();
      looking.add(event.code);
    } else if (event.code === "Space" || event.code === "Enter") {
      if (event.target.closest?.("button")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) useAtAim();
    } else if (event.code === "KeyT") {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) setTool((scene.tool + 1) % TOOLS.length);
    } else if (/^(Digit|Numpad)[1-3]$/.test(event.code)) {
      setTool(+event.code.slice(-1) - 1);
    } else if (/^(Digit|Numpad)[4-6]$/.test(event.code)) {
      if (!event.repeat) setPlace(+event.code.slice(-1) - 4);
    } else if (event.code === "KeyR") {
      if (!event.repeat) scene.rebuild();
    } else if (event.code === "KeyH") {
      if (!event.repeat) swapRide();
    }
  });
  dialog.addEventListener("keyup", (event) => {
    looking.delete(event.code);
  });

  // Moving the mouse looks around.
  dialog.addEventListener("pointermove", (event) => {
    if (state !== "playing" || event.pointerType !== "mouse") return;
    const scale = MOUSE_LOOK / canvas.clientWidth;
    if (locked()) {
      scene.lookAround(event.movementX * scale, event.movementY * scale);
      return;
    }
    if (mouse) {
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
    if (event.pointerType === "mouse") {
      lockMouse();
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
  window.addEventListener("pointerlockchange", onLockChange, true);
  window.addEventListener("pointerlockerror", onLockError, true);
  dialog.addEventListener(
    "close",
    () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pointerlockchange", onLockChange, true);
      window.removeEventListener("pointerlockerror", onLockError, true);
      if (locked()) document.exitPointerLock();
      scene.dispose();
      dialog.remove();
      document.querySelector("#deploy")?.focus();
    },
    { once: true },
  );

  showPicks();
  dialog.showModal();
  showAim();
  scene.resize();
  canvas.focus({ preventScroll: true });
  lockMouse();
  frame = requestAnimationFrame(tick);
}
