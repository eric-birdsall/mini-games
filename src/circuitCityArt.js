// Circuit City's drawings: every piece of the kit as SVG, 160 wide between
// its two metal dots and centred on 0,0.

export const DOT_X = 80; // the metal dots sit at -80 and 80
export const HALF_H = 46;

export const LIGHT_HUES = [
  "#ffd94a",
  "#ff5f6d",
  "#4fe08a",
  "#59b8ff",
  "#d98bff",
];

const tile = (color, edge) => `
  <path d="M-80 0H80" stroke="#c9d3e6" stroke-width="12" stroke-linecap="round"/>
  <rect x="-60" y="-40" width="120" height="86" rx="18" fill="${edge}"/>
  <rect x="-60" y="-46" width="120" height="86" rx="18" fill="${color}"/>
  <rect x="-54" y="-41" width="108" height="10" rx="5" fill="#fff" opacity=".28"/>`;

const BLADE = "M0 0C-14 -8 -16 -30 -2 -33C12 -34 12 -14 0 0Z";

const ART = {
  battery: `
    <path d="M-80 0H80" stroke="#c9d3e6" stroke-width="12" stroke-linecap="round"/>
    <rect x="-62" y="-32" width="112" height="70" rx="16" fill="#1c2440"/>
    <rect x="46" y="-16" width="15" height="32" rx="5" fill="#dfe6f2"/>
    <rect x="-62" y="-38" width="112" height="70" rx="16" fill="#33406b"/>
    <path d="M8 -38H34A16 16 0 0 1 50 -22V16A16 16 0 0 1 34 32H8Z" fill="#ff9d2e"/>
    <rect x="-54" y="-32" width="96" height="10" rx="5" fill="#fff" opacity=".28"/>
    <path d="M29 -14V10M17 -2H41M-54 -2H-34" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <path d="M-10 -25L-25 1H-13L-18 23L0 -6H-12Z" fill="#ffe25e"/>
    <g class="heat" stroke="#ffb3a0" stroke-width="6" stroke-linecap="round" fill="none"><path d="M-30 -46q-9 -9 0 -18t0 -18"/><path d="M0 -46q-9 -9 0 -18t0 -18"/><path d="M30 -46q-9 -9 0 -18t0 -18"/></g>`,
  light: `
    ${tile("#5d6fa8", "#3d4b7d")}
    <circle cy="-3" r="36" fill="#28345c"/>
    <circle cy="-3" r="29" fill="#93a0cc"/>
    <circle class="bulb" cy="-3" r="29" fill="#ffd94a" opacity=".3"/>
    <circle class="hot" cy="-3" r="22" fill="#fff" opacity="0"/>
    <path d="M-13 12V0L-6 -9L0 2L6 -9L13 0V12" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" opacity=".85"/>
    <path d="M-19 -15Q-12 -26 0 -27" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>`,
  switch: `
    ${tile("#28b8a6", "#12796d")}
    <rect x="-46" y="-19" width="92" height="38" rx="19" fill="#0b4a45"/>
    <g class="knob"><circle r="24" cy="2" fill="#a53243"/><circle class="cap" r="24" cy="-3" fill="#ff5f6d"/><circle cx="-6" cy="-11" r="6" fill="#fff" opacity=".5"/></g>`,
  button: `
    ${tile("#f2c033", "#a87a10")}
    <circle r="37" cy="0" fill="#7c5a08"/>
    <circle r="32" cy="3" fill="#a3202f"/>
    <g class="press"><circle r="32" cy="-7" fill="#f8404f"/><path d="M-19 -20Q-10 -31 5 -31" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"/></g>`,
  fan: `
    ${tile("#3f8df0", "#2257a6")}
    <circle cy="-3" r="39" fill="#173a70"/>
    <g transform="translate(0 -3)"><g class="blades">${[0, 90, 180, 270].map((a, i) => `<path d="${BLADE}" transform="rotate(${a})" fill="${i % 2 ? "#ffe25e" : "#ff8fb8"}"/>`).join("")}</g><circle r="8" fill="#fff"/><circle r="37" fill="none" stroke="#a9ceff" stroke-width="4"/></g>`,
  buzzer: `
    ${tile("#a765e8", "#6a35a3")}
    <g class="drum" ><circle cy="-3" r="35" fill="#4a2175"/><circle cy="-3" r="24" fill="#7c45b8"/></g>
    <path d="M-7 10V-17L13 -21V6" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><circle cx="-12" cy="11" r="7" fill="#fff"/><circle cx="8" cy="7" r="7" fill="#fff"/>
    <g class="notes" fill="#ffe25e"><text x="-52" y="-52" font-size="34">♪</text><text x="26" y="-58" font-size="40">♫</text></g>`,
  dimmer: `
    ${tile("#ff8a4c", "#b3501d")}
    <path d="M-38 25Q-48 -36 0 -38Q48 -36 38 25" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="1 11" stroke-linecap="round" opacity=".9"/>
    <circle cy="4" r="27" fill="#8a3a12"/><g class="dial"><circle r="27" fill="#ffe9d6"/><path d="M0 -6V-20" stroke="#b3501d" stroke-width="8" stroke-linecap="round"/></g>`,
};
export const partArt = (type) => ART[type];
export const partIcon = (type) =>
  `<svg viewBox="-94 -62 188 124" aria-hidden="true">${ART[type]}<circle cx="-80" r="13" fill="#eef3fb" stroke="#8b9abb" stroke-width="4"/><circle cx="80" r="13" fill="#eef3fb" stroke="#8b9abb" stroke-width="4"/></svg>`;

