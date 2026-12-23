import "./refreshGuard.css";
import { bindDialogEscape } from "./pauseActions.js";
import { nearest } from "./padBridge.js";
import { GROWN_UP_CODE } from "./released.js";

const ARROWS = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

// Refresh deletes the offline copy, so without internet the game is gone
// until it can be downloaded again. Warn, then ask for the grown-ups' code;
// `onConfirm` runs only after the right code.
export function openRefreshGuard(onConfirm) {
  if (document.querySelector("#refresh-guard")) return;
  const opener = document.activeElement;
  const dialog = document.createElement("dialog");
  dialog.id = "refresh-guard";
  dialog.setAttribute("aria-labelledby", "refresh-guard-title");
  dialog.setAttribute("aria-describedby", "refresh-guard-warning");
  // Cancel comes first so the controller's Menu button cancels (the bridge
  // presses a screen's first button); the grid puts it at the bottom left.
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]
    .map((n) => `<button type="button" data-digit="${n}">${n}</button>`)
    .join("");
  dialog.innerHTML = `<div class="guard-box"><div class="guard-text"><h2 id="refresh-guard-title">Stop! Are you on a plane?</h2><p id="refresh-guard-warning">Do <b>NOT</b> refresh on a plane or without internet. It deletes the downloaded games, and they <b>won't work</b> until you're back online.</p></div><div class="guard-code"><p>Have internet? Enter the grown-ups code to refresh.</p><div class="guard-dots" role="status" aria-label="Code">${"<span></span>".repeat(GROWN_UP_CODE.length)}</div><div class="guard-digits"><button type="button" class="small" data-cancel>Cancel</button>${digits}<button type="button" class="small" data-erase aria-label="Delete">⌫</button></div></div></div>`;
  document.body.append(dialog);

  const row = dialog.querySelector(".guard-dots");
  let typed = "",
    checking = false;
  const show = () => {
    [...row.children].forEach((dot, i) =>
      dot.classList.toggle("on", i < typed.length),
    );
  };
  const close = () => {
    dialog.close();
    dialog.remove();
    opener?.focus?.({ preventScroll: true });
  };
  const erase = () => {
    if (checking) return;
    typed = typed.slice(0, -1);
    show();
  };
  const press = (digit) => {
    if (checking) return;
    typed += digit;
    show();
    if (typed.length < GROWN_UP_CODE.length) return;
    if (typed === GROWN_UP_CODE) {
      close();
      onConfirm();
      return;
    }
    checking = true;
    row.classList.add("wrong");
    setTimeout(() => {
      row.classList.remove("wrong");
      typed = "";
      checking = false;
      show();
    }, 400);
  };
  const move = (direction) => {
    const from = document.activeElement,
      others = [...dialog.querySelectorAll("button")].filter(
        (button) => button !== from,
      ),
      centre = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      };
    others[nearest(centre(from), others.map(centre), direction)]?.focus();
  };

  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.digit) press(button.dataset.digit);
    else if ("erase" in button.dataset) erase();
    else close();
  });
  dialog.addEventListener("keydown", (event) => {
    if (ARROWS[event.key]) {
      event.preventDefault();
      move(ARROWS[event.key]);
    } else if (event.repeat) return;
    else if (/^[0-9]$/.test(event.key)) press(event.key);
    else if (event.key === "Backspace") erase();
  });
  bindDialogEscape(dialog, close);
  dialog.showModal();
  dialog.querySelector('[data-digit="1"]').focus();
}
