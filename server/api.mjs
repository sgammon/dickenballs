import {
  valid,
  validLink,
  themes,
  units,
  shapes,
  amount,
  crossing,
  focusScale,
} from "../src/chart.mjs";
import {
  render,
  renderGif,
  videoFps,
  videoHeight,
} from "../renderer/video.mjs";

export const apiVersion = "1.0.0";

// The limits the Worker enforces, quoted by the OpenAPI description and the docs.
export const limits = {
  create: { name: "create", quota: 20, window: 60 },
  read: { name: "read", quota: 120, window: 60 },
};

const cors = {
  "access-control-allow-origin": "*",
  "access-control-expose-headers":
    "Location, RateLimit, RateLimit-Policy, Retry-After",
};
const policy = ({ name, quota, window }) => `"${name}";q=${quota};w=${window}`;

export const json = (body, { status = 200, limit, headers } = {}) =>
  new Response(JSON.stringify(body, null, 2) + "\n", {
    status,
    headers: {
      "content-type":
        status < 400
          ? "application/json; charset=utf-8"
          : "application/problem+json; charset=utf-8",
      "x-content-type-options": "nosniff",
      ...cors,
      ...(limit && { "ratelimit-policy": policy(limit) }),
      ...headers,
    },
  });

// RFC 9457 problem details, with a stable code and a hint an agent can act on.
export const problem = (origin, status, code, title, detail, hint, extra) =>
  json(
    {
      type: `${origin}/docs#errors`,
      title,
      status,
      code,
      detail,
      hint,
      ...extra?.body,
    },
    { status, limit: extra?.limit, headers: extra?.headers },
  );

export const preflight = () =>
  new Response(null, {
    status: 204,
    headers: {
      ...cors,
      "access-control-allow-methods": "GET, HEAD, POST, OPTIONS",
      "access-control-allow-headers":
        "Accept, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id",
      "access-control-max-age": "86400",
    },
  });

// The Workers rate limiter only says yes or no, so a remaining count is sent only when it is zero.
export async function limited(request, env, origin, limit) {
  const binding = env[limit.name === "create" ? "CREATE_LIMIT" : "READ_LIMIT"];
  if (!binding) return null;
  const key = request.headers.get("cf-connecting-ip") ?? "local";
  if ((await binding.limit({ key })).success) return null;
  return problem(
    origin,
    429,
    "rate-limited",
    "Too many requests",
    `This address may make ${limit.quota} of these requests every ${limit.window} seconds.`,
    `Wait ${limit.window} seconds, then send the same request again.`,
    {
      limit,
      headers: {
        "retry-after": String(limit.window),
        ratelimit: `"${limit.name}";r=0;t=${limit.window}`,
      },
    },
  );
}

const text = (value, max) =>
  typeof value === "string" &&
  value.trim() &&
  value.length <= max &&
  !/[\x00-\x1f]/.test(value);
const list = (object) =>
  Object.keys(object)
    .map((k) => `"${k}"`)
    .join(", ");

// Fill in what the editor would have sent, so a title and rows are enough.
export function complete(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const c = { ...input };
  if (c.unit === "us") c.unit = "µs";
  c.unit ??= "ms";
  c.theme ??= "Dicken";
  c.sweep ??= false;
  if (c.note === null || c.note === "") delete c.note;
  if (c.link === null || c.link === "") delete c.link;
  if (Array.isArray(c.rows))
    c.rows = c.rows.map((r) =>
      r && typeof r === "object" ? { ...r, shape: r.shape ?? "Circle" } : r,
    );
  if (c.scale === undefined || c.scale === null) {
    // Slow the playback until the fastest row crosses about once a second.
    try {
      const fastest = Math.min(...c.rows.map((r) => crossing(c, r)));
      c.scale = Number.isFinite(fastest) && fastest > 0 ? focusScale(fastest) : 0;
    } catch {
      c.scale = 0;
    }
  }
  return c;
}

// Every reason a chart would be refused, by field, so a caller can fix all of them at once.
export function faults(c) {
  if (!c || typeof c !== "object" || Array.isArray(c))
    return [{ field: "", message: "Send a JSON object." }];
  const out = [];
  const add = (field, message) => out.push({ field, message });
  if (!text(c.title, 64))
    add("title", "Required. Text of 1 to 64 characters on one line.");
  if (!Object.hasOwn(units, c.unit)) add("unit", `Use one of ${list(units)}.`);
  if (c.unit === "Custom") {
    if (!text(c.customUnit, 20))
      add(
        "customUnit",
        'Required when unit is "Custom". Text of 1 to 20 characters, such as "GB/s".',
      );
    if (!["higher", "lower"].includes(c.direction))
      add(
        "direction",
        'Required when unit is "Custom". Use "higher" when a larger value is faster, or "lower".',
      );
  }
  if (!Object.hasOwn(themes, c.theme))
    add("theme", `Use one of ${list(themes)}.`);
  if (typeof c.sweep !== "boolean") add("sweep", "Use true or false.");
  if (!Number.isFinite(c.scale) || Math.abs(c.scale) > 9)
    add("scale", "Use a number from -9 to 9, or leave it out.");
  if (
    c.note !== undefined &&
    (typeof c.note !== "string" ||
      c.note.length > 280 ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(c.note))
  )
    add("note", "Text of at most 280 characters.");
  if (!validLink(c.link))
    add(
      "link",
      "An http or https URL of at most 2048 characters, without a username or password.",
    );
  if (!Array.isArray(c.rows) || c.rows.length < 1 || c.rows.length > 32)
    add("rows", "Required. A list of 1 to 32 rows.");
  else
    c.rows.forEach((r, i) => {
      const at = `rows[${i}]`;
      if (!r || typeof r !== "object") return add(at, "Each row is an object.");
      if (!text(r.name, 40))
        add(at + ".name", "Required. Text of 1 to 40 characters on one line.");
      const n = amount(r);
      if (typeof n !== "number" || !Number.isFinite(n) || n < 1e-18 || n > 1e21)
        add(
          at + ".value",
          "Required. A JSON number greater than zero, from 1e-18 to 1e21.",
        );
      if (!Object.hasOwn(shapes, r.shape))
        add(at + ".shape", `Use one of ${list(shapes)}.`);
    });
  if (!out.length && !valid(c)) add("", "The chart is not valid.");
  return out;
}

