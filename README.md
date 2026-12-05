# Dicken Balls

A React chart editor for bouncing-ball latency comparisons inspired by Ben J. Dicken. Latency units express the time per crossing. RPS expresses crossings per second. For a custom measurement such as GB/s, choose whether higher or lower is faster. At 1× the baseline completes one crossing per second and each other row moves at its performance ratio.

## Run locally

With Elide 1.6.3, Bun, and Wrangler 4 on PATH, run `wrangler dev --local`. Wrangler invokes `elide run site`, which installs React through Elide, builds the static site, and bundles the browser JavaScript with Bun. Local Wrangler emulates the R2 bucket. To build without starting a server, run `elide run site`.

## Share a chart

Use the slider in the graphic to adjust playback. Select **Include playback slider and sweep the speed in the video** for a six-second clip that visits slower and faster settings and returns to the chosen speed. The unchecked option produces a four-second clip at the chosen speed.

**Create share link** sends chart JSON to the Worker. It rasterizes the static chart once with resvg, composites the moving markers, and encodes 60 frames per second as H.264 in an MP4 container using minih264 and minimp4 compiled to WebAssembly. A content-addressed R2 manifest references the completed MP4 and PNG. Repeated publication of the same inputs reuses both. Social crawlers fetch completed media. Previously published charts keep their original URLs.

Under `/c/<chart hash>`, the HTML page includes social metadata. Append `/chart.svg`, `/card.png`, `/video.mp4`, or `/player` for the corresponding export. The share page also provides a video download.

The small encoder binary is checked in. Rebuild it with `sh renderer/rebuild.sh` using Zig 0.15.2. The script pins the upstream library revisions.

## Deploy

Authenticate Wrangler to the intended Cloudflare account, create the R2 bucket once with `wrangler r2 bucket create dicken-balls-charts`, and publish with `wrangler deploy`. The public HTTPS deployment is the origin for share and media links.

Budget new video renders for Workers Standard. Free allows 10 ms of CPU per invocation. Standard includes 30 million CPU ms per month with a $5 account minimum. Production CPU time and R2 usage determine actual costs. [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)

The production site is https://dickenballs.xyz. Benchmark notes and an optional results URL are included in the shared graphic. Videos carry the site watermark. The results URL also appears as a button on the benchmark page.

The site loads PostHog for the generator, benchmark page, and video player through https://w.elide.events. The Worker binding `POSTHOG_PROJECT_TOKEN` takes the public ingestion token for project 793578. It can be set with `wrangler secret put POSTHOG_PROJECT_TOKEN`.
