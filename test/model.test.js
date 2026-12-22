import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { font } from '../public/font.js'
import {
  bitmap,
  decode,
  encode,
  examples,
  keys,
  split,
  storageKey,
  tileBytes,
} from '../public/model.js'

const review = JSON.parse(
  readFileSync(new URL('./fixtures/thai-tile-review.json', import.meta.url), 'utf8'),
)

const rows16 = (fill = 0) => Array.from({ length: 16 }, () => fill)

describe('model.js import/export', () => {
  test('localStorage / JSON schema key stays namespaced', () => {
    assert.equal(storageKey, 'thai-tile-studio.review.1')
    assert.ok(storageKey.startsWith('thai-tile-studio.'))
  })

  test('imports existing thai-tile-studio.review.1 JSON', () => {
    const { entries, current } = decode(review)
    assert.equal(current, 'ค')
    assert.equal(Object.keys(entries).length, 112)
    assert.deepEqual(entries['ค'].rows, review.data.E['ค'])
    assert.equal(entries['ค'].status, 'approved')
    assert.equal(typeof entries['ค'].note, 'string')
    assert.deepEqual(bitmap(entries, 'ค'), font['ค'])
    assert.deepEqual(bitmap({}, 'ก'), font['ก'])
  })

  test('encode/decode round-trips edits, including a bonus glyph', () => {
    const entries = {
      ค: { rows: rows16(7), status: 'revise', note: 'stem' },
      ฆ: { rows: font['ฆ'].slice(), status: 'approved', note: '' },
      6: { rows: rows16(9), status: 'open', note: 'latin six' },
    }
    const payload = encode(entries, 'ฆ')
    assert.equal(payload.schema, storageKey)
    assert.equal(payload.mode, 'E')
    assert.deepEqual(payload.data.E['ค'], rows16(7))
    assert.deepEqual(payload.data.E['6'], rows16(9))
    assert.ok(payload.data.E['ฆ'])
    const again = decode(payload)
    assert.equal(again.current, 'ฆ')
    assert.deepEqual(again.entries['ค'].rows, rows16(7))
    assert.equal(again.entries['ค'].status, 'revise')
    assert.deepEqual(again.entries['6'].rows, rows16(9))
  })

  test('rejects a different schema and unknown form keys', () => {
    assert.throws(() => decode({ ...review, schema: 'other.review.1' }))
    assert.throws(() =>
      decode({
        schema: storageKey,
        data: { E: { ZZZ: rows16(1) } },
        review: {},
      }),
    )
    assert.throws(() =>
      decode({
        schema: storageKey,
        data: { E: { ก: [1, 2, 3] } },
        review: {},
      }),
    )
  })

  test('legacy files without schema still import when they carry edits', () => {
    const { schema, ...legacy } = review
    const { entries } = decode(legacy)
    assert.ok(entries['ค'].rows)
  })
})

describe('2bpp encoding', () => {
  test('duplicates each of 16 row bytes (top then bottom 8×8, 32 bytes)', () => {
    const rows = font['ก']
    const out = tileBytes(rows)
    assert.equal(out.length, 32)
    assert.ok(out instanceof Uint8Array)
    for (let i = 0; i < 16; i++) {
      assert.equal(out[i * 2], rows[i])
      assert.equal(out[i * 2 + 1], rows[i])
    }
  })

  test('encodes a bonus glyph the same way', () => {
    const rows = font['฿']
    const out = tileBytes(rows)
    assert.equal(out.length, 32)
    assert.deepEqual([...out], rows.flatMap((b) => [b, b]))
  })
})

describe('preview coverage', () => {
  test('every form has at least one preview example', () => {
    assert.equal(examples.size, 385)
    for (const k of keys) {
      const list = examples.get(k)
      assert.ok(list && list.length, `no preview for ${JSON.stringify(k)}`)
      assert.ok(list[0].cells.includes(k))
    }
  })

  test('split still maps ำ to nikhahit + sara a', () => {
    assert.deepEqual(split('คำ'), ['คํ', 'า'])
  })
})
