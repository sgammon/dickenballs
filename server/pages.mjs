import { escape } from "../src/chart.mjs";
import { brandMark } from "../ui/lib/brand.mjs";
import { buttonVariants } from "../ui/lib/variants.mjs";
import { about, docs, privacy, missing, summary } from "./content.mjs";

// Markdown wins only when the caller lists it and does not rank HTML above it.
export function wantsMarkdown(request) {
  const accept = (request.headers.get("accept") ?? "").toLowerCase();
  const weight = (type) => {
    for (const part of accept.split(",")) {
      const [name, ...params] = part.split(";").map((s) => s.trim());
      if (name !== type) continue;
      const q = params.find((p) => p.startsWith("q="));
      return q ? Number(q.slice(2)) || 0 : 1;
    }
    return 0;
  };
  const markdown = weight("text/markdown");
  return markdown > 0 && markdown >= weight("text/html");
}

const discovery =
  '</.well-known/api-catalog>; rel="api-catalog", </openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json", </docs>; rel="service-doc", </llms.txt>; rel="describedby"; type="text/plain"';

export const markdown = (body, status = 200, headers) =>
  new Response(body, {
    status,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      vary: "Accept",
      "x-content-type-options": "nosniff",
      "access-control-allow-origin": "*",
      link: discovery,
      ...headers,
    },
  });

export const html = (body, status = 200, headers) =>
  new Response(body, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      vary: "Accept",
      "x-content-type-options": "nosniff",
      link: discovery,
      ...headers,
    },
  });

const inline = (source) =>
  source
    .split(/(`[^`]+`)/)
    .map((part) =>
      part.startsWith("`") && part.endsWith("`") && part.length > 2
        ? `<code>${escape(part.slice(1, -1))}</code>`
        : escape(part)
            .replace(
              /\[([^\]]+)\]\(([^)\s]+)\)/g,
              (_, label, href) => `<a href="${href}">${label}</a>`,
            )
            .replace(
              /(^|\s)(https?:\/\/[^\s<]*[^\s<.,;:)])/g,
              '$1<a href="$2">$2</a>',
            )
            .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"),
    )
    .join("");

const slug = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Enough Markdown for this site's own pages: headings, paragraphs, lists, code and links.
export function render(source) {
  const out = [];
  const lines = source.trim().split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code = [];
      while (++i < lines.length && !lines[i].startsWith("```"))
        code.push(lines[i]);
      // A block that scrolls sideways has to be reachable by keyboard.
      out.push(
        `<pre tabindex="0" role="region" aria-label="Code example"><code>${escape(code.join("\n"))}</code></pre>`,
      );
    } else if (/^#{1,3} /.test(line)) {
      const level = line.indexOf(" "),
        heading = line.slice(level + 1);
      out.push(
        `<h${level} id="${slug(heading)}">${inline(heading)}</h${level}>`,
      );
    } else if (/^(- |\d+\. )/.test(line)) {
      const tag = line.startsWith("- ") ? "ul" : "ol";
      const items = [];
      for (; i < lines.length && /^(- |\d+\. )/.test(lines[i]); i++)
        items.push(`<li>${inline(lines[i].replace(/^(- |\d+\. )/, ""))}</li>`);
      i--;
      out.push(`<${tag}>${items.join("")}</${tag}>`);
    } else if (line.trim()) {
      const text = [line];
      while (
        i + 1 < lines.length &&
        lines[i + 1].trim() &&
        !/^(#{1,3} |- |\d+\. |```)/.test(lines[i + 1])
      )
        text.push(lines[++i]);
      out.push(`<p>${inline(text.join(" "))}</p>`);
    }
  }
  return out.join("");
}

const column = "mx-auto max-w-[1360px] px-4 sm:px-6";
const row = column + " flex";
// Keeps the footer below the fold, so a late font swap above it never shifts what is on screen.
export const tall = "min-h-[calc(100dvh-3.5rem)]";

