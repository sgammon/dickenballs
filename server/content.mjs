import { themes, units, shapes, seed } from "../src/chart.mjs";
import { examples } from "../src/examples.mjs";
import { apiVersion, limits } from "./api.mjs";

export const site = "https://dickenballs.xyz";
export const updated = "2026-12-05";
export const summary =
  "Dicken Balls turns benchmark numbers into a bouncing-ball comparison chart and gives back a share link with a video, a GIF, an image and an SVG.";

const example = {
  title: seed.title,
  unit: seed.unit,
  rows: seed.rows.map(({ name, value }) => ({ name, value })),
};
const exampleJson = JSON.stringify(example);
const limitLine = ({ quota, window }) =>
  `${quota} requests every ${window} seconds for each address`;

// One schema for the OpenAPI description and the MCP tool.
export const chartSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "rows"],
  properties: {
    title: {
      type: "string",
      minLength: 1,
      maxLength: 64,
      description: "Chart heading, on one line.",
    },
    rows: {
      type: "array",
      minItems: 1,
      maxItems: 32,
      description:
        "One row for each thing measured. The first row is the baseline that the others are compared with.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "value"],
        properties: {
          name: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            description: "Label for the row. Labels over 25 characters are cut off in the drawing.",
          },
          value: {
            type: "number",
            minimum: 1e-18,
            maximum: 1e21,
            description: "The measurement, in the chart's unit.",
          },
          shape: {
            type: "string",
            enum: Object.keys(shapes),
            default: "Circle",
            description: "Shape of the moving marker.",
          },
        },
      },
    },
    unit: {
      type: "string",
      enum: Object.keys(units),
      default: "ms",
      description:
        'What the values measure. With ns, µs, ms or s a value is the time one crossing takes, so smaller is faster. With RPS a value is crossings per second, so larger is faster. "Custom" takes any unit name in customUnit. "us" is accepted for "µs".',
    },
    customUnit: {
      type: "string",
      minLength: 1,
      maxLength: 20,
      description: 'Unit label such as "GB/s". Required when unit is "Custom".',
    },
    direction: {
      type: "string",
      enum: ["higher", "lower"],
      description:
        'Whether a higher or a lower value is faster. Required when unit is "Custom".',
    },
    theme: {
      type: "string",
      enum: Object.keys(themes),
      default: "Dicken",
      description:
        "Color palette. Dicken and Classic are light, Midnight and Studio are dark.",
    },
    scale: {
      type: "number",
      minimum: -9,
      maximum: 9,
      description:
        "Playback speed as a power of ten: 0 plays in real time, -3 plays a thousand times slower. Leave it out and the fastest row crosses about once a second.",
    },
    sweep: {
      type: "boolean",
      default: false,
      description:
        "false gives a four-second video at one speed. true gives a ten-second video that draws a speed slider and sweeps through slower and faster speeds. A tall chart pans down and back up under its title and slider.",
    },
    note: {
      type: "string",
      maxLength: 280,
      description: "Method or hardware notes, printed under the chart.",
    },
    link: {
      type: "string",
      format: "uri",
      maxLength: 2048,
      description:
        "http or https address of the full results. Printed under the chart and shown as a button on the share page.",
    },
  },
};

const rateHeaders = {
  "RateLimit-Policy": {
    description:
      'The limit that applies, as an IETF structured field, for example "create";q=20;w=60.',
    schema: { type: "string" },
  },
};
const problemResponse = (description, limited) => ({
  description,
  headers: {
    ...rateHeaders,
    ...(limited && {
      "Retry-After": {
        description: "Seconds to wait before the next request.",
        schema: { type: "integer" },
      },
      RateLimit: {
        description: 'Remaining quota and reset time, for example "create";r=0;t=60.',
        schema: { type: "string" },
      },
    }),
  },
  content: {
    "application/problem+json": {
      schema: { $ref: "#/components/schemas/Problem" },
    },
  },
});
const chartResponse = (description, location) => ({
  description,
  headers: {
    ...rateHeaders,
    ...(location && {
      Location: {
        description: "Address of the chart in this API.",
        schema: { type: "string", format: "uri" },
      },
    }),
  },
  content: {
    "application/json": { schema: { $ref: "#/components/schemas/Chart" } },
  },
});

