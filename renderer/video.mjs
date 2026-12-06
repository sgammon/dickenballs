import { histogram, matcher, writer } from "./gif.mjs";
import { Resvg, initWasm } from "@resvg/resvg-wasm";
import rasterModule from "@resvg/resvg-wasm/index_bg.wasm";
import encoderModule from "./encoder.wasm";
import mono from "./LiberationMono-Regular.ttf";
import monoBold from "./LiberationMono-Bold.ttf";
import {
  chartSvg,
  crossing,
  height,
  knobShape,
  markerX,
  markerShape,
  rowCenter,
  sliderHeight,
  sliderX,
  sliderY,
  spriteDefs,
  spriteSize,
  streaks,
  streakShape,
  sweepScale,
  travelCenter,
  travelLength,
  themes,
} from "../src/chart.mjs";

let ready;
function raster(svg, png = false, text = false) {
  const tree = new Resvg(
    svg,
    text
      ? {
          font: {
            fontBuffers: [mono, monoBold].map((f) => new Uint8Array(f)),
            defaultFontFamily: "Liberation Mono",
            monospaceFamily: "Liberation Mono",
          },
        }
      : {},
  );
  try {
    const image = tree.render();
    try {
      return png ? image.asPng() : image.pixels;
    } finally {
      image.free();
    }
  } finally {
    tree.free();
  }
}

// Cache only nontransparent sprite pixels. All static text, tracks and dots are rasterized once.
// dx shifts the drawing by a fraction of a pixel. A sprite is `size` square unless `tall` is given.
function sprite(shape, color, size = spriteSize, dx = 0, tall = size) {
  const half = size / 2,
    halfTall = tall / 2;
  const pixels = raster(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${tall}">${spriteDefs}<g transform="translate(${half + dx} ${halfTall})" fill="${color}">${shape}</g></svg>`,
  );
  const points = [];
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i + 3]) {
      points.push({
        offset:
          4 *
          ((Math.floor(i / (size * 4)) - halfTall) * 764 +
            ((i / 4) % size) -
            half),
        rgba: pixels.subarray(i, i + 4),
      });
    }
  return points;
}
// The streak a too-fast row is drawn as: the full track, wider than a marker sprite.
const streakWidth = travelLength + spriteSize;
// A marker drawn at each quarter-pixel offset, so slow motion glides instead of stepping.
const subpixels = 4;
const sprites = (shape, color, size) =>
  Array.from({ length: subpixels }, (_, k) =>
    sprite(shape, color, size, k / subpixels),
  );
// resvg returns premultiplied pixels, so the sprite color is added as is.
function paint(frame, set, x, y) {
  const step = Math.round(x * subpixels);
  const center = 4 * (764 * Math.round(y) + Math.floor(step / subpixels));
  for (const { offset, rgba } of set[step % subpixels]) {
    const pos = center + offset,
      alpha = rgba[3] / 255;
    for (let k = 0; k < 3; k++)
      frame[pos + k] = rgba[k] + frame[pos + k] * (1 - alpha);
  }
}
export const videoFps = 60;
// Encoder settings, measured on flat chart backgrounds. A key frame each second,
// the finest quantizer and no tolerated skip error hold the background within
// 4 levels of 255 behind a moving marker. The encoder's defaults left trails of
// up to 27. Charts taller than 1200 pixels use a coarser quantizer to bound file size.
const quantizer = (h) => (h > 1200 ? 12 : 10),
  encoderSpeed = 10,
  skipError = 1;
export const videoHeight = (c) =>
  height(c) -
  (c.sweep === false ? sliderHeight : 0) +
  (c.sweep !== undefined ? 20 : 0);
// Everything a clip needs before the first frame: the still background and the marker sprites.
async function stage(chart) {
  await (ready ??= initWasm(rasterModule));
  const background = raster(
    chartSvg(chart, 0, {
      slider: chart.sweep,
      backdrop: true,
      watermark: true,
    }),
    false,
    true,
  );
  const theme = themes[chart.theme ?? "Studio"];
  const icons = chart.rows.map((r, i) =>
    sprites(markerShape(r), theme.colors[i % theme.colors.length]),
  );
  const knob = chart.sweep ? sprites(knobShape(theme), theme.text, 24) : null;
  // Drawn at a whole-pixel center, so one copy serves every frame.
  const streak = chart.rows.map((r, i) => {
    const one = sprite(
      streakShape(travelLength),
      theme.colors[i % theme.colors.length],
      streakWidth,
      0,
      spriteSize,
    );
    return Array(subpixels).fill(one);
  });
  return { background, icons, knob, streak, h: videoHeight(chart) };
}

