import {
  chartSvg,
  sliderOverlay,
  escape,
  themes,
  amount,
  unitLabel,
  valid,
} from "./src/chart.mjs";
import { exampleAt } from "./src/examples.mjs";
import { brandMark } from "./ui/lib/brand.mjs";
import { buttonVariants } from "./ui/lib/variants.mjs";
import {
  formats,
  formatClass,
  groupClass,
  labelClass,
} from "./ui/lib/downloads.mjs";
import { videoHeight } from "./renderer/video.mjs";
import {
  createChart,
  describe,
  gif,
  limited,
  limits,
  needsVideoUpdate,
  preflight,
  problem,
  readChart,
  store,
  storeVideo,
} from "./server/api.mjs";
import {
  apiCatalog,
  home,
  jsonLd,
  llms,
  openapi,
  robots,
  serverCard,
  site,
  sitemap,
} from "./server/content.mjs";
import { mcp } from "./server/mcp.mjs";
import {
  document,
  footer,
  githubLink,
  html,
  markdown,
  notFound,
  shell,
  tall,
  wantsMarkdown,
} from "./server/pages.mjs";

const error = (status, message) => new Response(message, { status });
const file = (body, type, extra) =>
  new Response(body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
      ...extra,
    },
  });
const data = (value, type) => file(JSON.stringify(value, null, 2) + "\n", type);

// The editor's own publish call. It answers with a path, as older editor tabs expect.
async function publish(request, env, origin) {
  const refused = await limited(request, env, origin, limits.create);
  if (refused) return refused;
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
  const { id } = await store(env.CHARTS, c);
  return Response.json({ url: "/c/" + id, hasVideo: true });
}

// The files that tell an agent what this site is and how to call it.
const discovery = {
  "/llms.txt": (origin) => file(llms(origin), "text/plain; charset=utf-8"),
  "/robots.txt": (origin) => file(robots(origin), "text/plain; charset=utf-8"),
  "/sitemap.xml": (origin) =>
    file(sitemap(origin), "application/xml; charset=utf-8"),
  "/openapi.json": (origin) =>
    data(openapi(origin), "application/vnd.oai.openapi+json;version=3.1; charset=utf-8"),
  "/.well-known/api-catalog": (origin) =>
    file(
      JSON.stringify(apiCatalog(origin), null, 2) + "\n",
      'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"; charset=utf-8',
      {
        link: `<${origin}/.well-known/api-catalog>; rel="api-catalog", <${origin}/openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"`,
      },
    ),
  "/.well-known/mcp/server-card.json": (origin) =>
    data(serverCard(origin), "application/json; charset=utf-8"),
};

// The editor page is a static file. The Worker adds the parts every page shares.
// The editor, or at /t/<slug> the editor opened on that example, titled for sharing.
async function editor(request, env, origin, example) {
  if (wantsMarkdown(request)) return markdown(home(origin));
  const asset = await env.ASSETS.fetch(new Request(origin + "/"));
  if (asset.status !== 200) return asset;
  const structured = `<script type="application/ld+json">${JSON.stringify(jsonLd(site)).replaceAll("<", "\\u003c")}</script>`;
  let rewriter = new HTMLRewriter();
  if (example) {
    const url = site + "/t/" + example.slug;
    const text = `${example.title}: a bouncing-ball comparison to edit and share. ${example.credit}.`;
    const set = (selector, attribute, value) =>
      (rewriter = rewriter.on(selector, {
        element: (e) => e.setAttribute(attribute, value),
      }));
    rewriter = rewriter.on("title", {
      element: (e) => e.setInnerContent(`${example.title} · Dicken Balls`),
    });
    set('link[rel="canonical"]', "href", url);
    set('meta[property="og:url"]', "content", url);
    set('meta[property="og:title"]', "content", example.title);
    set('meta[name="description"]', "content", text);
    set('meta[property="og:description"]', "content", text);
  }
  const page = rewriter
    .on('meta[name="is-agentic-site-type"]', {
      element: (e) => e.after(structured, { html: true }),
    })
    .on("span[data-brand]", {
      element: (e) => e.setInnerContent(brandMark, { html: true }),
    })
    .on("span[data-github]", {
      element: (e) => e.replace(githubLink, { html: true }),
    })
    .on("footer[data-shared]", {
      element: (e) => e.replace(footer, { html: true }),
    })
    .transform(asset);
  return html(page.body, 200, { "cache-control": "no-cache" });
}