export const openapi = (origin) => ({
  openapi: "3.1.0",
  info: {
    title: "Dicken Balls API",
    version: apiVersion,
    summary: "Create bouncing-ball benchmark charts and read them back.",
    description: [
      summary,
      "The API is free and needs no account or key.",
      "Versioning: the major version is in the path. A change that would break a caller goes to a new path such as /api/v2, and /api/v1 keeps working. If a version is ever retired, its responses carry Deprecation (RFC 9745) and Sunset (RFC 8594) headers first. No retirement of /api/v1 is planned.",
      `Rate limits: creating charts allows ${limitLine(limits.create)}, reading allows ${limitLine(limits.read)}. Every response names its limit in RateLimit-Policy. A 429 adds RateLimit and Retry-After.`,
      "Errors are RFC 9457 problem details with a stable code and a hint.",
    ].join("\n\n"),
  },
  externalDocs: { description: "API guide", url: `${origin}/docs` },
  servers: [{ url: origin, description: "Production" }],
  security: [],
  tags: [{ name: "Charts", description: "Benchmark charts and their media." }],
  paths: {
    "/api/v1/charts": {
      post: {
        operationId: "createChart",
        tags: ["Charts"],
        summary: "Create a chart",
        description:
          "Renders the chart as a video, a GIF, a PNG and an SVG, and returns the share link with the links to each file. The same chart always returns the same link, so repeating a request is safe. Rendering takes one to ten seconds.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ChartInput" },
              example,
            },
          },
        },
        responses: {
          200: chartResponse("This chart already existed. Its links are returned.", true),
          201: chartResponse("The chart was rendered and stored.", true),
          400: problemResponse("The body is not JSON."),
          413: problemResponse("The body is over 16 KB."),
          422: problemResponse("A field is missing or out of range. `errors` lists each one."),
          429: problemResponse("Too many requests.", true),
        },
      },
    },
    "/api/v1/charts/{id}": {
      get: {
        operationId: "getChart",
        tags: ["Charts"],
        summary: "Read a chart",
        description:
          "Returns the settings a chart was made from, with the links to its page, video, GIF, PNG and SVG.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            description: "The 64 hex characters at the end of a share link.",
            schema: { type: "string", pattern: "^[0-9a-f]{64}$" },
          },
        ],
        responses: {
          200: chartResponse("The chart."),
          404: problemResponse("No chart has this id."),
          429: problemResponse("Too many requests.", true),
        },
      },
    },
  },
  components: {
    schemas: {
      ChartInput: chartSchema,
      Chart: {
        type: "object",
        required: [
          "id",
          "url",
          "video",
          "gif",
          "image",
          "svg",
          "player",
          "api",
          "post",
          "width",
          "height",
          "seconds",
          "chart",
        ],
        properties: {
          id: {
            type: "string",
            pattern: "^[0-9a-f]{64}$",
            description: "SHA-256 of the chart settings.",
          },
          url: {
            type: "string",
            format: "uri",
            description:
              "Share link. Posted on X or another site that reads link cards, it plays the video.",
          },
          video: { type: "string", format: "uri", description: "H.264 MP4, 60 frames per second." },
          gif: { type: "string", format: "uri", description: "Looping GIF, 25 frames per second. Made on first request." },
          image: { type: "string", format: "uri", description: "PNG still of the chart." },
          svg: { type: "string", format: "uri", description: "SVG still of the chart." },
          player: { type: "string", format: "uri", description: "Page that holds only the video, for embedding." },
          api: { type: "string", format: "uri", description: "This chart in the API." },
          post: {
            type: "string",
            format: "uri",
            description: "Opens X with a new post that carries the share link.",
          },
          width: { type: "integer", description: "Video width in pixels." },
          height: { type: "integer", description: "Video height in pixels." },
          seconds: { type: "integer", enum: [4, 6], description: "Video length." },
          chart: {
            $ref: "#/components/schemas/ChartInput",
            description: "The settings as stored, with defaults filled in.",
          },
        },
      },
      Problem: {
        type: "object",
        required: ["type", "title", "status", "code", "detail", "hint"],
        properties: {
          type: { type: "string", format: "uri", description: "Link to the explanation of this error." },
          title: { type: "string", description: "Short name of the error." },
          status: { type: "integer", description: "HTTP status code." },
          code: {
            type: "string",
            enum: [
              "invalid-json",
              "body-too-large",
              "invalid-chart",
              "chart-not-found",
              "rate-limited",
              "not-found",
              "method-not-allowed",
            ],
            description: "Stable name to branch on.",
          },
          detail: { type: "string", description: "What went wrong in this request." },
          hint: { type: "string", description: "What to change before trying again." },
          errors: {
            type: "array",
            description: "Each invalid field, on invalid-chart.",
            items: {
              type: "object",
              required: ["field", "message"],
              properties: {
                field: { type: "string", description: 'Path of the field, such as "rows[1].value".' },
                message: { type: "string", description: "What the field accepts." },
              },
            },
          },
        },
      },
    },
  },
});

