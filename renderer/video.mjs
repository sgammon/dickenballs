import { Resvg, initWasm } from "@resvg/resvg-wasm";
import rasterModule from "@resvg/resvg-wasm/index_bg.wasm";
import encoderModule from "./encoder.wasm";
import mono from "./LiberationMono-Regular.ttf";
import monoBold from "./LiberationMono-Bold.ttf";
import font from "./LiberationSans-Regular.ttf";
import {
  chartSvg,
  crossing,
  height,
  plotHeight,
  markerX,
  markerShape,
  rowCenter,
  spriteDefs,
  sliderX,
  sweepScale,
  themes,
} from "../src/chart.mjs";

let ready;
function raster(svg, png = false, text = false) {
  const tree = new Resvg(
    svg,
    text
      ? {
          font: {
            fontBuffers: (svg.includes("Liberation Mono")
              ? [mono, monoBold]
              : [font]
            ).map((f) => new Uint8Array(f)),
            defaultFontFamily: "Liberation Sans",
            sansSerifFamily: "Liberation Sans",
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
function sprite(shape, color, size = 24) {
  const half = size / 2;
  const pixels = raster(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${size > 24 ? spriteDefs : ""}<g transform="translate(${half} ${half})" fill="${color}">${shape}</g></svg>`,
  );
  const points = [];
  for (let i = 0; i < pixels.length; i += 4)
    if (pixels[i + 3]) {
      points.push({
        offset:
          4 *
          ((Math.floor(i / (size * 4)) - half) * 764 + ((i / 4) % size) - half),
        rgba: pixels.subarray(i, i + 4),
      });
    }
  return points;
}
function paint(frame, points, x, y) {
  const center = 4 * (764 * Math.round(y) + Math.round(x));
  for (const { offset, rgba } of points) {
    const pos = center + offset,
      alpha = rgba[3] / 255;
    for (let k = 0; k < 3; k++)
      frame[pos + k] = rgba[k] * alpha + frame[pos + k] * (1 - alpha);
  }
}
export const videoFps = 60;
export const videoHeight = (c) =>
  height(c) - (c.sweep === false ? 48 : 0) + (c.sweep !== undefined ? 20 : 0);
export async function render(chart) {
  await (ready ??= initWasm(rasterModule));
  const poster = raster(chartSvg(chart, 0.37), true, true);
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
    sprite(
      markerShape(chart, r),
      theme.colors[i % theme.colors.length],
      chart.theme === "Dicken" ? 84 : 24,
    ),
  );
  const knob = chart.sweep ? sprite('<circle r="7"/>', theme.text) : null;
  const codec = new WebAssembly.Instance(encoderModule, {}).exports;
  codec._initialize();
  const h = videoHeight(chart);
  const input = codec.begin(764, h);
  if (!input) throw Error("Could not initialize chart encoder");
  const fps = videoFps,
    count = fps * (chart.sweep ? 6 : 4);
  const phases = chart.rows.map(() => 0);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const scale = sweepScale(chart, t);
    // Integrate speed over each frame interval. Changing speed never resets a ball.
    const delta =
      10 ** sweepScale(chart, Math.max(0, (i - 0.5) / (count - 1))) / fps;
    const frame = new Uint8Array(codec.memory.buffer, input, background.length);
    frame.set(background);
    chart.rows.forEach((r, j) => {
      if (i)
        phases[j] = (phases[j] + ((delta / (2 * crossing(chart, r))) % 1)) % 1;
      paint(frame, icons[j], markerX(phases[j], chart), rowCenter(chart, j));
    });
    if (knob) paint(frame, knob, sliderX(scale), plotHeight(chart) - 28);
    if (codec.encode(fps)) throw Error("Chart frame encoding failed");
  }
  const size = codec.finish();
  if (!size) throw Error("MP4 finalization failed");
  return {
    poster,
    video: new Uint8Array(codec.memory.buffer, codec.output(), size).slice(),
  };
}
