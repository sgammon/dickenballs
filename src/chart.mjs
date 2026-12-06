// A theme is a palette. Every theme shares one layout.
export const themes = {
  Dicken: {
    bg: "#ffffff",
    text: "#000000",
    muted: "#595959",
    plate: "#f0f0f0",
    line: "#dddddd",
    win: "#166534",
    colors: [
      "#FF8C8C",
      "#FFBE7B",
      "#F0F05A",
      "#96E072",
      "#6BD5E1",
      "#7BA6DE",
      "#9F8AE5",
      "#E290E2",
      "#E8E8D0",
    ],
  },
  Classic: {
    bg: "#f4f4f1",
    text: "#1c1c1c",
    muted: "#5c5c58",
    plate: "#e6e6e1",
    line: "#cdcdc6",
    win: "#177338",
    colors: [
      "#ff6b6b",
      "#4ecdc4",
      "#45b7d1",
      "#96ceb4",
      "#feca57",
      "#a78bfa",
      "#f78fb3",
      "#7f9cf5",
    ],
  },
  Midnight: {
    bg: "#10131a",
    text: "#f3f6ff",
    muted: "#a9b6d1",
    plate: "#1a2030",
    line: "#353f57",
    win: "#84efad",
    colors: [
      "#74b4ff",
      "#ffad76",
      "#d598ff",
      "#70ded9",
      "#ff8fa3",
      "#f5e17a",
      "#8ee68e",
      "#b9c4ff",
    ],
  },
  Studio: {
    bg: "#17221c",
    text: "#f2f4ea",
    muted: "#acb5ae",
    plate: "#213029",
    line: "#3c4c42",
    win: "#c5f277",
    colors: [
      "#c5f277",
      "#bba5ff",
      "#ffae76",
      "#7edee3",
      "#f79dbb",
      "#f3e37c",
      "#8fb8ff",
      "#e9e9dc",
    ],
  },
};
export const units = {
  ns: 1e-9,
  µs: 1e-6,
  ms: 1e-3,
  s: 1,
  RPS: null,
  Custom: null,
};
export const amount = (r) => r.value ?? r.ms;
export function changeUnit(c, unit) {
  const convert = units[c.unit] && units[unit];
  return {
    unit,
    ...(unit === "Custom"
      ? {
          customUnit: c.customUnit ?? "GB/s",
          direction: c.direction ?? "higher",
        }
      : {}),
    rows: c.rows.map((r) => ({
      ...r,
      value:
        convert && r.value !== ""
          ? Number(((r.value * units[c.unit]) / units[unit]).toPrecision(15))
          : r.value,
    })),
  };
}
export const shapes = {
  Circle: '<circle r="9"/>',
  Square: '<rect x="-8" y="-8" width="16" height="16" rx="2"/>',
  Diamond: '<path d="M0 -10.5 10.5 0 0 10.5 -10.5 0Z"/>',
  Bolt: '<path d="M1.5 -12 -9.5 2 -1.5 2 -3.5 12 9.5 -3 1.5 -3Z"/>',
};
export const seed = {
  title: "Cache latency",
  theme: "Dicken",
  unit: "ms",
  scale: 0,
  sweep: false,
  rows: [
    { name: "Remote store", value: 1000, shape: "Circle" },
    { name: "Local disk", value: 500, shape: "Circle" },
    { name: "Memory cache", value: 250, shape: "Circle" },
  ],
};
export const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function validLink(link) {
  if (!link) return true;
  if (
    typeof link !== "string" ||
    link.length > 2048 ||
    !/^https?:\/\//i.test(link)
  )
    return false;
  try {
    const u = new URL(link);
    return !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}
function footerLines(c, compact) {
  const width = compact ? 46 : 84;
  const lines = [];
  let message = (c.note ?? "").trim().replace(/\s+/g, " ");
  while (message.length > width) {
    const space = message.lastIndexOf(" ", width);
    const split = space > 0 ? space : width;
    lines.push(message.slice(0, split));
    message = message.slice(split).trimStart();
  }
  if (message) lines.push(message);
  if (c.link) {
    const url = c.link.replace(/^https?:\/\//i, "");
    lines.push(url.length > width ? url.slice(0, width - 1) + "…" : url);
  }
  return lines;
}
const footerHeight = (c, compact) => {
  const count = footerLines(c, compact).length;
  return count ? count * 18 + 20 : 0;
};
export function valid(c) {
  const label = (s, n) =>
    typeof s === "string" &&
    s.trim() &&
    s.length <= n &&
    !/[\x00-\x1f]/.test(s);
  return (
    c &&
    label(c.title, 64) &&
    (c.note === undefined ||
      (typeof c.note === "string" &&
        c.note.length <= 280 &&
        !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(c.note))) &&
    validLink(c.link) &&
    Object.hasOwn(themes, c.theme ?? "Studio") &&
    Object.hasOwn(units, c.unit ?? "ms") &&
    (c.unit !== "Custom" ||
      (label(c.customUnit, 20) && ["higher", "lower"].includes(c.direction))) &&
    (c.sweep === undefined || typeof c.sweep === "boolean") &&
    Number.isFinite(c.scale) &&
    Math.abs(c.scale) <= 9 &&
    Array.isArray(c.rows) &&
    c.rows.length >= 1 &&
    c.rows.length <= 32 &&
    c.rows.every(
      (r) =>
        r &&
        label(r.name, 40) &&
        Number.isFinite(amount(r)) &&
        amount(r) >= 1e-18 &&
        amount(r) <= 1e21 &&
        Object.hasOwn(shapes, r.shape),
    )
  );
}
export const unitLabel = (c) =>
  c.unit === "Custom" ? c.customUnit : (c.unit ?? "ms");
export const higherWins = (c) =>
  c.unit === "RPS" || (c.unit === "Custom" && c.direction === "higher");
export function crossing(c, r) {
  if (c.unit === "Custom")
    return higherWins(c)
      ? amount(c.rows[0]) / amount(r)
      : amount(r) / amount(c.rows[0]);
  return higherWins(c) ? 1 / amount(r) : amount(r) * units[c.unit ?? "ms"];
}
// Drawing geometry in pixels. The export is 764 wide; the compact phone layout is 380.
const W = 764,
  PAD = 24,
  HEAD = 72,
  PLATE = 224,
  RADIUS = 20,
  SLIDER = 60;
const TRACK = [PAD + PLATE + 16, W - PAD];
const TRAVEL = [TRACK[0] + 2 + RADIUS, TRACK[1] - 2 - RADIUS];
const COMPACT = { w: 380, pad: 16, head: 48, pitch: 80, radius: 12 };
const fontFamily =
  "Liberation Mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
// The encoder accepts even heights up to 2400 pixels. Shrink rows to keep 32 of them inside it.
const rowPitch = (c) => Math.min(82, Math.floor(2032 / c.rows.length / 2) * 2);
export const plotHeight = (c, compact = false) =>
  (compact
    ? COMPACT.head + COMPACT.pitch * c.rows.length + 8
    : HEAD + rowPitch(c) * c.rows.length + 10) +
  (c.sweep !== undefined ? SLIDER : 0);
export const width = (compact = false) => (compact ? COMPACT.w : W);
// The title band above the rows, in drawing units.
export const headHeight = (compact = false) => (compact ? COMPACT.head : HEAD);
export const height = (c, compact = false) =>
  plotHeight(c, compact) + footerHeight(c, compact);
export const sliderHeight = SLIDER;
export const sliderX = (scale) => TRAVEL[0] + (scale + 9) * 24;
export const sliderY = (c, compact = false) => plotHeight(c, compact) - 38;
// Where the range input sits over the drawn slider, for a 16-pixel thumb.
export const sliderOverlay = (c, compact = false) => ({
  top: (100 * sliderY(c, compact)) / height(c, compact) + "%",
  left: `calc(${(100 * sliderX(-9)) / W}% - 8px)`,
  width: `calc(${(100 * (sliderX(9) - sliderX(-9))) / W}% + 16px)`,
});
export const rowCenter = (c, i) => HEAD + (i + 0.5) * rowPitch(c);
// Where each row's ball runs, in drawing units: the editor animates balls over the drawing.
export const ballTracks = (c, compact = false) =>
  c.rows.map((r, i) =>
    compact
      ? {
          from: COMPACT.pad + 2 + COMPACT.radius,
          to: COMPACT.w - COMPACT.pad - 2 - COMPACT.radius,
          y: COMPACT.head + i * COMPACT.pitch + 58,
          radius: COMPACT.radius,
        }
      : { from: TRAVEL[0], to: TRAVEL[1], y: rowCenter(c, i), radius: RADIUS },
  );
export const markerX = (phase) =>
  TRAVEL[0] + (TRAVEL[1] - TRAVEL[0]) * (1 - Math.abs(2 * phase - 1));
export const spriteSize = 72;
// A ball that crosses its track in under two frames would seem to freeze or jump.
// It is drawn as a streak along the whole track instead.
export const streaks = (seconds, fps = 60) => seconds < 2 / fps;
export const travelLength = TRAVEL[1] - TRAVEL[0];
export const travelCenter = (TRAVEL[0] + TRAVEL[1]) / 2;
export function streakShape(length, radius = RADIUS) {
  const h = radius;
  return `<rect x="${-length / 2 - radius}" y="${-h / 2}" width="${length + 2 * radius}" height="${h}" rx="${h / 2}" stroke="#000" stroke-opacity=".16" stroke-width=".8"/>`;
}
export function markerShape(r, radius = RADIUS) {
  return `<g transform="scale(${radius / 9})" stroke="#000" stroke-opacity=".16" stroke-width=".4" stroke-linejoin="round" filter="url(#ball-shadow)">${shapes[r.shape]}</g>`;
}
export const knobShape = (theme) =>
  `<circle r="8" fill="${theme.text}" stroke="${theme.bg}" stroke-width="2"/>`;
export const spriteDefs =
  '<defs><filter id="ball-shadow" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy=".45" stdDeviation=".6" flood-opacity=".24"/></filter></defs>';
// At this exponent the row crosses once per real second. Round to the slider step.
export function focusScale(seconds) {
  return Math.min(
    9,
    Math.max(-9, Math.round(Math.log10(seconds) * 1000) / 1000),
  );
}
export const shortNumber = (n) => Number(n.toPrecision(3)).toString();
// When the sweep reaches each speed, as fractions of the clip: start, slowest, held,
// fastest, held, back to the start. The video's pan follows the same moments.
export const sweepTimes = [0, 0.18, 0.37, 0.68, 0.85, 1];
export const ease = (u) => u * u * (3 - 2 * u);
export function sweepScale(c, t) {
  if (!c.sweep) return c.scale;
  // A crossing is easy to follow between a quarter of a second and three seconds. The sweep slows
  // down only as far as the fastest row needs and speeds up only as far as the slowest
  // row needs. When every row is already easy to follow, the speed holds still.
  const times = c.rows.map((r) => crossing(c, r));
  const clamp = (s) => Math.min(9, Math.max(-9, s));
  let low = clamp(Math.min(c.scale, Math.log10(Math.min(...times) / 0.25))),
    high = clamp(Math.max(c.scale, Math.log10(Math.max(...times) / 3)));
  // A change of less than a quarter of a decade is not worth the motion.
  if (c.scale - low < 0.25) low = c.scale;
  if (high - c.scale < 0.25) high = c.scale;
  // Hold the fastest and slowest rows at legible speeds, with eased log-scale transitions.
  return along([c.scale, low, low, high, high, c.scale], t);
}
// A value at time t, eased between the values given for each of `sweepTimes`.
export function along(values, t) {
  for (let i = 1; i < sweepTimes.length; i++) {
    const end = sweepTimes[i],
      start = sweepTimes[i - 1];
    if (t <= end) {
      const u = (t - start) / (end - start);
      return values[i - 1] + (values[i] - values[i - 1]) * ease(u);
    }
  }
  return values.at(-1);
}

// Group the integer digits of a plain decimal: 10000000 becomes 10,000,000.
export function grouped(n) {
  const text = String(n);
  if (!/^\d+(\.\d+)?$/.test(text)) return text;
  const [whole, fraction] = text.split(".");
  return (
    whole.replace(/\B(?=(\d{3})+$)/g, ",") + (fraction ? "." + fraction : "")
  );
}
const clip = (text, length) =>
  escape(
    text.length > length ? text.slice(0, length - 1).trimEnd() + "…" : text,
  );
// Liberation Mono advances 0.6 em per character, so a title can be sized to fit.
const fit = (text, width, size) =>
  Math.min(size, Math.floor(width / (0.6 * text.length)));

export function chartSvg(
  c,
  time = null,
  {
    slider = c.sweep !== undefined,
    backdrop = false,
    compact = false,
    watermark = false,
    // The editor moves the balls itself: no SMIL, and each ball says how it moves.
    live = false,
  } = {},
) {
  const theme = themes[c.theme ?? "Studio"];
  const { colors } = theme;
  const unit = escape(unitLabel(c));
  const pitch = rowPitch(c);
  const rows = c.rows
    .map((r, i) => {
      const period = (2 * crossing(c, r)) / 10 ** c.scale;
      const phase = ((time ?? 0) % period) / period;
      const ratio = higherWins(c)
        ? amount(r) / amount(c.rows[0])
        : amount(c.rows[0]) / amount(r);
      // A row slower than the baseline says how many times slower, never "0.1×".
      const times = (n) => grouped(Number(n.toPrecision(3))) + "×";
      const speed =
        i === 0
          ? "Baseline"
          : ratio < 1
            ? times(1 / ratio) + " slower"
            : times(ratio) + " performance";
      const tone = ratio > 1 ? theme.win : theme.muted;
      const value = `${grouped(amount(r))} ${unit}`;
      const fill = colors[i % colors.length];
      const ball = (from, to, radius) =>
        backdrop
          ? ""
          : streaks(period / 2)
            ? `<g fill="${fill}" transform="translate(${(from + to) / 2} 0)">${streakShape(to - from, radius)}</g>`
            : live
              ? ""
              : `<g fill="${fill}" transform="translate(${from + (to - from) * (1 - Math.abs(2 * phase - 1))} 0)">${time === null ? `<animateTransform attributeName="transform" type="translate" values="${from} 0;${to} 0;${from} 0" dur="${period}s" repeatCount="indefinite"/>` : ""}${markerShape(r, radius)}</g>`;
      const track = (from, to, wall) =>
        `<path d="M${from} 0H${to}" stroke="${theme.line}" stroke-width="2"/><path d="M${from} ${-wall}V${wall}M${to} ${-wall}V${wall}" stroke="${theme.line}" stroke-width="2" stroke-linecap="round"/>`;
      if (compact) {
        const { w, pad, head, pitch, radius } = COMPACT;
        return `<g transform="translate(0 ${head + i * pitch})"><text x="${pad}" y="20" font-size="13" font-weight="bold" word-spacing="-.12em">${clip(r.name, 26)}</text><text x="${w - pad}" y="20" text-anchor="end" font-size="11" fill="${tone}">${speed}</text><text x="${pad}" y="36" font-size="11" fill="${theme.muted}">${value}</text><g transform="translate(0 58)">${track(pad, w - pad, 8)}${ball(pad + 2 + radius, w - pad - 2 - radius, radius)}</g></g>`;
      }
      const plate = Math.min(56, pitch - 8),
        edge = PAD + PLATE - 12;
      return `<g transform="translate(0 ${rowCenter(c, i)})"><rect x="${PAD}" y="${-plate / 2}" width="${PLATE}" height="${plate}" rx="8" fill="${theme.plate}"/><g text-anchor="end"><text x="${edge}" y="-10" font-size="13" font-weight="bold" word-spacing="-.12em">${clip(r.name, 25)}</text><text x="${edge}" y="5" font-size="11" fill="${theme.muted}">${value}</text><text x="${edge}" y="20" font-size="11" fill="${tone}">${speed}</text></g>${track(TRACK[0], TRACK[1], 12)}${ball(TRAVEL[0], TRAVEL[1], RADIUS)}</g>`;
    })
    .join("");
  const plot =
    plotHeight(c, compact) - (c.sweep !== undefined && !slider ? SLIDER : 0);
  const h = plot + footerHeight(c, compact) + (watermark ? 20 : 0);
  const pad = compact ? COMPACT.pad : PAD,
    width = compact ? COMPACT.w : W;
  const footer = footerLines(c, compact)
    .map(
      (line, i) =>
        `<text x="${pad}" y="${plot + 16 + i * 18}" font-size="12" fill="${theme.muted}">${escape(line)}</text>`,
    )
    .join("");
  const mark = watermark
    ? `<text x="${W - PAD}" y="${h - 9}" text-anchor="end" font-size="11" fill="${theme.muted}">dickenballs.xyz</text>`
    : "";
  // Plain below ten thousand times either way, then as a power of ten, like the ticks.
  const power = Number(c.scale.toFixed(1));
  const speed =
    Math.abs(c.scale) < 4
      ? grouped(shortNumber(10 ** c.scale)) + "×"
      : `10<tspan dy="-4" font-size="8">${power < 0 ? "−" + -power : power}</tspan><tspan dy="4">×</tspan>`;
  const knob = (x) =>
    backdrop ? "" : `<g transform="translate(${x} 0)">${knobShape(theme)}</g>`;
  const rail = (from, to) =>
    `<path d="M${from} 0H${to}" stroke="${theme.line}" stroke-width="2" stroke-linecap="round"/>`;
  const zoom = COMPACT.w / W;
  const controls = !slider
    ? ""
    : compact
      ? `<g transform="translate(0 ${plot - 38})"><text x="${pad}" y="4" font-size="11" fill="${theme.muted}">Speed</text><text x="132" y="4" text-anchor="end" font-size="11" font-weight="bold" word-spacing="-.12em">${speed}</text>${rail(sliderX(-9) * zoom, sliderX(9) * zoom)}${knob(sliderX(c.scale) * zoom)}</g>`
      : `<g transform="translate(0 ${plot - 38})"><text x="${PAD}" y="4" font-size="12" fill="${theme.muted}">Playback speed</text>${backdrop ? "" : `<text x="${PAD + PLATE}" y="4" text-anchor="end" font-size="12" font-weight="bold" word-spacing="-.12em">${speed}</text>`}${rail(sliderX(-9), sliderX(9))}${[-9, -6, -3, 0, 3, 6, 9].map((n) => `<path d="M${sliderX(n)} -4V4" stroke="${theme.line}" stroke-width="2" stroke-linecap="round"/><text x="${sliderX(n)}" y="21" font-size="10" text-anchor="middle" fill="${theme.muted}">${n ? `10<tspan dy="-4" font-size="7">${n < 0 ? "−" + -n : n}</tspan><tspan dy="4">×</tspan>` : "1×"}</text>`).join("")}${knob(sliderX(c.scale))}</g>`;
  const title = compact
    ? `<text x="${pad}" y="31" font-weight="bold" word-spacing="-.12em" font-size="${fit(c.title.slice(0, 44), width - 2 * pad, 17)}">${clip(c.title, 44)}</text>`
    : `<text x="${PAD}" y="45" font-weight="bold" word-spacing="-.12em" font-size="${fit(c.title, W - 2 * PAD, 22)}">${escape(c.title)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" viewBox="0 0 ${width} ${h}" font-family="${fontFamily}" fill="${theme.text}"><title>${escape(c.title)}</title>${spriteDefs}<rect width="100%" height="100%" fill="${theme.bg}"/>${title}${rows}${controls}${footer}${mark}</svg>`;
}
