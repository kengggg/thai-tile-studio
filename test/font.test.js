import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { font } from '../public/font.js'
import { isThai, keys } from '../public/model.js'

const fixtures = new URL('./fixtures/', import.meta.url)
const review = JSON.parse(readFileSync(new URL('thai-tile-review.json', fixtures), 'utf8'))
const bonus = JSON.parse(readFileSync(new URL('thai-pixel-retro-bonus.json', fixtures), 'utf8'))

const validRows = (rows) =>
  Array.isArray(rows) &&
  rows.length === 16 &&
  rows.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)

describe('font.js integrity', () => {
  test('has 449 unique forms', () => {
    const names = Object.keys(font)
    assert.equal(names.length, 449)
    assert.equal(new Set(names).size, 449)
    assert.equal(keys.length, 449)
    assert.equal(new Set(keys).size, 449)
  })

  test('each form is exactly 16 bytes 0..255', () => {
    for (const [k, rows] of Object.entries(font)) {
      assert.ok(validRows(rows), `invalid bitmap for ${JSON.stringify(k)}`)
    }
  })

  test('matches all 112 Thai Pixel Retro M1 refinements', () => {
    const E = review.data.E
    assert.equal(Object.keys(E).length, 112)
    for (const [k, rows] of Object.entries(E)) {
      assert.ok(k in font, `missing refined form ${JSON.stringify(k)}`)
      assert.deepEqual(font[k], rows, `mismatch for ${JSON.stringify(k)}`)
    }
  })

  test('includes all 24 bonus glyphs', () => {
    const glyphs = bonus.glyphs
    assert.equal(Object.keys(glyphs).length, 24)
    for (const [k, rows] of Object.entries(glyphs)) {
      assert.ok(k in font, `missing bonus form ${JSON.stringify(k)}`)
      assert.deepEqual(font[k], rows, `mismatch for ${JSON.stringify(k)}`)
    }
  })

  test('credits Thai Pixel Retro, not the reserved PS LCD 3310 name as the font title', () => {
    const header = readFileSync(new URL('../public/font.js', import.meta.url), 'utf8')
      .split('\n')[0]
    assert.match(header, /Thai Pixel Retro/)
    assert.match(header, /PS LCD 3310/)
    assert.match(header, /Pongsathorn Sraouthai/)
  })

  test('character-kind filters still partition every form', () => {
    const thai = keys.filter((k) => isThai(k))
    const other = keys.filter((k) => !isThai(k))
    const base = thai.filter((k) => k.length === 1)
    const marks = thai.filter((k) => k.length > 1)
    assert.equal(thai.length + other.length, 449)
    assert.equal(base.length + marks.length, thai.length)
    for (const k of Object.keys(bonus.glyphs)) {
      if (k === '6') assert.equal(isThai(k), false, 'ASCII 6 is Other')
      else {
        assert.equal(isThai(k), true, `${k} should be Thai`)
        assert.equal(k.length, 1, `${k} should be a single (base) form`)
      }
    }
  })
})
