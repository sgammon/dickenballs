export const themes = {
  Dicken: {
    bg: "#fff",
    text: "#000",
    muted: "#333",
    line: "#ddd",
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
    bg: "#f5f5f5",
    text: "#333333",
    muted: "#565656",
    line: "#bbbbbb",
    win: "#177338",
    colors: ["#ff6b6b", "#4ecdc4", "#45b7d1", "#96ceb4", "#feca57"],
  },
  Midnight: {
    bg: "#10131a",
    text: "#f3f6ff",
    muted: "#bbc7df",
    line: "#495670",
    win: "#84efad",
    colors: ["#74b4ff", "#ffad76", "#d598ff", "#70ded9"],
  },
  Studio: {
    bg: "#17221c",
    text: "#f2f4ea",
    muted: "#acb5ae",
    line: "#57655c",
    win: "#c5f277",
    colors: ["#c5f277", "#bba5ff", "#ffae76", "#7edee3", "#f79dbb"],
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
  Diamond: '<path d="M0 -11 L11 0 0 11 -11 0Z"/>',
  Bolt: '<path d="M2 -12 -9 2 -1 2 -3 12 10 -3 2 -3Z"/>',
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
  const width = compact ? 43 : 84;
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
  return count ? count * 18 + 12 : 0;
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
// Keep the largest chart within the encoder's 2200-pixel height limit.
const rowPitch = (c) => Math.min(82, Math.floor(2032 / c.rows.length / 2) * 2);
export const plotHeight = (c, compact = false) =>
  (compact
    ? 48 + 82 * c.rows.length
    : c.theme === "Dicken"
      ? 60 + rowPitch(c) * c.rows.length
      : 104 + c.rows.length * 62) + (c.sweep !== undefined ? 48 : 0);
export const height = (c, compact = false) =>
  plotHeight(c, compact) + footerHeight(c, compact);
export const sliderX = (scale) => 270 + (scale + 9) * 20;
// Ben's EC2 chart uses a 1000-unit drawing. Keep its geometry at our export width.
const referenceScale = 764 / 1000;
export const rowCenter = (c, i) =>
  c.theme === "Dicken" ? 58 + (i + 0.5) * rowPitch(c) : 104 + 62 * i;
export const markerX = (phase, c) => {
  const fraction = 1 - Math.abs(2 * phase - 1);
  return c.theme === "Dicken"
    ? (288 + 644 * fraction) * referenceScale
    : 200 + 350 * fraction;
};
export function markerShape(c, r) {
  return c.theme === "Dicken"
    ? `<g transform="scale(${(28 * referenceScale) / 9})" filter="url(#scaled-shadow)">${shapes[r.shape]}</g>`
    : shapes[r.shape];
}
export const spriteDefs =
  '<defs><filter id="scaled-shadow" x="-35%" y="-35%" width="170%" height="170%"><feDropShadow dx=".26" dy=".26" stdDeviation=".52" flood-opacity=".2"/></filter></defs>';
// At this exponent the row crosses once per real second. Round to the slider step.
export function focusScale(seconds) {
  return Math.min(
    9,
    Math.max(-9, Math.round(Math.log10(seconds) * 1000) / 1000),
  );
}
export const shortNumber = (n) => Number(n.toPrecision(3)).toString();
export function sweepScale(c, t) {
  if (!c.sweep) return c.scale;
  const stops = c.rows.map((r) => focusScale(crossing(c, r)));
  const low = Math.min(...stops),
    high = Math.max(...stops);
  // Hold the fastest and slowest rows at legible speeds, with eased log-scale transitions.
  const stopsInTime = [
    [0, c.scale],
    [0.18, low],
    [0.37, low],
    [0.68, high],
    [0.85, high],
    [1, c.scale],
  ];
  for (let i = 1; i < stopsInTime.length; i++) {
    const [end, to] = stopsInTime[i],
      [start, from] = stopsInTime[i - 1];
    if (t <= end) {
      const u = (t - start) / (end - start);
      return from + (to - from) * u * u * (3 - 2 * u);
    }
  }
  return c.scale;
}

export function chartSvg(
  c,
  time = null,
  {
    slider = c.sweep !== undefined,
    backdrop = false,
    compact = false,
    watermark = false,
  } = {},
) {
  const theme = themes[c.theme ?? "Studio"];
  const { colors } = theme;
  const rows = c.rows
    .map((r, i) => {
      const y = rowCenter(c, i),
        period = (2 * crossing(c, r)) / 10 ** c.scale;
      const x = markerX(((time ?? 0) % period) / period, c);
      const ratio = higherWins(c)
        ? amount(r) / amount(c.rows[0])
        : amount(c.rows[0]) / amount(r);
      const speed =
        i === 0 ? "Baseline" : Number(ratio.toPrecision(3)) + "× performance";
      if (compact) {
        const center = 72 + i * 82,
          start = 28,
          end = 352;
        const position =
          start +
          (end - start) *
            (1 - Math.abs((2 * ((time ?? 0) % period)) / period - 1));
        return `<g transform="translate(0 ${center})"><text x="14" y="-4" font-size="14" font-weight="bold">${escape(r.name.length > 27 ? r.name.slice(0, 26) + "…" : r.name)}</text><text x="366" y="-4" text-anchor="end" font-size="11" fill="${ratio > 1 ? theme.win : theme.muted}">${speed}</text><text x="14" y="12" font-size="12">${amount(r)} ${escape(unitLabel(c))}</text><path d="M14 32H366" stroke="${theme.line}" stroke-width="2"/><g transform="translate(0 32)"><g fill="${colors[i % colors.length]}" transform="translate(${position} 0)">${time === null ? `<animateTransform attributeName="transform" type="translate" values="${start} 0;${end} 0;${start} 0" dur="${period}s" repeatCount="indefinite"/>` : ""}<g transform="scale(1.3)">${shapes[r.shape]}</g></g></g></g>`;
      }
      if (c.theme === "Dicken") {
        const start = markerX(0, c),
          end = markerX(0.5, c),
          color = colors[i % colors.length];
        const motion =
          time === null
            ? `<animateTransform attributeName="transform" type="translate" values="${start} 0;${end} 0;${start} 0" dur="${period}s" repeatCount="indefinite"/>`
            : "";
        return `<g transform="translate(0 ${y})"><g transform="scale(${referenceScale})"><rect y="-35" width="250" height="70" rx="5" fill="#f0f0f0"/><g text-anchor="end"><text x="240" y="-15" font-size="14" font-weight="bold">${escape(r.name.length > 27 ? r.name.slice(0, 26) + "…" : r.name)}</text><text x="240" y="5" font-size="11" fill="${ratio > 1 ? theme.win : theme.text}">${speed}</text><text x="240" y="25" font-size="10" font-style="italic">${amount(r)} ${escape(unitLabel(c))}</text></g><path d="M260 0h700" stroke="#ddd" stroke-width="2"/></g>${backdrop ? "" : `<g fill="${color}" transform="translate(${x} 0)">${motion}${markerShape(c, r)}</g>`}</g>`;
      }
      return `<g transform="translate(0 ${y})"><text x="26" y="-3" font-size="15">${escape(r.name.slice(0, 18))}</text><text x="26" y="17" font-size="12" fill="${theme.muted}">${amount(r)} ${escape(unitLabel(c))}</text><path d="M190 0H560" stroke="${theme.line}" stroke-dasharray="2 5"/><path d="M190 -9V9 M560 -9V9" stroke="${theme.line}"/><g fill="${colors[i % colors.length]}" transform="translate(${x} 0)">${time === null ? `<animateTransform attributeName="transform" type="translate" values="200 0;550 0;200 0" dur="${period}s" repeatCount="indefinite"/>` : ""}${backdrop ? "" : shapes[r.shape]}</g><text x="737" y="5" text-anchor="end" font-size="14" fill="${ratio > 1 ? theme.win : theme.muted}">${speed}</text></g>`;
    })
    .join("");
  const plot =
    plotHeight(c, compact) - (c.sweep !== undefined && !slider ? 48 : 0);
  const h = plot + footerHeight(c, compact) + (watermark ? 20 : 0);
  const footer = footerLines(c, compact)
    .map(
      (line, i) =>
        `<text x="14" y="${plot + 16 + i * 18}" font-size="13" fill="${theme.muted}">${escape(line)}</text>`,
    )
    .join("");
  const mark = watermark
    ? `<text x="750" y="${h - 7}" text-anchor="end" font-family="Liberation Sans,sans-serif" font-size="12" fill="${theme.text}" opacity=".52">dickenballs.xyz</text>`
    : "";
  if (compact) {
    const knob = (sliderX(c.scale) * 380) / 764;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="${h}" viewBox="0 0 380 ${h}" font-family="${c.theme === "Dicken" ? "monospace" : "Arial,sans-serif"}" fill="${theme.text}"><title>${escape(c.title)}</title><rect width="100%" height="100%" fill="${theme.bg}"/><text x="14" y="31" font-weight="bold" font-size="17">${escape(c.title.length > 32 ? c.title.slice(0, 31) + "…" : c.title)}</text>${rows}${slider ? `<g transform="translate(0 ${plot - 28})"><text x="14" y="4" font-size="12">Playback speed</text><path d="M134 0H313" stroke="${theme.line}" stroke-width="3"/><circle cx="${knob}" r="6" fill="${theme.text}"/><text x="370" y="4" text-anchor="end" font-size="11">${shortNumber(10 ** c.scale)}×</text></g>` : ""}${footer}</svg>`;
  }
  const controls = slider
    ? `<g transform="translate(0 ${plot - 28})"><text x="26" y="5" font-size="15">Playback speed</text><line x1="270" x2="630" stroke="${theme.line}" stroke-width="3"/>${[-9, -6, -3, 0, 3, 6, 9].map((n) => `<text x="${sliderX(n)}" y="20" font-size="10" text-anchor="middle">10^${n}×</text>`).join("")}${backdrop ? "" : `<circle cx="${sliderX(c.scale)}" r="7" fill="${theme.text}"/><text x="737" y="5" text-anchor="end" font-size="13">${shortNumber(10 ** c.scale)}×</text>`}</g>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="764" height="${h}" viewBox="0 0 764 ${h}" font-family="${c.theme === "Dicken" ? "Liberation Mono,monospace" : "Arial,sans-serif"}" fill="${theme.text}"><title>${escape(c.title)}</title>${c.theme === "Dicken" ? spriteDefs : ""}<defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#344038"/></pattern></defs><rect width="100%" height="100%" fill="${theme.bg}"/>${c.theme === "Studio" || !c.theme ? '<rect width="100%" height="100%" fill="url(#dots)"/>' : ""}${c.theme === "Dicken" ? `<text x="${475 * referenceScale}" y="35" text-anchor="middle" font-size="19" font-weight="bold">${escape(c.title)}</text>` : `<text x="26" y="43" font-size="25" font-weight="bold">${escape(c.title)}</text><path d="M26 65H738" stroke="${theme.line}"/>`}${rows}${controls}${footer}${mark}</svg>`;
}
