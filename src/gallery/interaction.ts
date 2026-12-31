// Preview-only motion switch. App components are not edited; this only
// stamps the document so gallery CSS and vendor demos can honour the toggle.
const root = document.documentElement
const sync = () => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced) root.dataset.motion = 'off'
}
sync()
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', sync)