export const header = `<header class="border-be"><div class="${row} h-14 items-center justify-between gap-4"><a href="/" class="flex items-center gap-3 font-bold no-underline select-none">${brandMark}Dicken Balls</a><a class="${buttonVariants({ variant: "outline", size: "sm" })}" href="/">Make a chart</a></div></header>`;

// The same closing words on every page, and the only part of the home page that needs no script.
export const footer = `<footer class="border-bs"><div class="${row} flex-wrap gap-x-16 gap-y-8 py-10"><div class="prose max-w-[64ch] flex-[3_1_24rem]"><h2 id="how-it-works">How it works</h2><p>Enter a name and a number for each thing you measured. Each row becomes a ball that crosses its track at the speed of its number, so a result that is four times faster makes four trips while the other makes one. Create a share link and the chart is rendered as a short video, a GIF, a PNG and an SVG. Posted on X, the link plays the video under your text.</p><h2 id="agents">Use it from an agent or a script</h2><p>Send the same chart as JSON to <code>POST /api/v1/charts</code> and the answer holds the share link and the links to each file. It is free and needs no account or key. The <a href="/docs">API guide</a>, the <a href="/openapi.json">OpenAPI description</a> and <a href="/llms.txt">llms.txt</a> describe it, and <code>/mcp</code> offers the same as tools.</p></div><nav aria-label="Site" class="flex-[1_1_10rem]"><ul class="grid gap-2"><li><a href="/">Chart editor</a></li><li><a href="/docs">API guide</a></li><li><a href="/openapi.json">OpenAPI description</a></li><li><a href="/llms.txt">llms.txt</a></li><li><a href="/about">About</a></li><li><a href="/privacy">Privacy</a></li></ul></nav></div></footer>`;

export function shell(origin, { title, description, path, head = "", main }) {
  const address = origin + path;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${address}">${head}<link rel="icon" href="/favicon.svg" type="image/svg+xml"><script src="/mode.js"></script><link rel="stylesheet" href="/styles.css"><script type="module" src="/telemetry.js"></script></head><body>${header}${main}${footer}</body></html>`;
}

const social = (origin, title, description, path) =>
  `<meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="${origin + path}"><meta property="og:type" content="website"><meta property="og:image" content="${origin}/og.png"><meta name="twitter:card" content="summary_large_image">`;

const article = (origin, path, title, description, source, status) =>
  html(
    shell(origin, {
      title: `${title} · Dicken Balls`,
      description,
      path,
      head: social(origin, title, description, path),
      main: `<main class="${column} ${tall} py-8 sm:py-12"><article class="prose max-w-[76ch]">${render(source)}</article></main>`,
    }),
    status,
  );

const documents = {
  "/docs": {
    title: "Dicken Balls API",
    description:
      "Create bouncing-ball benchmark charts over HTTP: one POST with a title and rows returns a share link, a video, a GIF, a PNG and an SVG.",
    source: docs,
  },
  "/about": {
    title: "About Dicken Balls",
    description:
      "What Dicken Balls is, what it draws, how share links are stored and how the site is built.",
    source: about,
  },
  "/privacy": {
    title: "Privacy",
    description:
      "What Dicken Balls stores when you publish a chart, what its analytics record and what stays in your browser.",
    source: privacy,
  },
};

export function document(request, origin, path) {
  const entry = documents[path];
  if (!entry) return null;
  const source = entry.source(origin);
  return wantsMarkdown(request)
    ? markdown(source)
    : article(origin, path, entry.title, entry.description, source);
}

export function notFound(request, origin) {
  const source = missing(origin);
  const headers = { "x-robots-tag": "noindex", "cache-control": "no-store" };
  if (wantsMarkdown(request)) return markdown(source, 404, headers);
  const page = article(origin, "/", "Page not found", summary, source, 404);
  for (const [k, v] of Object.entries(headers)) page.headers.set(k, v);
  return page;
}
