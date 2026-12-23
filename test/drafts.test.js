import assert from 'node:assert/strict'
import { test } from 'node:test'
import { font as original } from '../public/base-font.js'
import { draftKeys, drafts } from '../public/drafts.js'
import { draftSamples } from '../public/draft-samples.js'
import { font } from '../public/font.js'
import { batchBytes, bitmap, decode, encode, examples, reviewSets, split, tileBytes } from '../public/model.js'
import { layout } from '../public/stress.js'

test('all 355 assembled forms are distinct from M1 and preserve base pixels', () => {
  assert.equal(Object.keys(original).length, 385)
  assert.equal(draftKeys.length, 355)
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
    if ('ชซสปฝฟฮ'.includes(key[0])) assert.equal(rows[5] & 4, 0, key)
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
  assert.deepEqual(Object.keys(draftSamples), draftKeys)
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
  assert.equal(unique.size, 1065)
})

test('batch edits and approvals round-trip without changing donors or other forms', () => {
  const k = draftKeys[0], changed = font[k].slice()
  changed[2] ^= 64
  const entries = {
    [k]: { rows: changed, status: 'approved', note: 'ตรวจแล้ว' },
    ก: { status: 'revise', note: 'M1' },
  }
  const saved = decode(JSON.parse(JSON.stringify(encode(entries, k, 'first64'))))
  assert.equal(saved.reviewSet, 'first64')
  assert.equal(saved.current, k)
  assert.deepEqual(saved.entries, entries)
  assert.equal(decode(encode({}, 'ก')).reviewSet, 'all')
  assert.deepEqual(decode(encode({}, k, 'first64')).entries, {})
  assert.notDeepEqual(bitmap({}, k), changed)
  assert.deepEqual(bitmap(saved.entries, k[0]), original[k[0]])
  const bytes = batchBytes(saved.entries)
  assert.equal(bytes.length, 2048)
  reviewSets.first64.forEach((key, i) =>
    assert.deepEqual(bytes.slice(i * 32, (i + 1) * 32), tileBytes(i ? font[key] : changed)),
  )
})

test('new stacks separate the tone from the top of the vowel', () => {
  for (const k of reviewSets.remaining) {
    if (/[ัิีึื]/.test(k)) assert.equal(drafts[k][2] & drafts[k][3], 0, k)
  }
})

test('both batches form one ranked queue, including saved edits on either side of the split', () => {
  const { first64, remaining, gaps } = reviewSets
  assert.deepEqual([first64.length, remaining.length, gaps.length], [64, 291, 355])
  assert.deepEqual([...first64, ...remaining], draftKeys)
  assert.deepEqual([first64[0], first64.at(-1), remaining[0], remaining.at(-1)], ['ซึ่', 'ก๋', 'ตี้', 'รู๋'])
  const entries = {
    ก๋: { rows: Array(16).fill(1), note: 'ก่อน', status: 'approved' },
    ตี้: { rows: Array(16).fill(2), note: 'หลัง', status: 'revise' },
    รู๋: { rows: Array(16).fill(3), note: '', status: 'open' },
  }
  for (const name of Object.keys(reviewSets)) {
    const current = reviewSets[name].at(-1)
    const state = decode(JSON.parse(JSON.stringify(encode(entries, current, name))))
    assert.equal(state.reviewSet, name)
    assert.equal(state.current, current)
    assert.deepEqual(state.entries, entries)
  }
  const full = batchBytes(entries, 'gaps')
  assert.equal(full.length, 11360)
  assert.deepEqual(full.slice(0, 2048), batchBytes(entries, 'first64'))
  assert.deepEqual(full.slice(2048), batchBytes(entries, 'remaining'))
  for (const [i, k] of gaps.entries()) {
    assert.deepEqual(full.slice(i * 32, (i + 1) * 32), tileBytes(entries[k]?.rows || drafts[k]))
  }
})

test('imports a saved 64-form queue and falls back safely on an unknown set', () => {
  const old = {
    ...encode({}, 'ซึ่'),
    reviewSet: 'first64',
    review: { ซึ่: { status: 'approved', note: 'ok' } },
  }
  const state = decode(old)
  assert.equal(state.reviewSet, 'first64')
  assert.deepEqual(state.entries, old.review)
  for (const reviewSet of ['constructor', null, ['gaps'], 'unknown'])
    assert.equal(decode({ ...old, reviewSet }).reviewSet, 'all')
})