export const apiCatalog = (origin) => ({
  linkset: [
    {
      anchor: `${origin}/api/v1/charts`,
      "service-desc": [
        { href: `${origin}/openapi.json`, type: "application/vnd.oai.openapi+json" },
      ],
      "service-doc": [{ href: `${origin}/docs`, type: "text/html" }],
      "service-meta": [{ href: `${origin}/llms.txt`, type: "text/plain" }],
    },
  ],
});

export const serverCard = (origin) => ({
  $schema:
    "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
  name: "xyz.dickenballs/charts",
  title: "Dicken Balls",
  description:
    "Create bouncing-ball benchmark charts and read back the settings behind a share link.",
  version: apiVersion,
  websiteUrl: origin + "/",
  remotes: [
    {
      type: "streamable-http",
      url: `${origin}/mcp`,
      supportedProtocolVersions: protocolVersions,
    },
  ],
});
export const protocolVersions = ["2025-11-25", "2025-06-18", "2025-03-26"];

const curl = (origin) =>
  `curl -sS ${origin}/api/v1/charts \\\n  -H 'content-type: application/json' \\\n  -d '${exampleJson}'`;

const links = (origin) => `- [API guide](${origin}/docs): fields, errors, limits and versioning
- [OpenAPI description](${origin}/openapi.json): the two operations with typed requests, responses and errors
- [API catalog](${origin}/.well-known/api-catalog): RFC 9727 links to the files above
- [MCP server](${origin}/mcp): the same two operations as tools, over Streamable HTTP
- [Chart editor](${origin}/): the same charts, made by hand in a browser
- [About](${origin}/about) and [privacy](${origin}/privacy)`;

export const llms = (origin) => `# Dicken Balls

> ${summary} It is free and needs no account or key.

## When to use Dicken Balls

Use it when someone wants to show how much faster one thing is than another: cache against database, one runtime against another, a build before and after a change. Each row is a ball that crosses a track at the speed of its number, so a 4× difference is seen as a 4× difference. The result is a link that plays as a video when posted on X.

Use it for 1 to 32 measurements of the same kind, in one unit. Do not use it for a time series, a distribution, percentiles on one axis, or numbers that are not speeds or rates.

## Create a chart

Send a title and rows. Everything else has a default.

\`\`\`sh
${curl(origin)}
\`\`\`

The response holds \`url\` (the share link to give to a person), \`video\`, \`gif\`, \`image\`, \`svg\`, and \`post\` (opens X with the link in a new post). The first row is the baseline. Rendering takes one to ten seconds. Sending the same chart again returns the same link.

- \`unit\`: \`ns\`, \`µs\`, \`ms\` or \`s\` when a smaller value is faster, \`RPS\` when a larger value is faster, or \`Custom\` with \`customUnit\` and \`direction\`.
- \`sweep\`: \`true\` for a ten-second video that sweeps the playback speed, which suits rows that differ by more than about 20×.
- \`note\` and \`link\`: method notes and the address of the full results, printed under the chart.

## Read a chart

\`GET ${origin}/api/v1/charts/{id}\` returns the settings behind a chart and the same links. The id is the last part of a share link. A share link also answers \`Accept: text/markdown\` with the chart as a table.

## Errors and limits

Errors are \`application/problem+json\` with a \`code\`, a \`detail\` and a \`hint\`. A 422 lists every invalid field in \`errors\`. Creating allows ${limitLine(limits.create)}. On a 429, wait for \`Retry-After\`.

## Links

${links(origin)}
`;

export const home = (origin) => `# Dicken Balls

${summary}

## Make a chart in the browser

Open ${origin}/, enter a name and a number for each thing you measured, and pick a unit and a theme. Each row becomes a ball that crosses its track at that speed. **Create share link** renders the chart as a four- or ten-second video. Paste the link into a post on X and the video plays under your text.

## Make a chart from an agent or a script

\`\`\`sh
${curl(origin)}
\`\`\`

The response holds the share link in \`url\`, with \`video\`, \`gif\`, \`image\` and \`svg\` links. No account or key is needed.

## Links

${links(origin)}
- [llms.txt](${origin}/llms.txt): when to use this site, for agents
`;

