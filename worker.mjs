import { chartSvg, valid, height, plotHeight, escape } from "./src/chart.mjs";

import { render, videoFps, videoHeight } from "./renderer/video.mjs";

const error = (status, message) => new Response(message, { status });
const html = (body) =>
  new Response(body, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
    },
  });
async function publish(request, bucket) {
  // Older editor tabs submit a multipart form with a PNG and optional video.
  const multipart = request.headers
    .get("content-type")
    ?.startsWith("multipart/form-data;");
  const limit = multipart ? 4 * 1024 * 1024 : 16384;
  if (Number(request.headers.get("content-length") ?? Infinity) > limit)
    return error(413, "Chart upload exceeds size limit");
  let c;
  try {
    c = multipart
      ? JSON.parse((await request.formData()).get("chart"))
      : await request.json();
  } catch {
    return error(400, "Invalid chart JSON");
  }
  if (!valid(c)) return error(400, "Invalid chart");
  const chart = {
    title: c.title,
    ...(c.note?.trim() && { note: c.note.trim() }),
    ...(c.link && { link: new URL(c.link).href }),
    scale: c.scale,
    sweep: c.sweep ?? false,
    ...(c.unit === "Custom" && {
      customUnit: c.customUnit,
      direction: c.direction,
    }),
    ...(c.theme && { theme: c.theme }),
    ...(c.unit && { unit: c.unit }),
    rows: c.rows.map(({ name, shape, value, ms }) =>
      value === undefined ? { name, shape, ms } : { name, shape, value },
    ),
  };
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(chart)),
  );
  const id = Array.from(new Uint8Array(digest), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  const url = "/c/" + id;
  const manifest = await bucket.get(id);
  if (!manifest || needsVideoUpdate(await manifest.json()))
    await storeVideo(bucket, id, chart);
  return Response.json({ url, hasVideo: true });
}

function needsVideoUpdate({ chart, fps, sweepVersion, layoutVersion }) {
  return (
    layoutVersion !== 3 ||
    fps !== videoFps ||
    (chart.sweep && sweepVersion !== 2)
  );
}

async function storeVideo(bucket, id, chart) {
  const { poster, video } = await render(chart);
  await Promise.all([
    bucket.put(id + ".png", poster),
    bucket.put(id + ".mp4", video),
  ]);
  await bucket.put(
    id,
    JSON.stringify({
      chart,
      ext: "mp4",
      fps: videoFps,
      sweepVersion: 2,
      layoutVersion: 3,
    }),
  );
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    if (pathname === "/telemetry.js") {
      const token = env.POSTHOG_PROJECT_TOKEN;
      return new Response(
        token
          ? `import {start} from "/analytics.js";start(${JSON.stringify(token)});`
          : "",
        {
          headers: {
            "content-type": "text/javascript",
            "cache-control": "no-store",
          },
        },
      );
    }
    if (pathname === "/charts" && request.method === "POST")
      return publish(request, env.CHARTS);
    const match = pathname.match(
      /^\/c\/([0-9a-f]{64})(?:\/(chart\.svg|card\.png|video\.(?:mp4|webm)|player))?$/,
    );
    if (!match) return env.ASSETS.fetch(request);
    if (!["GET", "HEAD"].includes(request.method))
      return error(405, "Use GET or HEAD");
    const [, id, asset] = match;
    const manifest = await env.CHARTS.get(id);
    if (!manifest) return error(404, "Chart not found");
    const snapshot = await manifest.json();
    const { chart, ext } = snapshot;
    const base = origin + "/c/" + id,
      title = escape(chart.title),
      h = videoHeight(chart);
    if (asset === "chart.svg")
      return new Response(chartSvg(chart), {
        headers: {
          "content-type": "image/svg+xml",
          "content-security-policy": "default-src 'none'",
        },
      });
    if (asset === "card.png" || asset?.startsWith("video.")) {
      if (asset.startsWith("video.") && asset !== "video." + ext)
        return error(404, "Video not found");
      if (
        (asset === "video.mp4" || asset === "card.png") &&
        chart.sweep !== undefined &&
        needsVideoUpdate(snapshot)
      )
        await storeVideo(env.CHARTS, id, chart);
      const suffix = asset.split(".")[1];
      const obj = await env.CHARTS.get(id + "." + suffix, {
        range: request.headers,
      });
      if (!obj) return error(404, "Media not found");
      const headers = {
        "content-type": suffix === "png" ? "image/png" : "video/" + suffix,
        "accept-ranges": "bytes",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'",
      };
      const r = obj.range;
      if (request.headers.has("range") && r && "length" in r) {
        headers["content-range"] =
          `bytes ${r.offset}-${r.offset + r.length - 1}/${obj.size}`;
        headers["content-length"] = r.length;
      } else headers["content-length"] = obj.size;
      return new Response(request.method === "HEAD" ? null : obj.body, {
        status: headers["content-range"] ? 206 : 200,
        headers,
      });
    }
    if (asset === "player")
      return html(
        `<!doctype html><meta name="viewport" content="width=device-width"><title>${title}</title><script type="module" src="/telemetry.js"></script><style>*{margin:0}body{background:#17221c}video,img{display:block;width:100%;height:100vh;object-fit:contain}</style>${ext ? `<video src="${base}/video.${ext}" poster="${base}/card.png" controls autoplay muted loop playsinline></video>` : `<img src="${base}/chart.svg" alt="${title}">`}`,
      );
    const graphic =
      chart.sweep === undefined
        ? `<img src="${base}/chart.svg" alt="${title}">`
        : `<div class="graphic"><div class="drawing">${chartSvg(chart)}</div><input type="range" aria-label="Playback speed" min="-9" max="9" step="0.001" value="${chart.scale}" style="top:${(100 * (plotHeight(chart) - 28)) / height(chart)}%"></div><script type="application/json" id="chart-settings">${JSON.stringify(chart).replaceAll("<", "\\u003c")}</script><script type="module" src="/viewer.mjs"></script>`;
    return html(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Dicken Balls</title><meta property="og:title" content="${title}"><meta property="og:url" content="${base}"><meta property="og:image" content="${base}/card.png"><meta name="twitter:image" content="${base}/card.png"><meta name="twitter:title" content="${title}"><meta name="twitter:card" content="${ext ? "player" : "summary_large_image"}">${ext ? `<meta property="og:type" content="video.other"><meta property="og:video" content="${base}/video.${ext}"><meta property="og:video:type" content="video/${ext}"><meta property="og:video:width" content="764"><meta property="og:video:height" content="${h}"><meta name="twitter:player" content="${base}/player"><meta name="twitter:player:stream" content="${base}/video.${ext}"><meta name="twitter:player:stream:content_type" content="video/${ext}"><meta name="twitter:player:width" content="764"><meta name="twitter:player:height" content="${h}">` : ""}<link rel="stylesheet" href="/styles.css"><script type="module" src="/telemetry.js"></script></head><body><header><b class="brand">Dicken Balls Charts</b><a href="/">Chart studio ↗</a></header><main><h1>${title}</h1><div class="preview">${graphic}</div>${ext ? "<p>Paste this page’s link into a tweet to show the chart as a video card.</p>" : ""}<footer>${chart.link ? `<a data-results-link class="primary" href="${escape(chart.link)}" rel="noopener noreferrer">View benchmark results ↗</a>` : ""}${ext ? `<a href="${base}/video.${ext}" download>Download video</a>` : ""}<a href="${base}/card.png" download>Download card</a><a href="${base}/chart.svg" download>Download SVG</a></footer></main></body></html>`,
    );
  },
};