// The town along the back of the board; its windows light up with the circuit.
export function skyline() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let out = "";
  for (const [fill, low, high] of [
    ["#29306f", 120, 250],
    ["#363f8c", 60, 170],
  ])
    for (let x = -20; x < 1600;) {
      const w = 60 + Math.round(rnd() * 5) * 14;
      const h = low + rnd() * (high - low);
      const roof = rnd();
      const top = 300 - h;
      out +=
        roof < 0.35
          ? `<path fill="${fill}" d="M${x} 300V${top}L${x + w / 2} ${top - 28}L${x + w} ${top}V300Z"/>`
          : `<rect fill="${fill}" x="${x}" y="${top}" width="${w}" height="${h}" rx="5"/>${roof > 0.8 ? `<path d="M${x + w / 2} ${top}V${top - 34}" stroke="${fill}" stroke-width="6"/>` : ""}`;
      for (let wx = x + 12; wx < x + w - 16; wx += 20)
        for (let wy = top + 14; wy < 286; wy += 26)
          out += `<rect class="w" x="${wx}" y="${wy}" width="10" height="14" rx="2"/>`;
      x += w + 6;
    }
  return `<svg class="cc-sky" viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${out}</svg>`;
}

const icon = (path) =>
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
export const ICONS = {
  book: icon(
    '<rect x="8" y="10" width="48" height="44" rx="7"/><path d="M32 10V54M17 24H23M17 36H23M41 24H47M41 36H47"/>',
  ),
  undo: icon('<path d="M12 26H40A14 14 0 0 1 40 54H24M24 12L10 26L24 40"/>'),
  sweep: icon(
    '<path d="M50 8L34 32M22 28L44 42L32 57H10Q18 46 22 28ZM20 57L26 47"/>',
  ),
  say: icon(
    '<path d="M8 25V39H18L32 51V13L18 25Z" fill="currentColor"/><path d="M42 23Q49 32 42 41M50 14Q63 32 50 50"/>',
  ),
  next: icon('<path d="M10 32H52M34 13L53 32L34 51"/>'),
  free: icon('<path d="M32 10V54M10 32H54"/>'),
};
