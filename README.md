# Thai Tile Studio

8×16 Thai bitmap pixel font editor for SNES. Draw, review, and export precomposed Thai forms (base letters plus combined vowels and tone marks) as two 8×8 SNES 2bpp tiles.

## Live

- https://labs.patipat.org/thai-tile-studio/
- https://kengggg.github.io/thai-tile-studio/

Asset URLs are relative (`./…`), so the same `public/` files work under both `/thai-tile-studio/` prefixes.

## Built-in font

**Thai Pixel Retro** contains 740 fixed 8×16 forms.

- 361 forms from the original subset, with 112 refinements (including `ค/ต`, `ข/ช/ซ`, `ผ/ฝ/พ/ฟ`, `ศ/ส`, `ญ/ฐ`, optical shifts for `เ โ ใ ไ า ํ`, and 8 ROM tone-stem fixes)
- 24 added glyphs including `ฃ ฅ ฆ ฌ ฎ ฏ ฑ ฒ ฤ ฦ ฬ ฯ ๐–๙ ฿ 6`
- 355 individually editable combinations assembled from the 385 original forms

Adapted from **PS LCD 3310** by Pongsathorn Sraouthai. Licensed under the [SIL Open Font License 1.1](public/OFL.txt). This derivative does not use the reserved font name “PS LCD 3310”.

## Review the 355 font gaps

Choose a queue beside **All 740**. Each queue uses the same edits, review status and notes for a given form.

| Queue | Ranks by frequency | SNES 2bpp export |
| --- | --- | ---: |
| [Font gaps 355](https://labs.patipat.org/thai-tile-studio/?review=gaps) | 1–355, all assembled forms | 11,360 bytes |
| [Review 64](https://labs.patipat.org/thai-tile-studio/?review=first64) | 1–64, ซึ่ to ก๋, original order and bitmaps | 2,048 bytes |
| [New 291](https://labs.patipat.org/thai-tile-studio/?review=remaining) | 65–355, ตี้ to รู๋ | 9,312 bytes |

Each draft starts unreviewed with three word, phrase or comparison previews. Compare the M1 base, the assembled original and your current bitmap. Draw on the grid and use **Restore** to reset only the selected form. **Approve & next** (Enter) and **Needs work** (F) jump to the next unreviewed form in the queue. Filter by status to revisit flags. The gap number beside the previews always refers to the full 355.

**Save JSON** stores the active review set, position, edits, notes, status and stress results. Existing M1 and first-64 reviews remain valid. The queue export saves all its forms, including filtered and unapproved work, with current edits in frequency order. Each form occupies 32 bytes, upper tile then lower tile. The 355-form export is the 64-form export followed by the 291-form export.

Run `node scripts/build-drafts.mjs` to regenerate [the bitmaps](public/drafts.js) from [the original font](public/base-font.js). The generator copies donor masks into the top and bottom zones, preserves consonant pixels, checks for clipped or overlapping pixels and rejects duplicate forms. It preserves the first 64 drawings and adjusts the new stacks to separate the bottom stroke of the tone from the top of the vowel. It never reads local edits.

## Stress test

Choose **Stress test** in the project bar to open an 18-column, four-row screen above the editor. The enlarged canvas has an optional tile grid. The 1× canvas shows the 144×64 pixel screen.

- **Thai Pixel Retro** contains three screens made entirely from the original 385 forms.
- **Stress cases** contains 32 pages covering descenders, stacked marks, both sara am encodings, line boundaries and dialogue.
- **Consonant sweep** covers 44 bases × 8 vowel choices × 4 tone marks (1,408 combinations). Some combinations exist only for testing.
- **Pangrams** contains two short coverage checks.

White pixels use the actual bitmap, including local edits. Tap a white cell to edit it. Amber marks a missing form. **Simulate gaps** approximates missing cells for inspection. Red marks shared pixels in the simulated layers. A precomposed bitmap has no layer history, so these highlights cannot diagnose collisions in the actual font. Turn simulation off to see empty boxes at the same positions.

**Pass** and **Recheck** are manual page decisions. They travel with the review JSON and stay separate from glyph approvals. **Export screen** writes 2,304 bytes in tile-row order when every cell exists in the font. Synthetic cells never enter the library, review bitmaps or exports.

## Font gaps

Open [Gap report](https://labs.patipat.org/thai-tile-studio/gaps.html) from the toolbar or follow the consonant link on any **Consonant sweep** screen. The report compares the 1,408 combinations with the built-in font. It does not install simulated forms or change review data.

- The Royal Society list distributed by [PyThaiNLP](https://github.com/PyThaiNLP/pythainlp/tree/ed01f9add34139ed1852f1fa0c19bf4cb8d1762f/pythainlp/corpus) and the [LibThai 0.1.30 word lists](https://github.com/tlwg/libthai/tree/v0.1.30/data) excluding `tdict-spell.txt` contain 42,843 distinct entries in total. Studio's cell splitter finds 476 sweep forms among them. The original font has 121. The review queue adds 355 (340 from the first list and 15 more from LibThai). All 476 now have bitmaps, including unreviewed drafts.
- The other 932 combinations include the shipped form ฮึ้. Absence from the lists does not prove that a spelling is invalid. Full words preserve initial clusters such as กรี๊ด, ปลั๊ก and กว๊าน.
- Review priorities use frequency-weighted occurrences in Thai-only entries of the Thai National Corpus, with the Thai Textbook Corpus and sweep order as tie breakers. The first 64 additions raise weighted coverage of these 476 forms from 91.52% to 98.55%. This measures individual cells, not full words or translations.
- Click any draft in the report to review that form. Paste a translation to see missing cells in and outside the sweep. For example, งิ in เงิน falls outside the sweep. Text stays in the browser. Copy or export the filtered list as TXT or JSON. These exports are planning lists and cannot replace or restore a review.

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

or `npm test`. Checks font integrity (740 unique forms, M1 and bonus fixtures, new bitmap composition, weighted coverage), JSON import/export, 2bpp encoding, and relative asset paths.

## Deploy

Push to `main` (or run **Actions → Deploy GitHub Pages → Run workflow**). `.github/workflows/pages.yml` publishes `public/` with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`. Enable GitHub Pages for this repo with **Source: GitHub Actions**.
