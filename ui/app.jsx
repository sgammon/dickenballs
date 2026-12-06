import React, { useState, useEffect, useRef, startTransition } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  Bookmark,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  Copy,
  Download,
  Heart,
  Link,
  LoaderCircle,
  MessageCircle,
  Moon,
  Pause,
  Play,
  Plus,
  Repeat2,
  Send,
  Sun,
  Upload,
  X,
} from "lucide-react";
import {
  seed,
  valid,
  themes,
  units,
  changeUnit,
  sliderOverlay,
  validLink,
  unitLabel,
  higherWins,
  shapes,
  chartSvg,
  crossing,
  focusScale,
  shortNumber,
} from "../src/chart.mjs";
import { examples } from "../src/examples.mjs";
import {
  formats,
  formatClass,
  groupClass,
  labelClass,
} from "./lib/downloads.mjs";
import { cn } from "./lib/utils.js";
import { Button } from "./components/ui/button.jsx";
import { Input, Textarea } from "./components/ui/input.jsx";
import { Label } from "./components/ui/label.jsx";
import { Switch } from "./components/ui/switch.jsx";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./components/ui/select.jsx";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "./components/ui/dialog.jsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./components/ui/dropdown-menu.jsx";
import { ToggleGroup, ToggleGroupItem } from "./components/ui/toggle-group.jsx";
import { Tooltip, TooltipProvider } from "./components/ui/tooltip.jsx";

const Preview = React.memo(
  React.forwardRef(function Preview({ svg }, ref) {
    return (
      <div
        ref={ref}
        role="img"
        aria-label="Animated performance comparison"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    );
  }),
);

// A row's marker, drawn the way the chart draws it.
function Marker({ shape, color, className }) {
  return (
    <svg
      viewBox="-14 -14 28 28"
      aria-hidden="true"
      className={cn("size-6 shrink-0 drop-shadow-sm", className)}
      fill={color}
      stroke="#000"
      strokeOpacity=".16"
      strokeWidth=".8"
      strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: shapes[shape] }}
    />
  );
}

function Field({ label, htmlFor, hint, className, children }) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Section({ title, action, children }) {
  return (
    <section className="border-bs py-7 first:border-bs-0 first:pbs-0">
      <div className="mbe-5 flex min-h-8 items-center justify-between gap-3">
        <h2 className="text-base font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ModeToggle() {
  const [dark, setDark] = useState(() =>
    document.documentElement.classList.contains("dark"),
  );
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Tooltip label={label}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        onClick={() => {
          document.documentElement.classList.toggle("dark", !dark);
          try {
            localStorage.setItem("mode", dark ? "light" : "dark");
          } catch {}
          setDark(!dark);
        }}
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  );
}

