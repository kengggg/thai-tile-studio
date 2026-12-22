import { font } from './font.js'
import { split, bitmap } from './model.js'
import { checks } from './checks.js'

const consonants = 'กขฃคฅฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรลวศษสหฬอฮ'
const sweep = [...consonants].map((base) => ({
  title: base + ' · U+' + base.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'),
  hint: 'ไล่ไม้เอกถึงจัตวาทีละแถว เริ่มจากวรรณยุกต์เดี่ยว ตามด้วยสระบน 5 รูปและสระล่าง 2 รูป',
  lines: [...'่้๊๋'].map((tone) =>
    ['', ...'ัิีึืุู'].map((vowel) => base + vowel + tone).join(' '),
  ),
}))

const retro = [
  {
    title: 'Tall stems',
    hint: 'เทียบ บ ป · ผ ฝ · พ ฟ แล้วดูว่าสระกับวรรณยุกต์ยังอ่านแยกจากหางพยัญชนะได้หรือไม่',
    lines: [
      'บ ป บิ ปิ บี ปี บั๊ ปั๊',
      'ผ ฝ ผี ฝี ผ่ ฝ่ ฝั่ ฝึ',
      'พ ฟ พิ ฟิ พี ฟี ฟู ฟ้',
      'ปั่นไฟ ฝั่งน้ำ ท้องฟ้า',
    ],
  },
  {
    title: 'Row boundaries',
    hint: 'ดูรอยต่อระหว่างบรรทัดและขอบขวาสุด ทั้งสี่แถวควรใช้พื้นที่เต็ม 18 ช่องพอดี',
    lines: ['ปุ่ผู้ฟูคู่มู่รู้', 'ปั๊ฝั่ฟัซึ้ตึ๊ตื๋', 'กุจูทุอุ๊ยู่สู้', 'กี่นี้รี๊ดี๋ปั่ฝั่'].map(
      (s) => s.repeat(3),
    ),
  },
  {
    title: 'Sara am and tails',
    hint: 'สองแถวแรกเข้ารหัสต่างกันแต่ควรเห็นภาพเหมือนกัน ตรวจเชิงและหางของตัวฐานในแถวล่างสุด',
    lines: [
      'น้ำ คำ ขำ ทำ จำ',
      'นํ้า คํา ขํา ทํา จํา',
      'ปั๊มน้ำ ฝั่งน้ำ น้ำใจ',
      'กฎ ปรากฏ หญิง ฐาน',
    ],
  },
]

const pangrams = [
  {
    title: 'Thai pangram',
    hint: 'พยัญชนะ 44 ตัว ตัวละครั้ง พร้อมสระและวรรณยุกต์ทั้งสี่รูป ลองอ่านที่ขนาดจริง',
    lines: [
      'ฮึ ฤ ฅนฦๅแป๊ะพุฒขู่มณฑล',
      'ตี๋ใหญ่สืบภัยผีถ้ำชฎา',
      'เฌอฉะทิฏฐิโฆษกจุฬา',
      'ศรไฟคาฝาฃวด ธ เซ็ง',
    ],
  },
  {
    title: '67 distinct characters',
    hint: 'ตรวจรูปอักษรและเครื่องหมาย 67 ตัวใน 55 ช่อง แต่ละตัวปรากฏครั้งเดียว',
    lines: ['ก็ขฃคฅฆงจิ๊ฉชซเฌญู', 'ฎฏฐุฑฒณดั๋ตถทึธนบปี่', 'ผฝื้พไฟภมยรฤลฦๅ', 'วะศาโษแสใหฬอำฮ'],
  },
]

export const suites = { retro, checks, sweep, pangrams }

// Diagnostic masks sampled from Thai Pixel Retro. Never install these in the font.
// The shipped forms are flattened bitmaps, so their original layers are unknown.
const above = {
  'ั': [68, 168, 112],
  'ิ': [56, 124],
  'ี': [4, 116, 252],
  'ึ': [4, 58, 124],
  'ื': [10, 58, 126],
  '็': [4, 56, 84, 108],
  'ํ': [2, 5, 2],
}
const tone = {
  '่': [2, 2, 2],
  '้': [50, 20, 56],
  '๊': [42, 86, 84],
  '๋': [4, 14, 4],
  '์': [2, 28, 16],
}
const below = { 'ุ': [12, 4], 'ู': [26, 14], 'ฺ': [12, 12] }
const symbols = {
  ๅ: [120, 132, 4, 4, 4, 4, 4, 4],
  '/': [4, 8, 16, 32, 64, 128],
  x: [68, 40, 16, 40, 68],
}

function simulate(key, entries) {
  const [base, ...marks] = key
  const rows = bitmap(entries, base)?.slice() || Array(16).fill(0)
  const overlap = Array(16).fill(0)
  function add(mask, top, shift = 0) {
    mask.forEach((v, i) => {
      const bits = (v << shift) & 255
      overlap[top + i] |= rows[top + i] & bits
      rows[top + i] |= bits
    })
  }
  if (symbols[base]) add(symbols[base], 7)
  const tall = 'ชซปฝฟฬ'.includes(base)
  const stacked = marks.some((m) => above[m])
  for (const m of marks) {
    if (below[m]) {
      if ('ญฐ'.includes(base)) rows.fill(0, 13)
      const fixed = 'ฎฏ'.includes(base)
      add(fixed && m === 'ู' ? [160, 224] : below[m], 14, fixed && m !== 'ู' ? 4 : 0)
    } else if (above[m]) {
      add(
        above[m],
        (tall && !marks.some((v) => tone[v]) ? 5 : 6) - above[m].length,
        tall && m === 'ํ' ? 2 : 0,
      )
    } else if (tone[m]) {
      add(tone[m], stacked ? 0 : tall ? 2 : 3, stacked ? 0 : tall ? 1 : 0)
    }
  }
  return { rows, overlap }
}

export function layout(page, entries = {}) {
  return page.lines.map((line) =>
    split(line).map((key) => {
      if (Object.hasOwn(font, key)) return { key, rows: bitmap(entries, key), actual: true }
      return { key, ...simulate(key, entries), actual: false }
    }),
  )
}

// SNES screen order: 18 tiles across, top halves before bottom halves in each line.
export function screenBytes(lines) {
  if (lines.length !== 4 || lines.some((line) => line.length > 18 || line.some((c) => !c.actual)))
    throw Error('Expected a 144 × 64 screen of available forms')
  const bytes = new Uint8Array(2304)
  lines.forEach((line, y) =>
    line.forEach(({ rows }, x) => {
      rows.forEach((bits, r) => {
        const offset = ((2 * y + (r >> 3)) * 18 + x) * 16 + 2 * (r % 8)
        bytes[offset] = bytes[offset + 1] = bits
      })
    }),
  )
  return bytes
}

export function stressState(value) {
  const group =
    typeof value?.group === 'string' && Object.hasOwn(suites, value.group) ? value.group : 'retro'
  const index = Number.isInteger(value?.index) && suites[group][value.index] ? value.index : 0
  const results = {}
  for (const [name, pages] of Object.entries(suites)) {
    pages.forEach((_, i) => {
      const key = name + '-' + i
      const status = value?.results?.[key]
      if (status === 'pass' || status === 'check') results[key] = status
    })
  }
  return { group, index, results }
}
