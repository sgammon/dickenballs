import posthog from "posthog-js";

export function start(token) {
  posthog.init(token, {
    api_host: "https://w.elide.events",
    defaults: "2026-01-30",
    autocapture: true,
    capture_pageview: true,
    capture_pageleave: true,
    capture_dead_clicks: true,
    rageclick: true,
    capture_heatmaps: true,
    capture_exceptions: true,
    capture_performance: { web_vitals: true, network_timing: true },
    disable_session_recording: false,
    enable_recording_console_log: true,
    session_recording: { maskAllInputs: true },
    disable_surveys: false,
    loaded: (ph) => {
      ph.register({
        app: "dickenballs.xyz",
        page_kind: location.pathname.endsWith("/player")
          ? "player"
          : location.pathname.startsWith("/c/")
            ? "benchmark"
            : "generator",
      });
      ph.startSessionRecording();
    },
  });
  window.posthog = posthog;
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a");
    if (!a) return;
    if (a.hasAttribute("download"))
      posthog.capture("chart_downloaded", {
        format: a.download.split(".").pop() || a.pathname.split(".").pop(),
      });
    if (a.hasAttribute("data-results-link"))
      posthog.capture("benchmark_results_opened");
  });
  document.addEventListener(
    "playing",
    (e) => {
      if (e.target instanceof HTMLVideoElement)
        posthog.capture("benchmark_video_played");
    },
    true,
  );
}
