import assert from 'node:assert/strict'
import { test } from 'node:test'
import { font } from '../public/font.js'
import { encode, decode, split } from '../public/model.js'
import { suites, layout, screenBytes, stressState } from '../public/stress.js'

test('all 81 screens are four 18-cell rows or shorter, with valid bitmaps', () => {
  const pages = Object.values(suites).flat()
  assert.equal(pages.length, 81)
  for (const page of pages) {
    const lines = layout(page)
    assert.equal(lines.length, 4)
    for (const line of lines) {
      assert.ok(line.length > 0 && line.length <= 18, page.title)
      for (const { key, actual, rows } of line) {
        assert.equal(actual, Object.hasOwn(font, key))
        assert.equal(rows.length, 16)
        assert.ok(rows.every((n) => Number.isInteger(n) && n >= 0 && n <= 255))
        if (key !== ' ') assert.ok(rows.some(Boolean), key)
      }
    }
  }
  assert.equal(Object.keys(font).length, 740)
})

test('the sweep exercises each of 44 bases, eight vowel choices and four tones once', () => {
  const cells = suites.sweep.flatMap((p) => layout(p).flat()).filter((c) => c.key !== ' ')
  const keys = new Set(cells.map((c) => c.key))
  assert.equal(cells.length, 1408)
  assert.equal(keys.size, 1408)
  assert.equal(cells.filter((c) => c.actual).length, 477)
  for (const c of 'กขฃคฅฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ')
    for (const v of ['', ...'ัิีึืุู']) for (const t of '่้๊๋') assert.ok(keys.has(c + v + t))
})

test('simulated marks keep their own pixels, track collisions and never change real bitmaps', () => {
  const original = structuredClone(font)
  const editedBase = font['ฏ'].slice()
  editedBase[0] = 128
  const entries = { ฏ: { rows: editedBase.slice() } }
  const [line] = layout({ lines: ['ฏูญุฐูฎุ'] }, entries)
  assert.ok(line.every((c) => !c.actual))
  assert.equal(line[0].rows[0], 128)
  assert.ok(line[0].overlap.some(Boolean))
  for (const c of line.slice(1, 3)) assert.equal(c.rows[13], 0)
  assert.deepEqual(entries['ฏ'].rows, editedBase)
  assert.deepEqual(font, original)
  assert.throws(() => screenBytes(layout(suites.checks[0])))
})

test('sara am source encodings stay distinct but produce the same cells', () => {
  const [native, expanded] = suites.retro[2].lines
  assert.notEqual(native, expanded)
  assert.deepEqual(split(native), split(expanded))
  const [a, b, c, d] = layout(suites.checks[13])
  assert.deepEqual(a, b)
  assert.deepEqual(c, d)
})

test('2bpp screen matches current M1 pixels at all positions, including padding and edits', () => {
  const edits = { ป: { rows: Array(16).fill(85) } }
  for (const page of suites.retro) {
    const bytes = screenBytes(layout(page, edits))
    assert.equal(bytes.length, 2304)
    page.lines.forEach((line, y) => {
      const keys = split(line)
      for (let x = 0; x < 18; x++) {
        const k = keys[x]
        const rows = edits[k]?.rows ?? font[k] ?? Array(16).fill(0)
        for (let r = 0; r < 16; r++) {
          const i = y * 576 + (r < 8 ? 0 : 288) + x * 16 + 2 * (r % 8)
          assert.equal(bytes[i], rows[r])
          assert.equal(bytes[i + 1], rows[r])
        }
      }
    })
  }
  const overflow = layout({ lines: ['ก'.repeat(19), '', '', ''] })
  assert.throws(() => screenBytes(overflow))
})

test('stress decisions are optional and cannot create font edits or approvals', () => {
  const legacy = encode({}, 'ก')
  const empty = { group: 'retro', index: 0, results: {} }
  assert.deepEqual(stressState(decode(legacy).stress), empty)
  const stress = { group: 'sweep', index: 43, results: { 'sweep-43': 'check', 'retro-0': 'pass' } }
  const valid = decode(JSON.parse(JSON.stringify({ ...legacy, stress })))
  assert.deepEqual(stressState(valid.stress), stress)
  assert.deepEqual(valid.entries, {})
  assert.deepEqual(
    stressState({
      group: 'constructor',
      index: -1,
      results: { 'bad-0': 'pass', 'retro-1': 'invalid' },
    }),
    empty,
  )
})
