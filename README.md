# Thai Tile Studio

8×16 Thai bitmap pixel font editor for SNES. Draw, review, and export precomposed Thai forms (base letters plus combined vowels and tone marks) as two 8×8 SNES 2bpp tiles.

## Live

- https://labs.patipat.org/thai-tile-studio/
- https://kengggg.github.io/thai-tile-studio/

Asset URLs are relative (`./…`), so the same `public/` files work under both `/thai-tile-studio/` prefixes.

## Built-in font

**Thai Pixel Retro** — 385 fixed 8×16 forms:

- 361 forms from the original subset, with 112 refinements (including `ค/ต`, `ข/ช/ซ`, `ผ/ฝ/พ/ฟ`, `ศ/ส`, `ญ/ฐ`, optical shifts for `เ โ ใ ไ า ํ`, and 8 ROM tone-stem fixes)
- 24 added glyphs: `ฃ ฅ ฆ ฌ ฎ ฏ ฑ ฒ ฤ ฦ ฬ ฯ ๐–๙ ฿ 6`

Adapted from **PS LCD 3310** by Pongsathorn Sraouthai. Licensed under the [SIL Open Font License 1.1](public/OFL.txt). This derivative does not use the reserved font name “PS LCD 3310”.

## Local development

No build step. From the repo root:

```bash
python3 -m http.server 4173 --directory public
```

Then open http://localhost:4173/

Reviews are stored in `localStorage` under `thai-tile-studio.review.1` so they do not collide with other labs when `labs.patipat.org` proxies several apps on one origin. **Save JSON** to move work between browsers. Existing `thai-tile-studio.review.1` files remain importable.

## Tests

Zero extra dependencies (Node built-in test runner):

```bash
node --test
```

or `npm test`. Checks font integrity (385 unique 16-byte forms matching the M1 review and bonus fixtures), JSON import/export, 2bpp encoding, and relative asset paths.

## Deploy

Push to `main` (or run **Actions → Deploy GitHub Pages → Run workflow**). `.github/workflows/pages.yml` publishes `public/` with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`. Enable GitHub Pages for this repo with **Source: GitHub Actions**.