// A share link read as Markdown: the numbers behind the picture.
function chartMarkdown(origin, id, chart) {
  const links = describe(origin, id, chart);
  const unit = unitLabel(chart);
  return `# ${chart.title}

A bouncing-ball benchmark chart made with Dicken Balls. The first row is the baseline.

| Row | Value |
| --- | --- |
${chart.rows.map((r) => `| ${r.name.replaceAll("|", "\\|")} | ${amount(r)} ${unit} |`).join("\n")}
${chart.note ? `\n${chart.note}\n` : ""}${chart.link ? `\nFull results: ${chart.link}\n` : ""}
- Share link: ${links.url}
- Video: ${links.video}
- GIF: ${links.gif}
- Image: ${links.image}
- SVG: ${links.svg}
- Settings as JSON: ${links.api}
- Make your own: ${origin}/llms.txt
`;
}

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url);
    const reading = ["GET", "HEAD"].includes(request.method);
    if (pathname === "/telemetry.js") {
      const token = env.POSTHOG_PROJECT_TOKEN;
      // Analytics load once the page is idle, so they never hold up the editor.
      return new Response(
        token
          ? `const go=()=>import("/analytics.js").then((m)=>m.start(${JSON.stringify(token)}));const idle=()=>(window.requestIdleCallback??setTimeout)(go);document.readyState==="complete"?idle():addEventListener("load",idle,{once:true});`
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
      return publish(request, env, origin);

    if (pathname === "/mcp" || pathname.startsWith("/api/")) {
      if (request.method === "OPTIONS") return preflight();
      if (pathname === "/mcp") return mcp(request, env, origin);
      const id = pathname.match(/^\/api\/v1\/charts\/([^/]+)$/)?.[1];
      const known = pathname === "/api/v1/charts" || id;
      const allowed = id ? reading : request.method === "POST";
      if (known && !allowed)
        return problem(
          origin,
          405,
          "method-not-allowed",
          "Method not allowed",
          `${request.method} is not supported on ${pathname}.`,
          id
            ? "Use GET to read a chart."
            : `Use POST with a JSON body to create a chart. To read one, use GET ${origin}/api/v1/charts/{id}.`,
          { headers: { allow: id ? "GET, HEAD, OPTIONS" : "POST, OPTIONS" } },
        );
      if (id) return readChart(request, env, origin, id);
      if (known) return createChart(request, env, origin);
      return problem(
        origin,
        404,
        "not-found",
        "No such API path",
        `${pathname} is not part of the API.`,
        `The API has two operations: POST ${origin}/api/v1/charts and GET ${origin}/api/v1/charts/{id}. See ${origin}/openapi.json.`,
      );
    }

    if (reading) {
      if (pathname === "/") return editor(request, env, origin);
      const example = exampleAt(pathname);
      if (example) return editor(request, env, origin, example);
      if (discovery[pathname]) return discovery[pathname](origin);
      if (pathname === "/developers")
        return Response.redirect(origin + "/docs", 308);
      const page = document(request, origin, pathname);
      if (page) return page;
    }

    const match = pathname.match(
      /^\/c\/([0-9a-f]{64})(?:\/(chart\.svg|chart\.gif|card\.png|video\.(?:mp4|webm)|player))?$/,
    );
    if (!match) {
      const asset = await env.ASSETS.fetch(request);
      return asset.status === 404 ? notFound(request, origin) : asset;
    }
    if (!reading) return error(405, "Use GET or HEAD");
    const [, id, asset] = match;
    const manifest = await env.CHARTS.get(id);
    if (!manifest) return notFound(request, origin);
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
    if (asset === "chart.gif") {
      if (!ext) return error(404, "This chart has no animation");
      const made = await gif(env.CHARTS, id, chart, () =>
        limited(request, env, origin, limits.create),
      );
      if (made instanceof Response) return made;
      return new Response(made, {
        headers: {
          "content-type": "image/gif",
          "cache-control": "public, max-age=3600",
          "x-content-type-options": "nosniff",
          "content-security-policy": "default-src 'none'",
        },
      });
    }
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
        `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title}</title><script type="module" src="/telemetry.js"></script><style>*{margin:0}body{background:${themes[chart.theme ?? "Studio"].bg}}video,img{display:block;width:100%;height:100vh;object-fit:contain}</style>${ext ? `<video src="${base}/video.${ext}" poster="${base}/card.png" controls autoplay muted loop playsinline></video>` : `<img src="${base}/chart.svg" alt="${title}">`}`,
      );
    const alternate = {
      link: `<${origin}/api/v1/charts/${id}>; rel="alternate"; type="application/json", </llms.txt>; rel="describedby"; type="text/plain"`,
    };
    if (wantsMarkdown(request))
      return markdown(chartMarkdown(origin, id, chart), 200, alternate);
    const graphic =
      chart.sweep === undefined
        ? `<img src="${base}/chart.svg" alt="${title}">`
        : `<div class="drawing">${chartSvg(chart)}</div><input type="range" aria-label="Playback speed" min="-9" max="9" step="0.001" value="${chart.scale}" style="${Object.entries(
            sliderOverlay(chart),
          )
            .map(([k, v]) => k + ":" + v)
            .join(
              ";",
            )}"><script type="application/json" id="chart-settings">${JSON.stringify(chart).replaceAll("<", "\\u003c")}</script><script type="module" src="/viewer.mjs"></script>`;
    const icon = (path) =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
    const download = icon(
      '<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',
    );
    const outline = buttonVariants({ variant: "outline" });
    const description = `${chart.rows
      .slice(0, 4)
      .map((r) => `${r.name}: ${amount(r)} ${unitLabel(chart)}`)
      .join(", ")}${chart.rows.length > 4 ? ", and more" : ""}. A bouncing-ball benchmark chart.`;
    const meta = [
      `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${escape(description)}">`,
      `<meta property="og:url" content="${base}">`,
      `<meta property="og:image" content="${base}/card.png">`,
      `<meta name="twitter:image" content="${base}/card.png">`,
      `<meta name="twitter:title" content="${title}">`,
      `<meta name="twitter:card" content="${ext ? "player" : "summary_large_image"}">`,
      `<link rel="alternate" type="application/json" href="${origin}/api/v1/charts/${id}">`,
      ...(ext
        ? [
            `<meta property="og:type" content="video.other">`,
            `<meta property="og:video" content="${base}/video.${ext}">`,
            `<meta property="og:video:type" content="video/${ext}">`,
            `<meta property="og:video:width" content="764">`,
            `<meta property="og:video:height" content="${h}">`,
            `<meta name="twitter:player" content="${base}/player">`,
            `<meta name="twitter:player:stream" content="${base}/video.${ext}">`,
            `<meta name="twitter:player:stream:content_type" content="video/${ext}">`,
            `<meta name="twitter:player:width" content="764">`,
            `<meta name="twitter:player:height" content="${h}">`,
          ]
        : [`<meta property="og:type" content="website">`]),
    ].join("");
    const actions = [
      ext &&
        `<a class="${buttonVariants()}" href="https://x.com/intent/post?url=${encodeURIComponent(base)}" target="_blank" rel="noopener noreferrer">${icon('<path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"/><path d="m21.854 2.147-10.94 10.939"/>')}Post on X</a>`,
      chart.link &&
        `<a data-results-link class="${ext ? outline : buttonVariants()}" href="${escape(chart.link)}" rel="noopener noreferrer">View benchmark results${icon('<path d="M7 7h10v10"/><path d="M7 17 17 7"/>')}</a>`,
      `<div class="${groupClass} h-9" role="group" aria-label="Download"><span class="${labelClass}">${download}<span class="max-sm:sr-only">Download</span></span>${formats
        .filter((f) => ext || !/mp4|gif/.test(f.file))
        .map(
          (f) =>
            `<a class="${formatClass}" href="${base}/${f.file}" download="${f.file}" aria-label="${f.name}">${f.label}</a>`,
        )
        .join("")}</div>`,
    ]
      .filter(Boolean)
      .join("");
    return html(
      shell(origin, {
        title: `${title} · Dicken Balls`,
        description,
        path: "/c/" + id,
        head: meta,
        main: `<main class="mx-auto ${tall} max-w-[814px] px-4 py-8 sm:px-6 sm:py-12"><h1 class="text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">${title}</h1><figure class="graphic mbs-6 overflow-clip rounded-xl border">${graphic}</figure><div class="mbs-5 flex flex-wrap gap-2">${actions}</div>${ext ? `<p class="mbs-5 max-w-[62ch] text-muted-foreground">Post this page’s link on X and the chart plays as a video under your text.</p>` : ""}</main>`,
      }),
      200,
      alternate,
    );
  },
};