function Help() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          What is this?
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>What is a Dicken Balls chart?</DialogTitle>
        <DialogDescription asChild>
          <div className="grid gap-3 text-sm text-muted-foreground">
            <p>
              Each row puts a benchmark result on a track. A ball that takes
              half as long to finish an operation crosses twice as fast. For
              throughput, twice as many requests per second also means twice the
              speed.
            </p>
            <p>
              Ben J. Dicken popularized this way of comparing performance. Move
              the playback slider to bring very fast or slow measurements into
              view. Their speed ratios stay the same.
            </p>
          </div>
        </DialogDescription>
        <div className="flex flex-wrap items-center justify-between gap-3 pbs-1">
          <a
            className="inline-flex items-center gap-1 font-bold underline active:opacity-70"
            href="https://benjdd.com/ec2-io/"
          >
            See Ben’s EC2 storage chart
            <ArrowUpRight className="size-4" />
          </a>
          <DialogClose asChild>
            <Button variant="outline">Close</Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function GapControl({ chart, onApply, disabled }) {
  const [selection, select] = useState([null, null]);
  const times = chart.rows.map((r) => crossing(chart, r));
  const ordered = times.map((_, i) => i).sort((a, b) => times[a] - times[b]);
  const first = chart.rows[selection[0]] ? selection[0] : ordered[0];
  const second =
    chart.rows[selection[1]] && selection[1] !== first
      ? selection[1]
      : ordered.findLast((i) => i !== first);
  const fast = Math.min(times[first], times[second]),
    slow = Math.max(times[first], times[second]);
  const scale = focusScale(fast),
    speed = 10 ** scale;
  const delta = scale - chart.scale;
  const faster = chart.rows[times[first] <= times[second] ? first : second];
  return (
    <Section title="Show a performance gap">
      <div className="grid gap-3 @sm:grid-cols-2">
        {[first, second].map((value, k) => (
          <Field
            key={k}
            label={k === 0 ? "Compare row" : "With row"}
            htmlFor={"gap-" + k}
          >
            <Select
              value={String(value)}
              disabled={disabled}
              onValueChange={(v) => {
                const chosen = +v;
                select(
                  k === 0
                    ? [chosen, chosen === second ? first : second]
                    : [first, chosen],
                );
              }}
            >
              <SelectTrigger id={"gap-" + k}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {chart.rows.map((r, i) => (
                  <SelectItem
                    key={i}
                    value={String(i)}
                    disabled={k === 1 && i === first}
                  >
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ))}
      </div>
      {fast === slow ? (
        <p className="mbs-4 text-muted-foreground">
          These rows have equal crossing times at every speed.
        </p>
      ) : (
        <div className="mbs-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="max-w-[62ch] flex-1 basis-72 text-muted-foreground">
            At{" "}
            <strong className="text-foreground">{shortNumber(speed)}×</strong>,{" "}
            {faster.name} crosses in {shortNumber(fast / speed)} s. At its first
            bounce, the other row has traveled{" "}
            {shortNumber((100 * fast) / slow)}% of the track.
          </p>
          <Button
            variant="outline"
            disabled={disabled}
            onClick={() => onApply(scale)}
          >
            {Math.abs(delta) < 1e-10
              ? "Replay this gap"
              : (delta > 0 ? "Speed up " : "Slow down ") +
                shortNumber(10 ** Math.abs(delta)) +
                "× to show gap"}
          </Button>
        </div>
      )}
    </Section>
  );
}

// X's composer, opened with the share link and the chart title already in a new post.
const postUrl = (link, title) =>
  "https://x.com/intent/post?url=" +
  encodeURIComponent(link) +
  "&text=" +
  encodeURIComponent(title);

// A tab has to be opened during the click itself, or the browser blocks it.
// It shows a short note while the video renders, then moves on to X.
function openWaitingTab() {
  const tab = window.open("", "_blank");
  if (!tab) return null;
  const dark = document.documentElement.classList.contains("dark");
  tab.document.write(
    `<!doctype html><title>Rendering your chart…</title><meta name="viewport" content="width=device-width"><body style="margin:0;padding:24px;box-sizing:border-box;min-height:100vh;display:grid;place-items:center;text-align:center;font:16px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:${dark ? "#0e0e0e" : "#fff"};color:${dark ? "#f2f2f2" : "#000"}"><p>Rendering your chart as a video.<br>X opens here in a few seconds.</p>`,
  );
  tab.document.close();
  return tab;
}

function ShareResult({ result }) {
  const [copied, setCopied] = useState(false);
  const link = location.origin + result.url;
  return (
    <>
      <h2 className="flex items-center gap-2 text-base font-bold">
        <Check className="size-5 text-win" />
        {result.message}
      </h2>
      <p className="mbs-3 text-muted-foreground">
        {result.posted
          ? "X opened in a new tab with this link in a new post."
          : "Post it on X, or paste the link into a tweet yourself."}{" "}
        X plays the video under your text, like the preview above. Editing the
        chart starts a new link.
      </p>
      <Input
        readOnly
        aria-label="Share link"
        className="mbs-4"
        value={link}
        onFocus={(e) => e.target.select()}
      />
      <div className="mbs-2 flex flex-wrap gap-2">
        <Button size="lg" className="flex-[2]" asChild>
          <a
            href={postUrl(link, result.title)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Send />
            Post on X
          </a>
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="flex-1"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="outline" size="lg" className="flex-1" asChild>
          <a href={result.url}>
            Open page
            <ArrowUpRight />
          </a>
        </Button>
      </div>
      <div
        role="group"
        aria-label="Download"
        className={cn(groupClass, "mbs-2 flex h-11")}
      >
        <span className={labelClass}>
          <Download />
          Download
        </span>
        {formats.map((f) => (
          <a
            key={f.file}
            className={formatClass}
            href={result.url + "/" + f.file}
            download={f.file}
            aria-label={f.name}
          >
            {f.label}
          </a>
        ))}
      </div>
    </>
  );
}

// The stand-in authors for the tweet preview. Nobody here said any of this: the preview is a mock-up.
const authors = {
  ben: {
    name: "Ben Dicken",
    handle: "@BenjDicken",
    avatar: "/ben.jpg",
    lines: ["I don’t think you understand the magnitude of this situation."],
  },
  // Shown while the "Numbers every engineer should know" example is loaded.
  // The lines riff on the old "Jeff Dean facts" jokes.
  jeff: {
    name: "Jeff Dean",
    handle: "@JeffDean",
    avatar: "/jeff.jpg",
    lines: [
      "I memorized these so the L1 cache wouldn’t have to.",
      "My PIN is the last four digits of pi.",
      "Compilers don’t warn me. I warn compilers.",
      "My keyboard has two keys: 1 and 0.",
      "I once shifted a bit so hard it ended up on another machine.",
      "The speed of light used to be about 35 mph. Then I spent a weekend optimizing physics.",
      "I write in binary. The source code is documentation for everyone else.",
      "I run my code before submitting, but only to check for compiler and CPU bugs.",
    ],
  },
};

// The chart as it would sit in a post on X. The frame is a mock-up and says so.
function Tweet({ author, text, background, control, children }) {
  const [now] = useState(() => new Date());
  const time = now.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const date = now.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return (
    <div className="tweet p-4">
      <div className="flex items-center gap-3">
        <img
          src={author.avatar}
          alt=""
          width="40"
          height="40"
          className="size-10 flex-none rounded-full object-cover"
        />
        <div className="min-w-0 text-[15px] leading-5">
          <div className="overflow-clip font-bold text-ellipsis whitespace-nowrap">{author.name}</div>
          <div className="overflow-clip text-ellipsis whitespace-nowrap text-muted-foreground">{author.handle}</div>
        </div>
        <span className="ms-auto self-start rounded-full bg-secondary px-2 py-0.5 text-[11px] leading-4 text-muted-foreground">
          Not real yet
        </span>
      </div>
      <p className="mbs-3 text-[17px] leading-6">{text}</p>
      <div
        className="mbs-3 overflow-clip rounded-2xl border"
        style={{ background }}
      >
        {children}
      </div>
      <div className="mbs-2 flex items-center justify-between gap-3">
        <p className="text-[15px] text-muted-foreground">
          {time} · {date}
        </p>
        {control}
      </div>
      <div
        aria-hidden="true"
        className="mbs-2 flex items-center justify-between border-bs pbs-3 text-muted-foreground [&_svg]:size-[18px]"
      >
        <MessageCircle />
        <Repeat2 />
        <Heart />
        <ChartNoAxesColumn />
        <span className="flex gap-4">
          <Bookmark />
          <Upload />
        </span>
      </div>
    </div>
  );
}

function App() {
  const [c, set] = useState(seed),
    [paused, pause] = useState(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [busy, working] = useState(false),
    [result, report] = useState(null);
  const [individualShapes, setIndividualShapes] = useState(false);
  const [source, setSource] = useState(null);
  // A line is picked when an example is loaded and kept until the next one.
  const [line, setLine] = useState(0);
  const author = authors[source?.author] ?? authors.ben;
  const theme = themes[c.theme];
  const { colors } = theme;
  const ok = valid(c);
  const update = (patch) => {
    set({ ...c, ...patch });
    report(null);
  };
  const row = (i, patch) =>
    update({ rows: c.rows.map((r, j) => (i === j ? { ...r, ...patch } : r)) });
  const setAllShapes = (shape) =>
    update({ rows: c.rows.map((r) => ({ ...r, shape })) });
  async function share(post) {
    const tab = post ? openWaitingTab() : null;
    working(true);
    try {
      const res = await fetch("/charts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(c),
      });
      if (!res.ok) throw Error("Publishing failed. Please try again.");
      const { url, hasVideo } = await res.json();
      window.posthog?.capture("chart_published", {
        row_count: c.rows.length,
        theme: c.theme,
        unit: c.unit,
        sweep: c.sweep,
        has_results_link: !!c.link,
        via: post ? "post_on_x" : "link",
      });
      if (tab && !tab.closed) {
        tab.opener = null;
        tab.location.replace(postUrl(location.origin + url, c.title));
      }
      report({
        url,
        title: c.title,
        posted: !!tab && !tab.closed,
        message: hasVideo
          ? "Share link ready"
          : "Share link ready with a static card",
      });
    } catch (e) {
      tab?.close();
      report({ message: e.message });
    } finally {
      working(false);
    }
  }
  const [compact, setCompact] = useState(
    () => matchMedia("(max-width:600px)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(max-width:600px)");
    const resize = () => setCompact(query.matches);
    query.addEventListener("change", resize);
    resize();
    return () => query.removeEventListener("change", resize);
  }, []);
  // Keep the preview up while a results URL is half typed.
  const drawn = validLink(c.link) ? c : { ...c, link: "" };
  const drawable = ok || valid(drawn);
  const svg = drawable ? chartSvg(drawn, null, { compact }) : "";
  const preview = useRef(null);
  useEffect(() => {
    const node = preview.current?.querySelector("svg");
    if (paused) node?.pauseAnimations();
    else node?.unpauseAnimations();
  }, [svg, paused]);
  const measure =
    c.unit === "Custom"
      ? "Measurement"
      : higherWins(c)
        ? "Throughput"
        : "Latency";
  // Rows sit on one line once their container is wide enough, and wrap to two below that.
  const wide = individualShapes
    ? {
        grid: "@lg:grid-cols-[1.5rem_minmax(0,1fr)_7rem_7.5rem_2rem]",
        head: "@lg:grid",
        list: "@lg:gap-2",
        name: "@lg:col-span-1",
        value: "@lg:col-start-3 @lg:row-start-1",
        shape: "@lg:col-start-4 @lg:row-start-1",
        remove: "@lg:col-start-auto",
      }
    : {
        grid: "@sm:grid-cols-[1.5rem_minmax(0,1fr)_8rem_2rem]",
        head: "@sm:grid",
        list: "@sm:gap-2",
        name: "@sm:col-span-1",
        value: "@sm:col-span-1 @sm:col-start-3 @sm:row-start-1",
        remove: "@sm:col-start-auto",
      };
  return (
    <TooltipProvider delayDuration={300}>
      {/* The header, heading and footer are static HTML in src/index.html, so they show before this script runs. */}
      {createPortal(
        <>
          <Help />
          <ModeToggle />
        </>,
        document.getElementById("tools"),
      )}
        <div className="grid items-start gap-10 min-[1100px]:grid-cols-[minmax(0,1.15fr)_minmax(24rem,0.85fr)] min-[1100px]:gap-12">
          <div className="contents min-[1100px]:sticky min-[1100px]:inset-bs-6 min-[1100px]:-m-1 min-[1100px]:grid min-[1100px]:max-h-[calc(100dvh-3rem)] min-[1100px]:gap-4 min-[1100px]:overflow-y-auto min-[1100px]:p-1 [scrollbar-width:thin]">
            <figure className="order-1 overflow-clip rounded-xl border min-[1100px]:order-none">
              <Tweet
                author={author}
                text={author.lines[line % author.lines.length]}
                background={drawable ? theme.bg : undefined}
                control={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="font-mono"
                    disabled={!drawable}
                    onClick={() => pause(!paused)}
                  >
                    {paused ? <Play /> : <Pause />}
                    {paused ? "Play" : "Pause"}
                  </Button>
                }
              >
                {drawable ? (
                  <div className="graphic">
                    <Preview ref={preview} svg={svg} />
                    <input
                      type="range"
                      aria-label="Playback speed"
                      aria-valuetext={shortNumber(10 ** c.scale) + " times"}
                      step="0.001"
                      min="-9"
                      max="9"
                      value={c.scale}
                      disabled={busy}
                      style={sliderOverlay(drawn, compact)}
                      onChange={(e) => update({ scale: +e.target.value })}
                    />
                  </div>
                ) : (
                  <p className="mx-auto max-w-[44ch] px-6 py-16 text-center text-[15px] text-muted-foreground">
                    Enter a chart title, row names, and positive measurements to
                    preview.
                  </p>
                )}
              </Tweet>
            </figure>
            <section
              role="status"
              className="order-3 rounded-xl bg-secondary p-4 sm:p-5 min-[1100px]:order-none"
            >
              {result?.url ? (
                <ShareResult result={result} />
              ) : (
                <>
                  <h2 className="text-base font-bold">
                    Turn the preview into a real tweet
                  </h2>
                  <p className="mbs-3 max-w-[60ch] text-muted-foreground">
                    <strong className="text-foreground">Post on X</strong>{" "}
                    renders your chart as a {c.sweep ? "six" : "four"}-second
                    video, then opens a new post with the link already in it. X
                    plays the video under your text, like the preview above.
                  </p>
                  <div className="mbs-4 flex items-start gap-3">
                    <Switch
                      id="sweep"
                      className="mbs-0.5"
                      disabled={busy}
                      checked={!!c.sweep}
                      onCheckedChange={(sweep) => update({ sweep })}
                    />
                    <div className="grid gap-1">
                      <Label htmlFor="sweep" className="leading-snug">
                        Include playback slider and sweep the speed in the video
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        The video visits slower and faster speeds, then returns.
                      </p>
                    </div>
                  </div>
                  <div className="mbs-4 flex flex-wrap gap-2">
                    <Button
                      size="lg"
                      className="flex-[2_1_12rem]"
                      disabled={!ok || busy}
                      onClick={() => share(true)}
                    >
                      {busy ? (
                        <LoaderCircle className="motion-safe:animate-spin" />
                      ) : (
                        <Send />
                      )}
                      {busy ? "Rendering video…" : "Post on X"}
                    </Button>
                    <Button
                      variant="outline"
                      size="lg"
                      className="flex-1"
                      disabled={!ok || busy}
                      onClick={() => share(false)}
                    >
                      <Link />
                      Get the link
                    </Button>
                    {ok && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="flex-1"
                        asChild
                      >
                        <a
                          download="chart.svg"
                          href={
                            "data:image/svg+xml," +
                            encodeURIComponent(chartSvg(c))
                          }
                        >
                          <Download />
                          Download SVG
                        </a>
                      </Button>
                    )}
                  </div>
                  {result && (
                    <p className="mbs-4 rounded-lg border border-destructive bg-background px-3 py-2 text-destructive">
                      {result.message}
                    </p>
                  )}
                </>
              )}
            </section>
          </div>
          <fieldset
            disabled={busy}
            className="order-2 min-w-0 min-[1100px]:order-none"
          >
            <Section
              title="Chart"
              action={
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      Load example
                      <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {examples.map((example) => (
                      <DropdownMenuItem
                        key={example.title}
                        onSelect={() => {
                          update({
                            title: example.title,
                            unit: example.unit,
                            scale: example.scale,
                            rows: example.rows.map(([name, value]) => ({
                              name,
                              value,
                              shape: c.rows[0].shape,
                            })),
                          });
                          setSource(example);
                          setLine(
                            Math.floor(
                              Math.random() *
                                (authors[example.author] ?? authors.ben).lines
                                  .length,
                            ),
                          );
                        }}
                      >
                        {example.title}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            >
              <div className="grid gap-5">
                <Field
                  label="Chart title"
                  htmlFor="title"
                  hint={
                    source && (
                      <>
                        Example data:{" "}
                        <a className="underline active:opacity-70" href={source.source}>
                          {source.credit}
                        </a>
                      </>
                    )
                  }
                >
                  <Input
                    id="title"
                    maxLength="64"
                    value={c.title}
                    onChange={(e) => update({ title: e.target.value })}
                  />
                </Field>
                <Field label="Measurement unit" htmlFor="unit">
                  <Select
                    value={c.unit}
                    onValueChange={(unit) => update(changeUnit(c, unit))}
                  >
                    <SelectTrigger id="unit">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.keys(units).map((u) => (
                        <SelectItem key={u} value={u}>
                          {u === "RPS" ? "Requests per second (RPS)" : u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {c.unit === "Custom" && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Unit label" htmlFor="custom-unit">
                      <Input
                        id="custom-unit"
                        maxLength={20}
                        value={c.customUnit}
                        onChange={(e) => update({ customUnit: e.target.value })}
                      />
                    </Field>
                    <Field label="Better performance" htmlFor="direction">
                      <Select
                        value={c.direction}
                        onValueChange={(direction) => update({ direction })}
                      >
                        <SelectTrigger id="direction">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="higher">Higher values</SelectItem>
                          <SelectItem value="lower">Lower values</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                )}
                <Field label="Theme">
                  <ToggleGroup
                    type="single"
                    aria-label="Theme"
                    className="grid grid-cols-2 sm:grid-cols-4"
                    value={c.theme}
                    onValueChange={(t) => t && update({ theme: t })}
                  >
                    {Object.entries(themes).map(([name, t]) => (
                      <ToggleGroupItem
                        key={name}
                        value={name}
                        className="flex-col items-stretch gap-0 overflow-clip p-0"
                      >
                        <span
                          className="flex h-10 items-center justify-center gap-1.5"
                          style={{ background: t.bg }}
                        >
                          {t.colors.slice(0, 3).map((color) => (
                            <span
                              key={color}
                              className="ball size-3.5"
                              style={{ background: color }}
                            />
                          ))}
                        </span>
                        <span className="border-bs py-1.5 text-xs">{name}</span>
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </Field>
              </div>
            </Section>
            <Section
              title="Rows"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  disabled={c.rows.length >= 32}
                  onClick={() =>
                    update({
                      rows: [
                        ...c.rows,
                        {
                          name: "Candidate " + (c.rows.length + 1),
                          value: 500,
                          shape: c.rows[0].shape,
                        },
                      ],
                    })
                  }
                >
                  <Plus />
                  Add row
                </Button>
              }
            >
              <p className="-mbs-2 mbe-5 max-w-[62ch] text-muted-foreground">
                {c.unit === "Custom"
                  ? "At 1× speed, the baseline crosses once per second. Other rows move in proportion."
                  : c.unit === "RPS"
                    ? "At 1× speed, one crossing represents one request."
                    : "At 1× speed, one crossing takes the specified time."}{" "}
                The first row is the baseline.
              </p>
              <div className="@container">
                <div className={cn("grid gap-4", wide.list)}>
                  <div
                    className={cn(
                      "hidden gap-2 text-xs font-bold",
                      wide.head,
                      wide.grid,
                    )}
                  >
                    <span className="col-start-2">Name</span>
                    <span>
                      {measure} ({unitLabel(c)})
                    </span>
                    {individualShapes && <span>Shape</span>}
                  </div>
                  {c.rows.map((r, i) => (
                    <div
                      key={i}
                      className={cn(
                        "grid grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2rem] items-center gap-2",
                        wide.grid,
                      )}
                    >
                      <Marker
                        shape={r.shape}
                        color={colors[i % colors.length]}
                        className="col-start-1 row-start-1"
                      />
                      <Input
                        aria-label={`Row ${i + 1} name`}
                        className={cn(
                          "col-span-2 col-start-2 row-start-1",
                          wide.name,
                        )}
                        maxLength="40"
                        placeholder="Name"
                        value={r.name}
                        onChange={(e) => row(i, { name: e.target.value })}
                      />
                      <Input
                        aria-label={`Row ${i + 1} ${measure.toLowerCase()} in ${unitLabel(c)}`}
                        className={cn(
                          "col-start-2 row-start-2",
                          !individualShapes && "col-span-2",
                          wide.value,
                        )}
                        type="number"
                        min="1e-18"
                        max="1e21"
                        step="any"
                        placeholder={unitLabel(c)}
                        value={r.value}
                        onChange={(e) =>
                          row(i, {
                            value: e.target.value === "" ? "" : +e.target.value,
                          })
                        }
                      />
                      {individualShapes && (
                        <Select
                          value={r.shape}
                          onValueChange={(shape) => row(i, { shape })}
                        >
                          <SelectTrigger
                            aria-label={`Row ${i + 1} shape`}
                            className={cn(
                              "col-start-3 row-start-2",
                              wide.shape,
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.keys(shapes).map((s) => (
                              <SelectItem key={s} value={s}>
                                {s}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                      <Tooltip label="Remove row">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className={cn(
                            "col-start-4 row-start-1 text-muted-foreground hover:text-foreground",
                            wide.remove,
                          )}
                          aria-label={"Remove " + r.name}
                          disabled={c.rows.length === 1}
                          onClick={() =>
                            update({ rows: c.rows.filter((_, j) => j !== i) })
                          }
                        >
                          <X />
                        </Button>
                      </Tooltip>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mbs-6 grid gap-4">
                {!individualShapes && (
                  <Field label="Shape">
                    <ToggleGroup
                      type="single"
                      aria-label="Shape"
                      value={c.rows[0].shape}
                      onValueChange={(s) => s && setAllShapes(s)}
                    >
                      {Object.keys(shapes).map((s) => (
                        <Tooltip key={s} label={s}>
                          <ToggleGroupItem
                            value={s}
                            aria-label={s}
                            className="size-10"
                          >
                            <Marker shape={s} color={colors[0]} />
                          </ToggleGroupItem>
                        </Tooltip>
                      ))}
                    </ToggleGroup>
                  </Field>
                )}
                <div className="flex items-center gap-3">
                  <Switch
                    id="individual-shapes"
                    checked={individualShapes}
                    onCheckedChange={(checked) => {
                      setIndividualShapes(checked);
                      if (!checked) setAllShapes(c.rows[0].shape);
                    }}
                  />
                  <Label htmlFor="individual-shapes">
                    Choose shapes individually
                  </Label>
                </div>
              </div>
            </Section>
            {drawable && c.rows.length > 1 && (
              <div className="@container">
                <GapControl
                  chart={c}
                  disabled={busy}
                  onApply={(scale) => {
                    pause(false);
                    update({ scale });
                    preview.current?.querySelector("svg")?.setCurrentTime(0);
                  }}
                />
              </div>
            )}
            <Section title="Details">
              <div className="grid gap-5">
                <Field label="Benchmark notes (optional)" htmlFor="note">
                  <Textarea
                    id="note"
                    maxLength={280}
                    value={c.note ?? ""}
                    placeholder="Hardware, workload, or test conditions"
                    onChange={(e) => update({ note: e.target.value })}
                  />
                </Field>
                <Field
                  label="Benchmark results URL (optional)"
                  htmlFor="link"
                  hint={
                    !validLink(c.link) && (
                      <span className="text-destructive">
                        Enter a full HTTP or HTTPS URL.
                      </span>
                    )
                  }
                >
                  <Input
                    id="link"
                    type="url"
                    maxLength={2048}
                    placeholder="https://…"
                    aria-invalid={!validLink(c.link)}
                    value={c.link ?? ""}
                    onChange={(e) => update({ link: e.target.value.trim() })}
                  />
                </Field>
              </div>
            </Section>
          </fieldset>
        </div>
    </TooltipProvider>
  );
}
// Rendering as a transition lets React pause for the browser, so the first paint never waits on the editor.
const root = createRoot(document.getElementById("root"));
startTransition(() => root.render(<App />));
