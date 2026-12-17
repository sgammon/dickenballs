# Dicken Balls

A React chart editor for bouncing-ball latency comparisons inspired by Ben J. Dicken. Latency units express the time per crossing. RPS expresses crossings per second. For a custom measurement such as GB/s, choose whether higher or lower is faster. At 1× the baseline completes one crossing per second and each other row moves at its performance ratio.

## Run locally

With Elide 1.7.0-rc.1, Node.js 22, and Wrangler 4 on PATH, run `wrangler dev --local`. Wrangler invokes `elide run site`, which installs the npm packages through Elide, builds the static site from `src/`, bundles the editor and analytics with `elide bundle`, and runs the Tailwind CLI with Node.js to compile `ui/styles.css`. Local Wrangler emulates the R2 bucket. To build without starting a server, run `elide run site`. Wrangler rebuilds when a file under `src`, `ui`, `client`, `renderer`, or `server` changes. Locally the Worker sees `http://dickenballs.xyz` as its own address, so links in API answers and docs point there and not at localhost.

## Design

The editor uses Tailwind 4 and shadcn-style components built on Radix, kept in `ui/components/ui`. Colors are CSS variables at the top of `ui/styles.css`, with a light and a dark set. The Worker renders the share page as plain HTML with the same stylesheet and the button classes from `ui/lib/variants.mjs`.

The page is set in Liberation Mono, the typeface the charts and videos use, so the live preview matches the export. `src/fonts` holds WOFF2 copies of the two files in `renderer/`, made with `fonttools ttLib.woff2 compress` and covered by `renderer/FONT-LICENSE`.

The live preview is drawn as a mock tweet, because a share link posted on X plays the video under the tweet text. The authors shown there are the `authors` object in `ui/app.jsx`, with avatars in `src/ben.jpg` and `src/jeff.jpg`. The tweet is a mock-up and carries a "Not real yet" tag. Loading the "Numbers every engineer should know" example switches the author to Jeff Dean with a random joke line, and loading another example switches back.

Each example in `src/examples.mjs` has a lasting address, `/t/<slug>`, such as `/t/numbers-every-engineer-should-know`. The Worker serves the editor there with the example's title in the page and social tags, and lists every example in the sitemap. Loading an example puts its address in the location bar, and the first edit puts `/` back. People share these links, so never change a slug. "Grace Hopper's nanoseconds" sets the picosecond, nanosecond and microsecond she handed out as pepper and wire against each other.

At `/` the editor keeps its contents in `localStorage` and puts them back after a refresh. **Reset** returns to the starting chart. Opening a `/t/<slug>` link always starts from that example.

The preview draws the chart as SVG and moves each ball as its own layer with the Web Animations API. The browser runs those transform animations on the compositor, so they keep the display's frame rate while the page redraws. Every ball animation lasts one second and its playback rate carries the row's speed, so dragging the speed slider changes the rate without moving the ball. A chart taller than the frame pans slowly down and back up while it plays. The title and the speed slider stay pinned at the top and bottom. Paused, the frame scrolls by hand. Beside the editor, the frame takes the height the rest of the column leaves free, and a column taller than the window sticks by its bottom edge.

A ball that would cross its track in less than two frames seems to freeze or jump, so that row is drawn as a solid streak along its track instead. The preview, the SVG, the video and the GIF all follow that rule. Rows slower than the baseline say how many times slower they are, never a fraction such as 0.1×.

The social preview image, `src/og.png`, is made by `tools/og/og.mjs` from the real chart drawing and the tweet mock-up. It is deliberately loud and retro, and it marks the tweet as a mock-up twice. The script needs Comic Sans, Impact, Times New Roman and Segoe UI from a Windows fonts folder, and `tools/og/opt.py` saves the result as an RGB PNG.

Every header ends with a link to the source on GitHub, `githubLink` in `server/pages.mjs`. The shared footer ends, far below everything else, with a "made with ❤️ by elide.dev" line.

The header, the heading and the footer of the home page are plain HTML in `src/index.html`, so they show before the editor's script runs. The Worker fills in the brand mark, the shared footer from `server/pages.mjs` and the JSON-LD block when it serves `/`.

The styles follow the rules at good-css.com: logical properties, `oklch()` color tokens, hover styles only for pointers that hover, outline focus rings, a pressed state on every control, and motion only when the visitor has not asked for less. The tokens use `light-dark()`, which needs Chrome 123, Firefox 120 or Safari 17.5.

Every chart theme shares one layout in `src/chart.mjs`. A theme is a palette. After changing the drawing, raise `layoutVersion` in `worker.mjs` so published charts render their video and card again on the next request.

## Share a chart

Use the slider in the graphic to adjust playback. Select **Include playback slider and sweep the speed in the video** for a ten-second clip that visits slower and faster settings and returns to the chosen speed. A crossing is easy to follow between a quarter of a second and three seconds, so the sweep slows down only as far as the fastest row needs and speeds up only as far as the slowest row needs. Changes of less than a quarter of a decade are skipped, so a chart whose rows are all easy to follow keeps one speed. The unchecked option produces a four-second clip at the chosen speed.

A sweep video taller than 764×956 (4:5) is shown through a frame of that size that pans over the rows, with the title and the speed slider pinned at the top and bottom, as in the editor's preview. The pan follows the sweep: while the speed is slow it centers the fastest row, and while it is fast it centers the slowest row, gliding over the rows between. When the rows are not in order of speed, or the speed does not change, it glides to the bottom and back. The GIF keeps the whole chart in view and does not pan, since a moving picture would make every GIF frame a full one.

**Post on X** opens a new tab during the click, sends the chart JSON to the Worker, and moves the tab to X's composer with the share link and the chart title filled in. If the browser blocks the tab, the link is shown with a **Post on X** button. **Get the link** does the same without opening X.

