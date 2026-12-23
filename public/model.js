import { font } from './font.js'
import { draftSamples } from './draft-samples.js'
import { draftKeys } from './drafts.js'
import { samples } from './samples.js'

export const isThai = (k) => /[ก-๛]/u.test(k[0])
export const keys = Object.keys(font).sort(
  (a, b) => Number(!isThai(a)) - Number(!isThai(b)) || (a < b ? -1 : a > b ? 1 : 0),
)
// Queues share one review record per glyph. Keep the original export order.
export const reviewSets = {
  all: keys,
  first64: draftKeys.slice(0, 64),
  gaps: draftKeys,
  remaining: draftKeys.slice(64),
}
export const isReviewSet = (name) => typeof name === 'string' && Object.hasOwn(reviewSets, name)
export const split = (s) => s.replace(/([่้๊๋]?)ำ/gu, 'ํ$1า').match(/[^ัิ-ฺ็-๎][ัิ-ฺ็-๎]*/gu) || []
export const examples = new Map(keys.map((k) => [k, []]))
// Keep each new form's three previews first, even when another example contains it.
for (const k of draftKeys) {
  for (const text of draftSamples[k]) examples.get(k).push({ text, cells: split(text) })
}
for (const text of [
  ...samples,
  'ง ง่ ง์',
  'ก ไก่',
  'A B',
  '1 2 3',
  'ฃ ฅ ฆ',
  'ฌ ฎ ฏ',
  'ฑ ฒ ฤ',
  'ฦ ฬ ฯ',
  '๐ ๑ ๒ ๓',
  '๔ ๕ ๖ ๗',
  '๘ ๙ ฿ 6',
]) {
  const cells = split(text)
  if (cells.length > 18 || cells.some((k) => !examples.has(k))) continue
  for (const k of new Set(cells)) {
    if (!Object.hasOwn(draftSamples, k)) examples.get(k).push({ text, cells })
  }
}
for (const k of keys) {
  if (!examples.get(k).length) examples.get(k).push({ text: k, cells: [k] })
}

export const labels = { open: 'Unreviewed', approved: 'Approved', revise: 'Needs work' }
export const storageKey = 'thai-tile-studio.review.1'
const object = (x) => x && typeof x === 'object' && !Array.isArray(x)
const valid = (rows) =>
  Array.isArray(rows) &&
  rows.length === 16 &&
  rows.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)

// Previous fixed-width exports store only edits in data.E. Never copy file metadata into the UI.
export function decode(obj) {
  if (
    !object(obj) ||
    !object(obj.data?.E) ||
    !object(obj.review) ||
    (obj.schema && obj.schema !== storageKey) ||
    (obj.format && !String(obj.format).endsWith('.thai.review.e.v1'))
  )
    throw Error('Unsupported review file')
  const entries = {}
  for (const [k, rows] of Object.entries(obj.data.E)) {
    if (!examples.has(k) || !valid(rows)) throw Error('Invalid bitmap')
    entries[k] = { rows }
  }
  for (const [k, r] of Object.entries(obj.review)) {
    if (
      !examples.has(k) ||
      !object(r) ||
      !Object.hasOwn(labels, r.status) ||
      typeof r.note !== 'string'
    )
      throw Error('Invalid review')
    entries[k] = { ...entries[k], status: r.status, note: r.note }
  }
  if (!Object.keys(entries).length && !obj.schema) throw Error('Empty review')
  return {
    entries,
    current: examples.has(obj.current) ? obj.current : '',
    stress: obj.stress,
    reviewSet: isReviewSet(obj.reviewSet) ? obj.reviewSet : 'all',
  }
}
export function encode(entries, current, reviewSet = 'all') {
  const review = {},
    E = {}
  for (const [k, r] of Object.entries(entries)) {
    if (r.rows) E[k] = r.rows
    if (r.note || r.status) review[k] = { status: r.status || 'open', note: r.note || '' }
  }
  return {
    schema: storageKey,
    ...(reviewSet === 'all' ? {} : { reviewSet }),
    mode: 'E',
    spacing: 'fixed',
    styleE: 'lcd',
    data: { E },
    review,
    current,
  }
}
export const bitmap = (entries, k) => entries[k]?.rows || font[k]
export const tileBytes = (rows) => Uint8Array.from(rows.flatMap((b) => [b, b]))

// Fixed frequency order, regardless of the visible review filter. Each form is
// its upper tile followed by its lower tile. Keep local edits isolated per key.
export function batchBytes(entries, reviewSet = 'first64') {
  const forms = reviewSets[reviewSet]
  const out = new Uint8Array(forms.length * 32)
  forms.forEach((k, i) => out.set(tileBytes(bitmap(entries, k)), i * 32))
  return out
}