// Raise this after changing how a chart is drawn, so stored media is rendered again.
const layout = 4;

export function needsVideoUpdate({ chart, fps, sweepVersion, layoutVersion }) {
  return (
    layoutVersion !== layout ||
    fps !== videoFps ||
    (chart.sweep && sweepVersion !== 2)
  );
}

export async function storeVideo(bucket, id, chart) {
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
      layoutVersion: layout,
    }),
  );
}

// The GIF is made the first time someone asks for it, then kept.
// Making one costs CPU, so `allow` is asked first and may answer with a refusal.
export async function gif(bucket, id, chart, allow) {
  const kept = await bucket.get(id + ".gif");
  if (kept?.customMetadata?.layout === String(layout)) return kept.body;
  const refused = await allow();
  if (refused) return refused;
  const data = await renderGif(chart);
  await bucket.put(id + ".gif", data, {
    customMetadata: { layout: String(layout) },
  });
  return data;
}

// A chart's address is the hash of its settings. The same chart always gets the same link.
export async function store(bucket, c) {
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
  const manifest = await bucket.get(id);
  const created = !manifest;
  if (created || needsVideoUpdate(await manifest.json()))
    await storeVideo(bucket, id, chart);
  return { id, chart, created };
}

// What a caller gets back for a chart: every link to it and the settings behind it.
export function describe(origin, id, chart) {
  const page = `${origin}/c/${id}`;
  return {
    id,
    url: page,
    video: page + "/video.mp4",
    gif: page + "/chart.gif",
    image: page + "/card.png",
    svg: page + "/chart.svg",
    player: page + "/player",
    api: `${origin}/api/v1/charts/${id}`,
    post: "https://x.com/intent/post?url=" + encodeURIComponent(page),
    width: 764,
    height: videoHeight(chart),
    seconds: chart.sweep ? 6 : 4,
    chart,
  };
}

// Read a JSON body, giving up as soon as it passes the size limit.
// A streamed upload has no declared length, so the bytes are counted as they arrive.
export async function read(request, limit = 16384) {
  if (Number(request.headers.get("content-length") ?? 0) > limit)
    return { status: 413 };
  const reader = request.body?.getReader();
  if (!reader) return { status: 400 };
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > limit) {
        await reader.cancel();
        return { status: 413 };
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    return {
      value: JSON.parse(new TextDecoder().decode(bytes.subarray(0, length))),
    };
  } catch {
    return { status: 400 };
  }
}

export async function createChart(request, env, origin) {
  const limit = limits.create;
  const refused = await limited(request, env, origin, limit);
  if (refused) return refused;
  const body = await read(request);
  if (body.status === 413)
    return problem(
      origin,
      413,
      "body-too-large",
      "Request body too large",
      "A chart is at most 16 KB of JSON.",
      "Shorten the title, note or row names, or send fewer rows.",
      { limit },
    );
  if (body.status)
    return problem(
      origin,
      400,
      "invalid-json",
      "Request body is not JSON",
      "The body could not be parsed as JSON.",
      'Send a JSON object with "content-type: application/json", for example {"title":"Cache latency","rows":[{"name":"Disk","value":500},{"name":"Memory","value":250}]}.',
      { limit },
    );
  const input = complete(body.value);
  const errors = faults(input);
  if (errors.length)
    return problem(
      origin,
      422,
      "invalid-chart",
      "Chart is not valid",
      errors.map((e) => (e.field ? e.field + ": " : "") + e.message).join(" "),
      `Fix the listed fields and send the request again. The schema is at ${origin}/openapi.json.`,
      { limit, body: { errors } },
    );
  const { id, chart, created } = await store(env.CHARTS, input);
  return json(describe(origin, id, chart), {
    status: created ? 201 : 200,
    limit,
    headers: { location: `${origin}/api/v1/charts/${id}` },
  });
}

export async function lookup(bucket, id) {
  if (!/^[0-9a-f]{64}$/.test(id ?? "")) return null;
  const manifest = await bucket.get(id);
  return manifest ? (await manifest.json()).chart : null;
}

export async function readChart(request, env, origin, id) {
  const limit = limits.read;
  const refused = await limited(request, env, origin, limit);
  if (refused) return refused;
  const chart = await lookup(env.CHARTS, id);
  if (!chart)
    return problem(
      origin,
      404,
      "chart-not-found",
      "Chart not found",
      "No chart has this id. An id is the 64 lowercase hex characters at the end of a share link.",
      `Create the chart with POST ${origin}/api/v1/charts and use the id it returns.`,
      { limit },
    );
  return json(describe(origin, id, chart), {
    limit,
    headers: { "cache-control": "public, max-age=300" },
  });
}
