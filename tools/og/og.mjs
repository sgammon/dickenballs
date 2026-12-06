// Generates the site-wide social preview (1200x630) for dickenballs.xyz.
// Usage: node tools/og/og.mjs <out.png>, then
// uv run --with pillow python tools/og/opt.py <out.png> src/og.png
// It needs Comic Sans, Impact, Times New Roman and Segoe UI from a Windows fonts folder.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");
const { Resvg, initWasm } = await import(
  repo + "/node_modules/@resvg/resvg-wasm/index.mjs"
);
const { chartSvg, seed, themes } = await import(repo + "/src/chart.mjs");
await initWasm(
  readFileSync(repo + "/node_modules/@resvg/resvg-wasm/index_bg.wasm"),
);

const win = "/mnt/c/Windows/Fonts/";
const fonts = [
  repo + "/renderer/LiberationMono-Regular.ttf",
  repo + "/renderer/LiberationMono-Bold.ttf",
  win + "comicbd.ttf",
  win + "impact.ttf",
  win + "timesbd.ttf",
  win + "segoeui.ttf",
  win + "segoeuib.ttf",
].map((f) => readFileSync(f));

const W = 1200,
  H = 630;
const ben =
  "data:image/jpeg;base64," +
  readFileSync(repo + "/src/ben.jpg").toString("base64");

// The real chart drawing, as a still frame, placed as a group.
const chart = chartSvg(seed, 0.37, { slider: false });
const [, cw, ch] = chart.match(/width="(\d+)" height="(\d+)"/).map(Number);
const chartInner = chart.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
const theme = themes[seed.theme];

const burst = (r, n = 16, inner = 0.76) =>
  "M" +
  Array.from({ length: 2 * n }, (_, i) => {
    const a = (Math.PI * i) / n,
      k = i % 2 ? r * inner : r;
    return `${(k * Math.sin(a)).toFixed(1)} ${(-k * Math.cos(a)).toFixed(1)}`;
  }).join("L") +
  "Z";

// WordArt: an extruded shadow under gradient letters.
const wordart = (text, x, y, size, depth = 9) =>
  Array.from(
    { length: depth },
    (_, i) =>
      `<text x="${x + depth - i}" y="${y + depth - i}" font-size="${size}" fill="#12003a" stroke="#12003a" stroke-width="7" stroke-linejoin="round">${text}</text>`,
  ).join("") +
  `<text x="${x}" y="${y}" font-size="${size}" fill="url(#rainbow)" stroke="#12003a" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${text}</text>` +
  `<text x="${x}" y="${y}" font-size="${size}" fill="url(#gloss)">${text}</text>`;

const ball = (x, y, r, color) =>
  `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${color}" stroke="#000" stroke-width="3"/><ellipse cx="${-r * 0.32}" cy="${-r * 0.38}" rx="${r * 0.3}" ry="${r * 0.2}" fill="#fff" opacity=".85" transform="rotate(-30)"/></g>`;

// The tweet mock-up, laid out like the editor's Tweet component.
const TW = 620,
  P = 20,
  CW = TW - 2 * P;
const chartH = (CW * ch) / cw;
const chartY = 122;
const footY = chartY + chartH;
const TH = footY + 86;
const icons = [
  '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
  '<path d="m2 9 3-3 3 3"/><path d="M13 18H7a2 2 0 0 1-2-2V6"/><path d="m22 15-3 3-3-3"/><path d="M11 6h6a2 2 0 0 1 2 2v10"/>',
  '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>',
  '<path d="M5 21v-6"/><path d="M12 21V3"/><path d="M19 21V9"/>',
  '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
  '<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
];
const iconX = [P, P + 165, P + 330, P + 495 - 60, CW + P - 62, CW + P - 24];
const tweet = `
<g transform="translate(40 116) rotate(-2.5)">
  <rect x="12" y="12" width="${TW}" height="${TH}" rx="18" fill="#ff00cc"/>
  <rect x="6" y="6" width="${TW}" height="${TH}" rx="18" fill="#00ffff"/>
  <rect width="${TW}" height="${TH}" rx="18" fill="#fff" stroke="#000" stroke-width="3"/>
  <g font-family="Segoe UI">
    <clipPath id="avatar"><circle cx="${P + 26}" cy="${P + 26}" r="26"/></clipPath>
    <image href="${ben}" x="${P}" y="${P}" width="52" height="52" clip-path="url(#avatar)"/>
    <text x="${P + 64}" y="${P + 21}" font-size="21" font-weight="bold" fill="#0f1419">Ben Dicken</text>
    <text x="${P + 64}" y="${P + 46}" font-size="19" fill="#536471">@BenjDicken</text>
    <g transform="translate(${TW - P - 168} ${P + 2})">
      <rect width="168" height="38" rx="19" fill="#ffee00" stroke="#000" stroke-width="2.5"/>
      <text x="84" y="27" text-anchor="middle" font-size="22" font-weight="bold" fill="#000">Not real yet</text>
    </g>
    <text x="${P}" y="${P + 84}" font-size="20.5" fill="#0f1419">I don’t think you understand the magnitude of this situation.</text>
    <clipPath id="frame"><rect x="${P}" y="${chartY}" width="${CW}" height="${chartH}" rx="16"/></clipPath>
    <g clip-path="url(#frame)"><g transform="translate(${P} ${chartY}) scale(${CW / cw})" font-family="Liberation Mono" fill="${theme.text}">${chartInner}</g></g>
    <rect x="${P}" y="${chartY}" width="${CW}" height="${chartH}" rx="16" fill="none" stroke="#cfd9de" stroke-width="1.5"/>
    <text x="${P}" y="${footY + 28}" font-size="17" fill="#536471">Mock-up · not a real post · dickenballs.xyz</text>
    <path d="M${P} ${footY + 42}H${TW - P}" stroke="#e1e8ed" stroke-width="1.5"/>
    <g fill="none" stroke="#536471" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons.map((d, i) => `<g transform="translate(${iconX[i]} ${footY + 52}) scale(.92)">${d}</g>`).join("")}</g>
  </g>
</g>`;