// Step the markers through one clip. Each frame gets the sprites to draw and where.
function play(chart, { icons, knob, streak }, fps, each) {
  const count = fps * (chart.sweep ? 6 : 4);
  const phases = chart.rows.map(() => 0);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const scale = sweepScale(chart, t);
    // Integrate speed over each frame interval. Changing speed never resets a ball.
    const delta =
      10 ** sweepScale(chart, Math.max(0, (i - 0.5) / (count - 1))) / fps;
    const marks = chart.rows.map((r, j) => {
      if (i)
        phases[j] = (phases[j] + ((delta / (2 * crossing(chart, r))) % 1)) % 1;
      if (streaks(crossing(chart, r) / 10 ** scale, fps))
        return [
          streak[j],
          Math.round(travelCenter),
          rowCenter(chart, j),
          streakWidth,
          spriteSize,
        ];
      return [icons[j], markerX(phases[j]), rowCenter(chart, j), spriteSize];
    });
    if (knob) marks.push([knob, sliderX(scale), sliderY(chart), 24]);
    each(marks);
  }
}

export async function render(chart) {
  const set = await stage(chart);
  const { background, h } = set;
  const poster = raster(chartSvg(chart, 0.37), true, true);
  const codec = new WebAssembly.Instance(encoderModule, {}).exports;
  codec._initialize();
  const input = codec.begin(764, h, videoFps, skipError);
  if (!input) throw Error("Could not initialize chart encoder");
  play(chart, set, videoFps, (marks) => {
    const frame = new Uint8Array(codec.memory.buffer, input, background.length);
    frame.set(background);
    for (const [sprite, x, y] of marks) paint(frame, sprite, x, y);
    if (codec.encode(videoFps, quantizer(h), encoderSpeed))
      throw Error("Chart frame encoding failed");
  });
  const size = codec.finish();
  if (!size) throw Error("MP4 finalization failed");
  return {
    poster,
    video: new Uint8Array(codec.memory.buffer, codec.output(), size).slice(),
  };
}

// GIF timing counts in hundredths of a second, and browsers slow anything faster than 50 a second.
export const gifFps = 25;

// The same clip as a looping GIF. After the first frame, each frame holds only the pixels that changed.
export async function renderGif(chart) {
  const set = await stage(chart);
  const { background, h } = set;
  const w = 764;
  const canvas = background.slice();
  const box = ([, x, y, size, tall = size]) => {
    const half = size / 2,
      halfTall = tall / 2,
      cx = Math.floor(Math.round(x * subpixels) / subpixels),
      cy = Math.round(y);
    return [
      Math.max(0, cx - half),
      Math.max(0, cy - halfTall),
      Math.min(w, cx + half + 1),
      Math.min(h, cy + halfTall + 1),
    ];
  };
  const wipe = ([x0, y0, x1, y1]) => {
    for (let y = y0; y < y1; y++) {
      const from = 4 * (y * w + x0),
        to = 4 * (y * w + x1);
      canvas.set(background.subarray(from, to), from);
    }
  };
  const each = (boxes, visit) => {
    for (const [x0, y0, x1, y1] of boxes)
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) visit(y * w + x);
  };

  // First pass: learn which colors the clip uses.
  const seen = histogram();
  for (let p = 0; p < w * h; p++) seen.add(background, p * 4);
  let last = [];
  play(chart, set, gifFps, (marks) => {
    last.forEach(wipe);
    for (const [sprite, x, y] of marks) paint(canvas, sprite, x, y);
    last = marks.map(box);
    // Moving pixels are few but they are what the eye follows.
    each(last, (p) => seen.add(canvas, p * 4, 4));
  });
  last.forEach(wipe);
  const colors = seen.palette();
  const index = matcher(colors);

  // Second pass: write the frames.
  const out = writer(w, h, colors, 100 / gifFps);
  const shown = new Uint8Array(w * h);
  last = [];
  let first = true;
  play(chart, set, gifFps, (marks) => {
    last.forEach(wipe);
    for (const [sprite, x, y] of marks) paint(canvas, sprite, x, y);
    const now = marks.map(box);
    if (first) {
      for (let p = 0; p < w * h; p++) shown[p] = index(canvas, p * 4);
      out.frame(0, 0, w, h, shown, false);
      first = false;
    } else {
      const dirty = [...last, ...now];
      const x0 = Math.min(...dirty.map((b) => b[0])),
        y0 = Math.min(...dirty.map((b) => b[1])),
        x1 = Math.max(...dirty.map((b) => b[2])),
        y1 = Math.max(...dirty.map((b) => b[3]));
      const patch = new Uint8Array((x1 - x0) * (y1 - y0)).fill(out.transparent);
      each(dirty, (p) => {
        const color = index(canvas, p * 4);
        if (color === shown[p]) return;
        shown[p] = color;
        patch[(((p / w) | 0) - y0) * (x1 - x0) + (p % w) - x0] = color;
      });
      out.frame(x0, y0, x1 - x0, y1 - y0, patch, true);
    }
    last = now;
  });
  return out.finish();
}
