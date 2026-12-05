import { chartSvg, height, plotHeight, shortNumber } from "./chart.mjs";

const config = document.querySelector("#chart-settings");
if (config) {
  const chart = JSON.parse(config.textContent);
  const control = document.querySelector(".graphic input");
  const query = matchMedia("(max-width:600px)");
  function draw() {
    chart.scale = Number(control.value);
    control.setAttribute(
      "aria-valuetext",
      shortNumber(10 ** chart.scale) + " times",
    );
    document.querySelector(".graphic .drawing").innerHTML = chartSvg(
      chart,
      null,
      { compact: query.matches },
    );
    control.style.top =
      100 *
        ((plotHeight(chart, query.matches) - 28) /
          height(chart, query.matches)) +
      "%";
  }
  query.addEventListener("change", draw);
  control.addEventListener("input", draw);
  draw();
}