// One tile of the page background.
const tile = `
<pattern id="stars" width="96" height="96" patternUnits="userSpaceOnUse">
  <rect width="96" height="96" fill="#3a0ca3"/>
  <path d="M20 8l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#ffe600"/>
  <path d="M70 52l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#00ffff"/>
  <circle cx="58" cy="16" r="2.5" fill="#ff66ff"/>
  <circle cx="24" cy="66" r="2" fill="#fff"/>
  <circle cx="86" cy="86" r="1.5" fill="#fff"/>
  <circle cx="44" cy="40" r="1.5" fill="#7cff6b"/>
</pattern>`;

const rainbowBar = (y, h) =>
  ["#ff0000", "#ff9900", "#ffee00", "#33dd00", "#00ccff", "#3355ff", "#cc00ff"]
    .map(
      (c, i, a) =>
        `<rect x="0" y="${y + (i * h) / a.length}" width="${W}" height="${h / a.length + 0.5}" fill="${c}"/>`,
    )
    .join("");

const bounce = (word, amp) =>
  [...word].map((_, i) => (i ? (i % 2 ? amp : -amp) : -amp / 2)).join(" ");

const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  ${tile}
  <linearGradient id="rainbow" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#ff2a2a"/><stop offset=".25" stop-color="#ffb000"/><stop offset=".5" stop-color="#fff200"/><stop offset=".75" stop-color="#5dff3b"/><stop offset="1" stop-color="#19e6ff"/>
  </linearGradient>
  <linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/>
  </linearGradient>
  <linearGradient id="strip" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff95c"/><stop offset="1" stop-color="#ffb800"/>
  </linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="url(#stars)"/>

<!-- Headline strip -->
<rect width="${W}" height="70" fill="url(#strip)"/>
<path d="M0 70H${W}" stroke="#000" stroke-width="4"/>
<path d="M0 76H${W}" stroke="#ff00cc" stroke-width="6"/>
${ball(42, 35, 20, theme.colors[0])}${ball(92, 35, 20, theme.colors[1])}
${ball(W - 92, 35, 20, theme.colors[3])}${ball(W - 42, 35, 20, theme.colors[4])}
<g font-family="Comic Sans MS" font-weight="bold" font-size="40">
  <text x="${W / 2}" y="49" text-anchor="middle" fill="#0000cc">Turn your benchmarks into <tspan fill="#e60000" dy="${bounce("BOUNCING", 5)}">BOUNCING</tspan><tspan dy="5"> </tspan><tspan fill="#e60000" dy="${bounce("BALLS!", 5)}">BALLS!</tspan></text>
</g>

${tweet}

<!-- The banner -->
<g font-family="Impact" text-anchor="middle" transform="rotate(-4 940 220)">
  ${wordart("Generate", 938, 196, 106)}
  ${wordart("your own!", 938, 300, 106)}
</g>

<g font-family="Comic Sans MS" font-weight="bold" font-size="29" fill="#fff" stroke="#000" stroke-width="5" stroke-linejoin="round" paint-order="stroke">
  <text x="722" y="382"><tspan fill="#ffee00">1.</tspan> Type in your numbers</text>
  <text x="722" y="422"><tspan fill="#ffee00">2.</tspan> Watch the balls race</text>
  <text x="722" y="462"><tspan fill="#ffee00">3.</tspan> Share the video!</text>
</g>

<!-- A link button, old style -->
<g transform="translate(706 492)">
  <rect x="6" y="6" width="356" height="78" fill="#000" opacity=".55"/>
  <rect width="356" height="78" fill="#c0c0c0"/>
  <path d="M0 78V0H356" fill="none" stroke="#fff" stroke-width="5"/>
  <path d="M356 0V78H0" fill="none" stroke="#555" stroke-width="5"/>
  <rect x="-2.5" y="-2.5" width="361" height="83" fill="none" stroke="#000" stroke-width="2"/>
  <text x="178" y="52" text-anchor="middle" font-family="Times New Roman" font-weight="bold" font-size="45" fill="#0000ee">dickenballs.xyz</text>
  <path d="M27 60H329" stroke="#0000ee" stroke-width="3.5"/>
</g>

<!-- Sticker -->
<g transform="translate(1122 520) rotate(14)">
  <path d="${burst(78)}" fill="#000" transform="translate(5 6)"/>
  <path d="${burst(78)}" fill="#ff1a1a" stroke="#fff200" stroke-width="5" stroke-linejoin="round"/>
  <text y="-12" text-anchor="middle" font-family="Comic Sans MS" font-weight="bold" font-size="24" fill="#fff">100%</text>
  <text y="28" text-anchor="middle" font-family="Impact" font-size="46" fill="#fff200" stroke="#000" stroke-width="5" paint-order="stroke" stroke-linejoin="round">FREE!</text>
</g>

${rainbowBar(H - 12, 12)}
<path d="M0 0V34L8 26 14 40 19 38 13 24H24Z" transform="translate(1010 558) scale(1.45)" fill="#fff" stroke="#000" stroke-width="1.8" stroke-linejoin="round"/>
</svg>`;

const out = process.argv[2];
const png = new Resvg(svg, {
  fitTo: { mode: "width", value: W },
  font: { fontBuffers: fonts, loadSystemFonts: false },
}).render();
writeFileSync(out, png.asPng());
writeFileSync(out.replace(/\.png$/, ".svg"), svg);
console.log(out, png.width, png.height);
