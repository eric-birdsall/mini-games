const svg = (path) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

const MUSIC_ON = svg(
  '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
);
const MUSIC_OFF = svg(
  '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="m2 2 20 20"/>',
);

const PLAY = svg('<path d="M7 4v16l13-8z" fill="currentColor"/>');
const PAUSE = svg(
  '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/>',
);
const NEXT = svg(
  '<path d="M5 4v16l11-8z" fill="currentColor"/><path d="M19 4v16"/>',
);

// main.js connects these to the menu music and the game list (see
// `connectPauseActions`). Until then the buttons still render.
let pauseHost = {
  home: () => {},
  muted: () => false,
  setMuted: () => {},
  nextTrack: () => {},
};
const musicListeners = new Set();

export const musicMuted = () => pauseHost.muted();
// Games with their own soundtrack (Comet Dash, Pop Patrol) follow the pause
// bar's music button too. Returns an unsubscribe function.
export function onMusicChange(listener) {
  musicListeners.add(listener);
  return () => musicListeners.delete(listener);
}
function showMusic(button, muted) {
  button.innerHTML = muted ? MUSIC_OFF : MUSIC_ON;
  button.setAttribute("aria-pressed", String(!muted));
  button.setAttribute("aria-label", muted ? "Music off" : "Music on");
  button.title = muted ? "Turn music on" : "Turn music off";
}
function showPlay(button, muted) {
  button.innerHTML = muted ? PLAY : PAUSE;
  button.setAttribute("aria-label", muted ? "Play music" : "Pause music");
  button.title = muted ? "Play music" : "Pause music";
}
// Refresh every pause bar's music button, and tell the games.
export function syncMusic() {
  const muted = musicMuted();
  document
    .querySelectorAll("[data-pause-music]")
    .forEach((button) => showMusic(button, muted));
  document
    .querySelectorAll("[data-music-play]")
    .forEach((button) => showPlay(button, muted));
  for (const listener of musicListeners) listener(muted);
}
export function setMusicMuted(muted) {
  pauseHost.setMuted(!!muted);
  syncMusic();
}

// Every pause bar's Home goes back to the game selector, and its music
// button toggles the music. Handled here once, so each game only closes
// its own dialog (its Home handler) and needs no other wiring.
export function connectPauseActions(host) {
  pauseHost = { ...pauseHost, ...host };
  document.addEventListener(
    "click",
    (event) => {
      const next = event.target.closest?.("[data-music-next]");
      if (next) {
        event.preventDefault();
        pauseHost.nextTrack();
        return;
      }
      const music = event.target.closest?.("[data-pause-music],[data-music-play]");
      if (music) {
        event.preventDefault();
        event.stopPropagation();
        setMusicMuted(!musicMuted());
        return;
      }
      const home = event.target.closest?.("[data-pause-home]");
      if (!home || home.disabled) return;
      const dialog = home.closest("dialog");
      if (!dialog?.open) {
        setTimeout(() => pauseHost.home());
        return;
      }
      // Wait for the game to close (and clean up) its dialog first.
      const done = () => {
        clearTimeout(timer);
        setTimeout(() => pauseHost.home());
      };
      const timer = setTimeout(
        () => dialog.removeEventListener("close", done),
        2000,
      );
      dialog.addEventListener("close", done, { once: true });
    },
    true,
  );
  syncMusic();
}

// The music on/off button, also used outside the pause bars.
export const musicButton = (muted = musicMuted(), className = "") =>
  `<button type="button"${className ? ` class="${className}"` : ""} data-pause-music aria-pressed="${!muted}" aria-label="${muted ? "Music off" : "Music on"}" title="${muted ? "Turn music on" : "Turn music off"}">${muted ? MUSIC_OFF : MUSIC_ON}</button>`;

// The home screen's bar is a music player: `player: true` swaps Home,
// Restart and Music for Play / Pause and Next Track. `className` and
// `navRow` let it style the bar and reach its buttons with the controller's
// menu navigation.
export const pauseBar = (
  game,
  { player = false, className = "", navRow = false } = {},
) => {
  const muted = musicMuted();
  const buttons = player
    ? `<button type="button" data-music-play aria-label="${muted ? "Play music" : "Pause music"}" title="${muted ? "Play music" : "Pause music"}">${muted ? PLAY : PAUSE}</button>
    <button type="button" data-music-next aria-label="Next track" title="Next track">${NEXT}</button>`
    : `<button type="button" data-pause-home aria-label="Home" title="Back to the games">${svg('<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/>')}</button>
    <button type="button" data-pause-restart aria-label="Restart" title="Restart">${svg('<path d="M3 11a9 9 0 1 1 2.6 7M3 5v6h6"/>')}</button>
    ${musicButton(muted)}`;
  return `<div class="game-pause-bar${className ? ` ${className}` : ""}">
  <div class="pause-actions"${navRow ? " data-nav-row" : ""}>
    ${buttons}
  </div>
  <span class="brand"><span class="brand-mark">M<span></span></span>MINI GAMES</span>
  <span class="game-pause-name">${game}</span>
</div>`;
};

// Standalone modes use the same card layout as the arena pause screen.
export const pauseScreen = (
  game,
  instructions,
  { showEyebrow = true } = {},
) => `
  <section class="game-pause" data-game-pause aria-label="${game} paused" hidden>
    ${pauseBar(game)}
    <div class="game-pause-card lock-card">
      ${showEyebrow ? '<div class="eyebrow">GAME ON</div>' : ""}
      <h2>Take your position.</h2>
      <p>Your game is paused.</p>
      <button type="button" class="primary" data-pause-resume>GO PLAY <span aria-hidden="true">→</span></button>
      <details><summary>VIEW HOW TO PLAY ↗</summary><p>${instructions}</p></details>
    </div>
  </section>`;

export function setPauseScreen(root, paused, focusOnResume) {
  const screen = root.querySelector("[data-game-pause]");
  screen.hidden = !paused;
  for (const child of root.children) {
    if (child !== screen) child.inert = paused;
  }
  if (paused) {
    screen.querySelector("details").open = false;
    screen.querySelector("[data-pause-resume]").focus({ preventScroll: true });
  } else {
    focusOnResume?.focus({ preventScroll: true });
  }
}

// Handle Escape before the arena's document shortcuts can cancel the
// browser's default dialog behavior. Keep cancel for native close requests.
export function bindDialogEscape(dialog, onEscape) {
  dialog.dataset.gameKeyboard = "";
  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) onEscape();
    },
    true,
  );
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    onEscape();
  });
}