export const docs = (origin) => `# Dicken Balls API

${summary} The API is free and needs no account or key. The machine-readable description is at [${origin}/openapi.json](${origin}/openapi.json).

## Create a chart

\`POST ${origin}/api/v1/charts\` with a JSON body.

\`\`\`sh
${curl(origin)}
\`\`\`

\`\`\`json
{
  "id": "5f2c…",
  "url": "${origin}/c/5f2c…",
  "video": "${origin}/c/5f2c…/video.mp4",
  "gif": "${origin}/c/5f2c…/chart.gif",
  "image": "${origin}/c/5f2c…/card.png",
  "svg": "${origin}/c/5f2c…/chart.svg",
  "player": "${origin}/c/5f2c…/player",
  "api": "${origin}/api/v1/charts/5f2c…",
  "post": "https://x.com/intent/post?url=…",
  "width": 764,
  "height": 388,
  "seconds": 4,
  "chart": { "title": "Cache latency", "unit": "ms", "…": "…" }
}
\`\`\`

Give \`url\` to a person. Posted on X, it plays the video under the post. The status is 201 for a new chart and 200 when the chart already existed. A chart's id is the hash of its settings, so sending the same chart twice is safe and returns the same link. Rendering takes one to ten seconds.

### Fields

- \`title\` (required): heading, 1 to 64 characters.
- \`rows\` (required): 1 to 32 rows of \`name\` (1 to 40 characters) and \`value\` (a number above zero). The first row is the baseline. A row may set \`shape\` to ${Object.keys(shapes).map((s) => `\`${s}\``).join(", ")}.
- \`unit\`: ${Object.keys(units).map((u) => `\`${u}\``).join(", ")}. The default is \`ms\`. With a time unit a smaller value is faster. With \`RPS\` a larger value is faster. \`Custom\` needs \`customUnit\`, such as \`GB/s\`, and \`direction\`, \`higher\` or \`lower\`, for which is faster.
- \`theme\`: ${Object.keys(themes).map((t) => `\`${t}\``).join(", ")}. The default is \`Dicken\`.
- \`scale\`: playback speed as a power of ten, from -9 to 9. 0 is real time. Left out, the fastest row crosses about once a second.
- \`sweep\`: \`true\` for a ten-second video that sweeps through slower and faster speeds. The default is a four-second video at one speed.
- \`note\`: up to 280 characters of method notes, printed under the chart.
- \`link\`: http or https address of the full results.

## Read a chart

\`GET ${origin}/api/v1/charts/{id}\` returns the same body as the create call. The id is the last part of a share link.

A share link itself answers \`Accept: text/markdown\` with the chart as a Markdown table.

## Errors

Errors use RFC 9457 \`application/problem+json\`:

\`\`\`json
{
  "type": "${origin}/docs#invalid-chart",
  "title": "Chart is not valid",
  "status": 422,
  "code": "invalid-chart",
  "detail": "rows[1].value: Required. A JSON number greater than zero, from 1e-18 to 1e21.",
  "hint": "Fix the listed fields and send the request again. The schema is at ${origin}/openapi.json.",
  "errors": [{ "field": "rows[1].value", "message": "Required. A JSON number greater than zero, from 1e-18 to 1e21." }]
}
\`\`\`

- \`invalid-json\` (400): the body is not JSON.
- \`body-too-large\` (413): the body is over 16 KB.
- \`invalid-chart\` (422): a field is missing or out of range. \`errors\` lists each one.
- \`chart-not-found\` (404): no chart has this id.
- \`rate-limited\` (429): wait for \`Retry-After\` seconds.
- \`not-found\` (404) and \`method-not-allowed\` (405): the path or method is not part of the API.

## Rate limits

Creating charts allows ${limitLine(limits.create)}. Reading allows ${limitLine(limits.read)}. Every API response names its limit in the IETF \`RateLimit-Policy\` header. A 429 adds \`RateLimit\` and \`Retry-After\`.

## Versioning and deprecation

The major version is in the path. A change that would break a caller goes to a new path such as \`/api/v2\`, and \`/api/v1\` keeps working. If a version is ever retired, its responses carry \`Deprecation\` (RFC 9745) and \`Sunset\` (RFC 8594) headers first. No retirement of \`/api/v1\` is planned.

## MCP server

\`${origin}/mcp\` is a Model Context Protocol server over Streamable HTTP, with no sign-in. It has two tools: \`create_chart\` takes the same fields as the create call, and \`get_chart\` takes an id or a share link. Its server card is at [${origin}/.well-known/mcp/server-card.json](${origin}/.well-known/mcp/server-card.json).

## Discovery

- [llms.txt](${origin}/llms.txt): when to use this site, for agents
- [OpenAPI description](${origin}/openapi.json)
- [API catalog](${origin}/.well-known/api-catalog) (RFC 9727)
- [Sitemap](${origin}/sitemap.xml)

Pages on this site answer \`Accept: text/markdown\` with Markdown.

## Cost

Free. There are no plans, keys or sign-up.
`;