The Worker gets the chart JSON. It rasterizes the static chart once with resvg, composites the moving markers, and encodes 60 frames per second as H.264 in an MP4 container using minih264 and minimp4 compiled to WebAssembly. A content-addressed R2 manifest references the completed MP4 and PNG. Repeated publication of the same inputs reuses both. Social crawlers fetch completed media. Previously published charts keep their original URLs.

Under `/c/<chart hash>`, the HTML page includes social metadata. Append `/chart.svg`, `/card.png`, `/video.mp4`, `/chart.gif`, or `/player` for the corresponding export. The share page and the editor offer all four files in one download control, defined in `ui/lib/downloads.mjs`. Before a chart is shared, the editor draws the SVG itself, and the MP4, GIF and PNG buttons publish the chart first, then download the file.

The GIF is rendered the first time it is requested and then kept in R2. `renderer/gif.mjs` writes it at 25 frames per second with one palette of up to 255 colors, and after the first frame each frame holds only the pixels that changed. With the ten-second sweep, the 14-row "Numbers every engineer should know" example is about 1 MB and a 32-row chart about 2 MB.

The small encoder binary is checked in. Rebuild it with `sh renderer/rebuild.sh` using Zig 0.15.2. The script pins the upstream library revisions.

### Video quality

The chart is flat color with small moving markers, so the encoder is tuned to keep the background clean instead of saving bits. The settings are at the top of `renderer/video.mjs`:

- A key frame every second, so seeking and looping start from a clean picture.
- Quantizer 10, or 12 for charts taller than 1200 pixels. Lower is sharper and larger. The encoder accepts 10 to 51.
- Skip error 1. minih264 normally leaves a block untouched when it differs only slightly from the previous frame, which left faint trails behind the markers.
- Markers are drawn at quarter-pixel positions, so slow rows glide instead of stepping.

`renderer/encoder.c` also rounds coefficients to nearest and averages each 2×2 block for chroma. A 32-row chart with the sweep, panned, is about 6.3 MB and took about five seconds to publish locally. The 14-row "Numbers every engineer should know" example is about 3 MB. The encoder stops at 16 MB.

The video is H.264 only. X player cards and every current browser play it, and a `<video>` request does not say which codecs the browser supports, so the Worker cannot choose a format from the `Accept` header. Another format would need a second file and a `<source>` element on the player page.

## Agents and scripts

Everything the editor does is also an API, described for agents in several places. The code is in `server/`.

- `POST /api/v1/charts` takes a title and rows and returns the share link with links to the video, GIF, PNG and SVG. `GET /api/v1/charts/{id}` returns the settings behind a chart. Missing fields get defaults, and a missing `scale` is chosen so the fastest row crosses about once a second. Errors are RFC 9457 problem JSON that lists each invalid field.
- `/llms.txt` says when to use the site and how to call it. `/openapi.json` is the OpenAPI 3.1 description. `/.well-known/api-catalog` (RFC 9727) and a `Link` header on every page point to both. `/docs` is the same guide for people, and `/developers` redirects to it.
- `/mcp` is a stateless MCP server over Streamable HTTP with two tools, `create_chart` and `get_chart`. Its card is at `/.well-known/mcp/server-card.json`.
- The home page, `/docs`, `/about`, `/privacy`, share pages and the 404 page answer `Accept: text/markdown` with Markdown and send `Vary: Accept`.
- `/robots.txt` and `/sitemap.xml` are generated by the Worker. Update `updated` in `server/content.mjs` when the pages change.

Creating charts is limited to 20 requests a minute for each address and reading to 120, through the two `ratelimits` bindings in `wrangler.toml`. The limits are repeated in `server/api.mjs`, which writes them into the docs and the `RateLimit-Policy` header, so change both together.

`/about` and `/privacy` are written in `server/content.mjs`. The privacy page describes what the code does today. Update it when the analytics or storage change.

The checks used while building this: `npx lighthouse` on `/`, `/docs` and a share page, `npx @redocly/cli lint` on `/openapi.json`, and `npx @modelcontextprotocol/inspector --cli <origin>/mcp --transport http --method tools/list`.

## Deploy

Authenticate Wrangler to the intended Cloudflare account, create the R2 bucket once with `wrangler r2 bucket create dicken-balls-charts`, and publish with `wrangler deploy`. The public HTTPS deployment is the origin for share and media links.

GitHub Actions does this on its own. `.github/workflows/ci.yml` builds every pull request with `wrangler deploy --dry-run`, which runs the same `elide run site` build and bundles the Worker. Every push to `main` is deployed and then checked with a request to `/`, an example page and `/llms.txt`. The workflow pins Elide, Node.js and Wrangler, so raise those versions there when you raise them locally. Deploying needs the repository secret `CLOUDFLARE_API_TOKEN`: a Cloudflare API token made from the "Edit Cloudflare Workers" template, limited to the Elide account and the `dickenballs.xyz` zone. The account ID is in `wrangler.toml`.

Budget new video renders for Workers Standard. Free allows 10 ms of CPU per invocation. Standard includes 30 million CPU ms per month with a $5 account minimum. Production CPU time and R2 usage determine actual costs. [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

The production site is https://dickenballs.xyz. Benchmark notes and an optional results URL are included in the shared graphic. Videos carry the site watermark. The results URL also appears as a button on the benchmark page.

The site loads PostHog for the generator, benchmark page, and video player through https://w.elide.events. The Worker binding `POSTHOG_PROJECT_TOKEN` takes the public ingestion token for project 793578. It can be set with `wrangler secret put POSTHOG_PROJECT_TOKEN`.
