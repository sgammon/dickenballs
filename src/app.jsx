import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  seed,
  valid,
  themes,
  units,
  changeUnit,
  height,
  plotHeight,
  validLink,
  unitLabel,
  higherWins,
  shapes,
  chartSvg,
  crossing,
  focusScale,
  shortNumber,
} from "./chart.mjs";

import { examples } from "./examples.mjs";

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
    <section className="gap-control">
      <h2>Show a performance gap</h2>
      <div className="settings">
        {[first, second].map((value, k) => (
          <label key={k}>
            {k === 0 ? "Compare row" : "With row"}
            <select
              value={value}
              onChange={(e) => {
                const chosen = +e.target.value;
                select(
                  k === 0
                    ? [chosen, chosen === second ? first : second]
                    : [first, chosen],
                );
              }}
            >
              {chart.rows.map((r, i) => (
                <option key={i} value={i} disabled={k === 1 && i === first}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {fast === slow ? (
        <p>These rows have equal crossing times at every speed.</p>
      ) : (
        <>
          <p>
            At <strong>{shortNumber(speed)}×</strong>, {faster.name} crosses in{" "}
            {shortNumber(fast / speed)} s. At its first bounce, the other row
            has traveled {shortNumber((100 * fast) / slow)}% of the track.
          </p>
          <button disabled={disabled} onClick={() => onApply(scale)}>
            {Math.abs(delta) < 1e-10
              ? "Replay this gap"
              : (delta > 0 ? "Speed up " : "Slow down ") +
                shortNumber(10 ** Math.abs(delta)) +
                "× to show gap"}
          </button>
        </>
      )}
    </section>
  );
}

function App() {
  const [c, set] = useState(seed),
    [paused, pause] = useState(false),
    [busy, working] = useState(false),
    [result, report] = useState(null);
  const [individualShapes, setIndividualShapes] = useState(false);
  const help = useRef(null);
  const [source, setSource] = useState(null);
  const { colors } = themes[c.theme];
  const ok = valid(c);
  const update = (patch) => {
    set({ ...c, ...patch });
    report(null);
  };
  const row = (i, patch) =>
    update({ rows: c.rows.map((r, j) => (i === j ? { ...r, ...patch } : r)) });
  const setAllShapes = (shape) =>
    update({ rows: c.rows.map((r) => ({ ...r, shape })) });
  async function share() {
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
      });
      report({
        url,
        message: hasVideo
          ? "Share link ready"
          : "Share link ready with a static card",
      });
    } catch (e) {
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
  const svg = ok ? chartSvg(c, null, { compact }) : "";
  const preview = useRef(null);
  useEffect(() => {
    const node = preview.current?.querySelector("svg");
    if (paused) node?.pauseAnimations();
    else node?.unpauseAnimations();
  }, [svg, paused]);
  return (
    <>
      <header>
        <b className="brand">Dicken Balls Charts</b>
        <span>Chart studio</span>
      </header>
      <main>
        <div className="intro">
          <div className="heading-line">
            <h1>Add some Dicken Balls to your life.</h1>
            <button
              aria-haspopup="dialog"
              onClick={() => help.current.showModal()}
            >
              What is this?
            </button>
          </div>
          <dialog ref={help} aria-labelledby="help-heading">
            <h2 id="help-heading">What is a Dicken Balls chart?</h2>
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
            <p>
              <a href="https://benjdd.com/ec2-io/">
                See Ben’s EC2 storage chart ↗
              </a>
            </p>
            <form method="dialog">
              <button autoFocus>Close</button>
            </form>
          </dialog>
          <p>Turn benchmark numbers into a bouncing-ball comparison.</p>
        </div>
        <section className="preview">
          <div className="bar">
            <b>
              <em /> Live preview
            </b>
            <button onClick={() => pause(!paused)}>
              {paused ? "▶ Play" : "Ⅱ Pause"}
            </button>
          </div>
          {ok ? (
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
                style={{
                  top:
                    ((plotHeight(c, compact) - 28) / height(c, compact)) * 100 +
                    "%",
                }}
                onChange={(e) => update({ scale: +e.target.value })}
              />
            </div>
          ) : (
            <p>
              Enter a chart title, row names, and positive measurements to
              preview.
            </p>
          )}
        </section>
        {ok && c.rows.length > 1 && (
          <GapControl
            chart={c}
            disabled={busy}
            onApply={(scale) => {
              pause(false);
              update({ scale });
              preview.current?.querySelector("svg")?.setCurrentTime(0);
            }}
          />
        )}
        <fieldset disabled={busy}>
          <section>
            <h2>Chart settings</h2>
            <div className="settings">
              <label>
                Load example
                <select
                  value=""
                  onChange={(e) => {
                    const example = examples[Number(e.target.value)];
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
                  }}
                >
                  <option value="" disabled>
                    Choose a comparison…
                  </option>
                  {examples.map((x, i) => (
                    <option key={x.title} value={i}>
                      {x.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Theme
                <select
                  value={c.theme}
                  onChange={(e) => update({ theme: e.target.value })}
                >
                  {Object.keys(themes).map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Measurement unit
                <select
                  value={c.unit}
                  onChange={(e) => update(changeUnit(c, e.target.value))}
                >
                  {Object.keys(units).map((u) => (
                    <option key={u} value={u}>
                      {u === "RPS" ? "Requests per second (RPS)" : u}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Chart title
                <input
                  maxLength="64"
                  value={c.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              {c.unit === "Custom" && (
                <>
                  <label>
                    Unit label
                    <input
                      maxLength={20}
                      value={c.customUnit}
                      onChange={(e) => update({ customUnit: e.target.value })}
                    />
                  </label>
                  <label>
                    Better performance
                    <select
                      value={c.direction}
                      onChange={(e) => update({ direction: e.target.value })}
                    >
                      <option value="higher">Higher values</option>
                      <option value="lower">Lower values</option>
                    </select>
                  </label>
                </>
              )}
              <label>
                Benchmark notes (optional)
                <textarea
                  maxLength={280}
                  value={c.note ?? ""}
                  placeholder="Hardware, workload, or test conditions"
                  onChange={(e) => update({ note: e.target.value })}
                />
              </label>
              <label>
                Benchmark results URL (optional)
                <input
                  type="url"
                  maxLength={2048}
                  placeholder="https://…"
                  value={c.link ?? ""}
                  onChange={(e) => update({ link: e.target.value.trim() })}
                />
                {!validLink(c.link) && "Enter a full HTTP or HTTPS URL."}
              </label>
              <label className="sweep">
                <input
                  type="checkbox"
                  checked={!!c.sweep}
                  onChange={(e) => update({ sweep: e.target.checked })}
                />{" "}
                Include playback slider and sweep the speed in the video
              </label>
            </div>
            {source && (
              <p>
                Example data · <a href={source.source}>{source.credit}</a>
              </p>
            )}
          </section>
          <section>
            <div className="bar">
              <h2>Comparison rows</h2>
              <button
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
                ＋ Add row
              </button>
            </div>
            <p>
              {c.unit === "Custom"
                ? "At 1× speed, the baseline crosses once per second. Other rows move in proportion."
                : c.unit === "RPS"
                  ? "At 1× speed, one crossing represents one request."
                  : "At 1× speed, one crossing takes the specified time."}{" "}
              The first row is the baseline.
            </p>
            <label className="sweep">
              <input
                type="checkbox"
                checked={individualShapes}
                onChange={(e) => {
                  setIndividualShapes(e.target.checked);
                  if (!e.target.checked) setAllShapes(c.rows[0].shape);
                }}
              />{" "}
              Choose shapes individually
            </label>
            {c.rows.map((r, i) => (
              <div className="row" key={i}>
                <i style={{ color: colors[i % colors.length] }}>●</i>
                <label>
                  Name
                  <input
                    maxLength="40"
                    value={r.name}
                    onChange={(e) => row(i, { name: e.target.value })}
                  />
                </label>
                <label>
                  {c.unit === "Custom"
                    ? "Measurement"
                    : higherWins(c)
                      ? "Throughput"
                      : "Latency"}{" "}
                  ({unitLabel(c)})
                  <input
                    type="number"
                    min="1e-18"
                    max="1e21"
                    step="any"
                    value={r.value}
                    onChange={(e) =>
                      row(i, {
                        value: e.target.value === "" ? "" : +e.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  Shape
                  <select
                    value={r.shape}
                    onChange={(e) =>
                      individualShapes
                        ? row(i, { shape: e.target.value })
                        : setAllShapes(e.target.value)
                    }
                  >
                    {Object.keys(shapes).map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <button
                  aria-label={"Remove " + r.name}
                  disabled={c.rows.length === 1}
                  onClick={() =>
                    update({ rows: c.rows.filter((_, j) => j !== i) })
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </section>
          <footer>
            {ok && (
              <a
                download="chart.svg"
                href={"data:image/svg+xml," + encodeURIComponent(chartSvg(c))}
              >
                ↓ Download SVG
              </a>
            )}
            <button className="primary" disabled={!ok || busy} onClick={share}>
              {busy ? "Rendering share card…" : "Create share link ↗"}
            </button>
          </footer>
        </fieldset>
        <p>
          Paste the share link into a tweet to show the chart as a video card.
        </p>
        <div role="status">
          {result && (
            <p>
              {result.message}{" "}
              {result.url && (
                <a href={result.url}>{location.origin + result.url}</a>
              )}
            </p>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
