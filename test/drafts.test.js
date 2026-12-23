import assert from 'node:assert/strict'
import { test } from 'node:test'
import { font as original } from '../public/base-font.js'
import { draftKeys, drafts } from '../public/drafts.js'
import { font } from '../public/font.js'
import { batchBytes, bitmap, decode, encode, examples, split, tileBytes } from '../public/model.js'
import { layout } from '../public/stress.js'

test('all 64 assembled forms are distinct from M1 and preserve base pixels', () => {
  assert.equal(Object.keys(original).length, 385)
  assert.equal(draftKeys.length, 64)
  const seen = new Set(Object.values(original).map((rows) => rows.join()))
  for (const key of draftKeys) {
    assert.equal(original[key], undefined)
    const base = original[key[0]], rows = drafts[key]
    assert.deepEqual(font[key], rows)
    assert.equal(rows.length, 16)
    assert.ok(!seen.has(rows.join()), key)
    seen.add(rows.join())
    base.forEach((v, i) => assert.equal(rows[i] & v, v, key))
    assert.deepEqual(rows.slice(6, 14), base.slice(6, 14), key)
    if (!/[ุู]/.test(key)) assert.deepEqual(rows.slice(14), base.slice(14), key)
    else assert.ok(rows[14] && rows[15], key)
    if (/[ัิีึื]/.test(key)) assert.ok(rows.slice(0, 3).every(Boolean), key)
    if ('ชซสปฟ'.includes(key[0])) assert.equal(rows[5] & 4, 0, key)
    const [[cell]] = layout({ lines: [key] })
    assert.ok(cell.actual)
    assert.deepEqual(cell.rows, rows)
  }
  assert.deepEqual(drafts['ปู่'].slice(0, 14), original['ป่'].slice(0, 14))
  assert.deepEqual(drafts['ปู่'].slice(14), original['ฟู'].slice(14))
  assert.deepEqual(drafts['ญี่'].slice(7), original['ญ'].slice(7))
  assert.deepEqual(drafts['ซึ่'].slice(3), original['ซึ้'].slice(3))
})

test('each form has three renderable in-context previews', () => {
  const unique = new Set()
  for (const key of draftKeys) {
    assert.equal(examples.get(key).length, 3)
    for (const { text, cells } of examples.get(key)) {
      unique.add(text)
      assert.deepEqual(cells, split(text))
      assert.ok(cells.includes(key) && cells.length <= 18, text)
      assert.ok(cells.every((k) => Object.hasOwn(font, k)), text)
    }
  }
  assert.equal(unique.size, 192)
})

test('batch edits and approvals round-trip without changing donors or other forms', () => {
  const k = draftKeys[0], changed = font[k].slice()
  changed[2] ^= 64
  const entries = {
    [k]: { rows: changed, status: 'approved', note: 'ตรวจแล้ว' },
    ก: { status: 'revise', note: 'M1' },
  }
  const saved = decode(JSON.parse(JSON.stringify(encode(entries, k, true))))
  assert.equal(saved.first64, true)
  assert.equal(saved.current, k)
  assert.deepEqual(saved.entries, entries)
  assert.equal(decode(encode({}, 'ก')).first64, false)
  assert.deepEqual(decode(encode({}, k, true)).entries, {})
  assert.notDeepEqual(bitmap({}, k), changed)
  assert.deepEqual(bitmap(saved.entries, k[0]), original[k[0]])
  const bytes = batchBytes(saved.entries)
  assert.equal(bytes.length, 2048)
  draftKeys.forEach((key, i) =>
    assert.deepEqual(bytes.slice(i * 32, (i + 1) * 32), tileBytes(i ? font[key] : changed)),
  )
})