export const about = (origin) => `# About Dicken Balls

Dicken Balls is a small tool for one kind of picture: balls that cross a track at the speed of your benchmark numbers. A table that says one cache answers in 250 ms and another in 1,000 ms is easy to read past. Watching one ball make four trips while the other makes one is not.

The style comes from the bouncing-ball latency comparisons that Ben Dicken posts. This site makes that kind of chart from your own numbers.

## What it does

- Draws 1 to 32 rows, each a name and a number in one unit: time per operation, requests per second, or a unit you name.
- Plays the chart live in the browser, with a slider for playback speed, so differences of a thousand times or more can be slowed down until they are visible.
- Renders the chart as a short H.264 video, a looping GIF, a PNG and an SVG behind one share link. Posted on X, the link plays the video.
- Offers the same thing to scripts and agents through a [small API](${origin}/docs) and an MCP server.

## How a chart is stored

A share link is the hash of the chart's settings. The same numbers always give the same link, and a link never changes what it shows. There are no accounts. Anyone with a link can see the chart. See [privacy](${origin}/privacy) for what is kept.

## How it is built

The editor is a React page. A Cloudflare Worker draws the chart as SVG, rasterizes it with resvg, and encodes the video with minih264, both compiled to WebAssembly. Files are kept in Cloudflare R2. The site is built with Elide.
`;

export const privacy = (origin) => `# Privacy

This page says what Dicken Balls keeps when you use it. Last updated ${updated}.

## Charts you publish

When you create a share link, in the editor or through the API, the chart's settings are stored: its title, unit, theme, row names and values, and the note and results link if you gave them. The video, GIF and image made from them are stored too. All of it is public to anyone who has the link, and links are not listed anywhere. Do not put anything private in a chart. Charts are stored on Cloudflare R2 and are not tied to an account, a name or an address, because the site has no accounts.

A chart you only preview in the editor and never publish is not sent to the server.

## Analytics

The editor, share pages and video player load PostHog analytics through \`w.elide.events\`. It records page views, clicks, performance timings, errors, and session recordings of how the page is used. Text typed into form fields is masked in recordings. This is used to see whether the site works and what to improve.

## Requests

The API and the editor's publish button are rate limited by network address. Cloudflare, which hosts the site, processes addresses to do this and to serve requests. The site's own storage does not keep them.

## In your browser

Your choice of light or dark mode is kept in your browser's local storage. PostHog keeps its own identifier in your browser.

## Agents and scripts

The [API](${origin}/docs) and MCP server store the same chart settings as the editor and nothing else. They take no credentials.
`;

export const missing = (origin) => `# Page not found

Nothing on Dicken Balls has this address. These will get you back on track:

- Make a chart in the browser: ${origin}/
- Read the guide for agents: ${origin}/llms.txt
- Read the API guide: ${origin}/docs
- See every page: ${origin}/sitemap.xml

A share link has the form \`${origin}/c/\` followed by 64 hex characters. If one is missing, the chart was never published or the link was cut short.
`;

export const robots = (origin) =>
  `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`;

export const sitemap = (origin) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
    "/",
    "/docs",
    "/about",
    "/privacy",
    ...examples.map((e) => "/t/" + e.slug),
  ]
    .map(
      (path) =>
        `  <url><loc>${origin}${path}</loc><lastmod>${updated}</lastmod></url>`,
    )
    .join("\n")}\n</urlset>\n`;

export const jsonLd = (origin) => ({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Dicken Balls",
  url: origin + "/",
  description: summary,
  image: origin + "/og.png",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Any",
  browserRequirements: "Requires JavaScript",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  keywords:
    "benchmark chart generator, bouncing ball latency chart, performance comparison video",
  featureList: [
    "Bouncing-ball benchmark charts",
    "Video, GIF, PNG and SVG export",
    "Share links with video cards",
    "JSON API and MCP server",
  ],
});
