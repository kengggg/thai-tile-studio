import { draftKeys } from './drafts.js'
import { gapData } from './gap-data.js'
import { font } from './font.js'
import { split } from './model.js'
import { suites } from './stress.js'

// The original batch keeps its published order even when the remaining queue changes.
const batchOrder = new Map(draftKeys.map((glyph, i) => [glyph, i + 1]))

// The sweep fixes both the order and the universe of forms. Only the evidence
// is precomputed. Membership and drawing priorities follow the shipped font.
export const rows = suites.sweep
  .flatMap((page) => page.lines.flatMap((line) => line.split(' ')))
  .map((glyph) => {
    const [orst, libthai, tnc, ttc, ...examples] = gapData[glyph] ?? [0, 0, 0, 0]
    const inFont = Object.hasOwn(font, glyph)
    const draftOrder = batchOrder.get(glyph) ?? null
    return { glyph, inFont, orst, libthai, tnc, ttc, examples, draftOrder, rank: null }
  })

const byKey = new Map(rows.map((row) => [row.glyph, row]))
const frequency = (a, b) => b.tnc - a.tnc || b.ttc - a.ttc
const attested = (row) => row.orst > 0 || row.libthai > 0
const used = rows.filter(attested)
const ranked = used.filter((row) => !row.inFont).sort(frequency)
ranked.forEach((row, i) => (row.rank = i + 1))
const total = used.reduce((sum, row) => sum + row.tnc, 0)

export function coverage(n) {
  const covered = used.filter((row) => row.inFont || row.rank <= n)
  return (100 * covered.reduce((sum, row) => sum + row.tnc, 0)) / total
}

const scopes = {
  first64drafts: (r) => r.inFont && r.draftOrder !== null,
  missing: (r) => !!r.rank,
  first32: (r) => r.rank && r.rank <= 32,
  first64: (r) => r.rank && r.rank <= 64,
  first128: (r) => r.rank && r.rank <= 128,
  orst: (r) => r.rank && r.orst,
  supp: (r) => r.rank && !r.orst,
  have: (r) => r.inFont && attested(r),
  unseen: (r) => !attested(r),
  all: () => true,
}

export const codes = (key) =>
  [...key].map((c) => 'U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join(' ')

export function selectRows({ scope = 'missing', base = '', tone = '', query = '', sort = 'rank' } = {}) {
  const term = query.trim()
  const selected = rows.filter(
    (r) =>
      scopes[scope](r) &&
      r.glyph.startsWith(base) &&
      r.glyph.endsWith(tone) &&
      (!term ||
        r.glyph.includes(term) ||
        r.examples.some((w) => w.includes(term)) ||
        codes(r.glyph).includes(term.toUpperCase())),
  )
  if (sort === 'freq') selected.sort(frequency)
  if (sort === 'rank') {
    const field = scope === 'first64drafts' ? 'draftOrder' : 'rank'
    selected.sort((a, b) => (a[field] ?? Infinity) - (b[field] ?? Infinity))
  }
  return selected
}

export function inspectText(text) {
  const result = { missing: [], unseen: [], outside: [] }
  for (const key of new Set(split(text.replace(/[\r\n\t]/g, ' ')))) {
    if (Object.hasOwn(font, key)) continue
    const row = byKey.get(key)
    if (!row) result.outside.push(key)
    else if (attested(row)) result.missing.push(key)
    else result.unseen.push(key)
  }
  return result
}
