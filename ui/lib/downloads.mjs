// One control for every file a chart comes in: a label, then a link for each format.
// Shared by the editor and the Worker's share page.
export const formats = [
  { label: "MP4", file: "video.mp4", name: "Download the MP4 video" },
  { label: "GIF", file: "chart.gif", name: "Download the looping GIF" },
  { label: "PNG", file: "card.png", name: "Download the PNG image" },
  { label: "SVG", file: "chart.svg", name: "Download the SVG drawing" },
];
export const groupClass =
  "inline-flex items-stretch overflow-clip rounded-md border border-input bg-background text-sm select-none";
export const labelClass =
  "flex items-center gap-2 ps-4 pe-3 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0";
export const formatClass =
  "flex flex-1 items-center justify-center border-s border-input px-3 font-bold no-underline -outline-offset-2 transition-colors duration-150 ease-out hover:bg-secondary active:bg-border";
