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

## Stress test

Choose **Stress test** in the project bar to open an 18-column, four-row screen above the editor. The enlarged canvas has an optional tile grid. The 1× canvas shows the 144×64 pixel screen.

- **Thai Pixel Retro** contains three screens made entirely from the 385 built-in forms.
- **Stress cases** contains 32 pages covering descenders, stacked marks, both sara am encodings, line boundaries and dialogue.
- **Consonant sweep** covers 44 bases × 8 vowel choices × 4 tone marks (1,408 combinations). Some combinations exist only for testing.
- **Pangrams** contains two short coverage checks.

White pixels use the actual bitmap, including local edits. Tap a white cell to edit it. Amber marks a missing form. **Simulate gaps** approximates missing cells for inspection. Red marks shared pixels in the simulated layers. A precomposed bitmap has no layer history, so these highlights cannot diagnose collisions in the actual font. Turn simulation off to see empty boxes at the same positions.

**Pass** and **Recheck** are manual page decisions. They travel with the review JSON and stay separate from glyph approvals. **Export screen** writes 2,304 bytes in tile-row order when every cell exists in the font. Synthetic cells never enter the library, review bitmaps or exports.

## Font gaps

Open [Font gaps](https://labs.patipat.org/thai-tile-studio/gaps.html) from the toolbar or follow the consonant link on any **Consonant sweep** screen. The report compares the 1,408 combinations with the built-in font. It does not install simulated forms or change review data.

- The Royal Society list distributed by [PyThaiNLP](https://github.com/PyThaiNLP/pythainlp/tree/ed01f9add34139ed1852f1fa0c19bf4cb8d1762f/pythainlp/corpus) and the [LibThai 0.1.30 word lists](https://github.com/tlwg/libthai/tree/v0.1.30/data) excluding `tdict-spell.txt` contain 42,843 distinct entries in total. Studio's cell splitter finds 476 sweep forms among them. Of those, 121 are present and 355 are missing (340 from the first list and 15 more from LibThai).
- The other 932 combinations include the shipped form ฮึ้. Absence from the lists does not prove that a spelling is invalid. Full words preserve initial clusters such as กรี๊ด, ปลั๊ก and กว๊าน.
- Drawing priorities use frequency-weighted occurrences in Thai-only entries of the Thai National Corpus, with the Thai Textbook Corpus and sweep order as tie breakers. The first 64 additions would raise weighted coverage of these 476 forms from 91.52% to 98.55%. This measures individual cells, not full words or translations.
- Paste a translation to see missing cells inside the queue, elsewhere in the sweep and outside the sweep. Text stays in the browser. Copy or export the filtered list as TXT or JSON. These exports are planning lists and cannot replace or restore a review.

The published site reads only the generated evidence in `public/gap-data.js`. To reproduce it, prepare the pinned inputs listed in [the generator](scripts/build-gap-data.mjs) outside the repository. Run `node scripts/build-gap-data.mjs /path/to/inputs` and `node --test`. Raw dictionaries and frequency lists are not needed at runtime.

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
