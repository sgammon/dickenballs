// Runs before first paint so a saved or system dark preference never flashes light.
try {
  const saved = localStorage.getItem("mode");
  if (
    saved === "dark" ||
    (!saved && matchMedia("(prefers-color-scheme: dark)").matches)
  )
    document.documentElement.classList.add("dark");
} catch {}
