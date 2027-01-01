# Web fonts

Both fonts are served from `public/fonts/` and declared in `src/index.css` (`@font-face`, `font-display: swap`). `index.html` preloads both, because the landing uses both: its title is Outfit and everything else is Inter. The site makes no request to Google Fonts.

| File | Font | Source | Licence | Bytes | sha256 |
|---|---|---|---|---|---|
| `InterVariable.woff2` | Inter 4.1, variable, weights 100–900 | https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip (`web/InterVariable.woff2`, byte-identical; checked 2026-12-21) | SIL OFL 1.1, `Inter-LICENSE.txt` (the zip's `LICENSE.txt`, byte-identical) | 352,240 | `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3` |
| `OutfitVariable.woff2` | Outfit, variable, weights 100–900 | https://github.com/Outfitio/Outfit-Fonts, commit `902773808eb372f70fb34e8946dd1ffe604efc79`, `fonts/variable/Outfit[wght].woff2` (renamed only; fetched 2026-12-21) | SIL OFL 1.1, `Outfit-LICENSE.txt` (the repo's `OFL.txt`, sha256 `c676351bf8576b9aba743cd5eaa8c0e7ee0d51f805d720447b4df4ddb6a2e416`) | 45,064 | `d7340c446921781adfcf7c8fbffab32867904caa14cf6170533f5a58e2051e1b` |

The student guide (`public/student-guide.html`) loads the same Inter file itself.

Until 2026-12-21, `src/index.css` imported both fonts from Google Fonts. That `@import` came after other rules, so browsers dropped it and the build kept no `@font-face` at all: the site showed the system sans-serif.
