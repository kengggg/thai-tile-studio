import assert from 'node:assert/strict'
import { test } from 'node:test'
import { draftKeys } from '../public/drafts.js'
import { gapData } from '../public/gap-data.js'
import { font } from '../public/font.js'
import { coverage, inspectText, rows, selectRows } from '../public/gaps.js'
import { split } from '../public/model.js'
import { suites } from '../public/stress.js'

const glyphs = (list) => list.map((r) => r.glyph)

test('the report covers the actual sweep and keeps dictionary evidence separate from frequency', () => {
  const sweep = suites.sweep.flatMap((p) => p.lines.flatMap((line) => line.split(' ')))
  assert.deepEqual(glyphs(rows), sweep)
  assert.equal(rows.filter((r) => r.inFont).length, 186)
  for (const r of rows) {
    const attested = Boolean(r.orst || r.libthai)
    assert.equal(r.inFont, Object.hasOwn(font, r.glyph))
    assert.equal(r.examples.length > 0, attested, r.glyph)
    assert.equal(r.rank !== null, attested && !r.inFont, r.glyph)
    for (const word of r.examples) assert.ok(split(word).includes(r.glyph), word)
  }
  assert.deepEqual(glyphs(selectRows({ scope: 'unseen' }).filter((r) => r.inFont)), ['ฮึ้'])
})

test('the installed batch is the original top 64, distinct from the next 64', () => {
  const pool = rows.filter((r) => {
    const [orst, lib] = gapData[r.glyph] ?? []
    return (orst || lib) && (!r.inFont || draftKeys.includes(r.glyph))
  })
  pool.sort((a, b) => gapData[b.glyph][2] - gapData[a.glyph][2] || gapData[b.glyph][3] - gapData[a.glyph][3])
  assert.equal(pool.length, 355)
  assert.deepEqual(glyphs(pool.slice(0, 64)), draftKeys)
  const batch = selectRows({ scope: 'first64drafts' })
  assert.deepEqual(glyphs(batch), draftKeys)
  assert.ok(batch.every((r, i) => r.draftOrder === i + 1 && r.rank === null && r.inFont))
  assert.deepEqual(selectRows({ scope: 'first64' }), pool.slice(64, 128))
  assert.deepEqual(inspectText(draftKeys.join(' ')), { missing: [], unseen: [], outside: [] })
})

test('the missing queue has disjoint sources, consecutive ranks and weighted coverage', () => {
  const queue = selectRows()
  const standard = selectRows({ scope: 'orst' })
  const extra = selectRows({ scope: 'supp' })
  assert.deepEqual([queue.length, standard.length, extra.length], [291, 276, 15])
  assert.deepEqual(new Set([...glyphs(standard), ...glyphs(extra)]), new Set(glyphs(queue)))
  assert.equal(selectRows({ scope: 'have' }).length, 185)
  assert.equal(selectRows({ scope: 'unseen' }).length, 932)
  assert.deepEqual(glyphs(queue.slice(0, 4)), ['ตี้', 'อ๋', 'รื้', 'ลื้'])
  queue.forEach((r, i) => {
    assert.equal(r.rank, i + 1)
    if (i) assert.ok(queue[i - 1].tnc >= r.tnc)
  })
  for (const n of [32, 64, 128])
    assert.deepEqual(selectRows({ scope: 'first' + n }), queue.slice(0, n))
  const values = [0, 32, 64, 128, 291].map((n) => coverage(n).toFixed(2))
  assert.deepEqual(values, ['98.55', '99.11', '99.45', '99.81', '100.00'])
})

test('filters combine base, tone and full-word examples, including initial clusters', () => {
  assert.deepEqual(glyphs(selectRows({ scope: 'first64drafts', base: 'ญ', tone: '่' })), ['ญ่', 'ญี่'])
  assert.deepEqual(glyphs(selectRows({ scope: 'have', base: 'ญ', query: 'ญี่ปุ่น' })), ['ญี่'])
  assert.deepEqual(glyphs(selectRows({ tone: '๊', query: 'ปลั๊ก' })), ['ลั๊'])
  assert.deepEqual(glyphs(selectRows({ query: 'กว๊าน' })), ['ว๊'])
  assert.deepEqual(glyphs(selectRows({ scope: 'have', query: 'กรี๊ด' })), ['รี๊'])
  assert.deepEqual([...'่้๊๋'].map((tone) => selectRows({ tone }).length), [109, 102, 40, 40])
})

test('the text check separates unique missing cells and follows Studio sara am rules', () => {
  assert.deepEqual(inspectText('น้ำ นํ้า คำ กรี๊ด ฮึ้ย'), { missing: [], unseen: [], outside: [] })
  assert.deepEqual(inspectText('ปลั๊ก ใหญ่ ปลั๊ก\nเงิน\tฏ่า ถ้ำ ถํ้า ฏ่า'), {
    missing: ['ลั๊'],
    unseen: ['ฏ่'],
    outside: ['งิ', 'ถํ้'],
  })
})
