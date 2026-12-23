import { codes, coverage, inspectText, rows, selectRows } from './gaps.js'

const $ = (id) => document.getElementById(id)
const format = (n) => n.toLocaleString('en-US')
const filters = ['scope', 'base', 'tone', 'sort', 'query']
const bases = new Set(rows.map((row) => row.glyph[0]))
const plans = document.querySelectorAll('#plans button')
let visible = []

$('baseline').textContent = coverage(0).toFixed(2) + '%'

for (const base of bases) {
  const option = document.createElement('option')
  option.value = option.textContent = base
  $('base').append(option)
}
const initial = new URLSearchParams(location.search).get('base')
if (bases.has(initial)) $('base').value = initial

function showPlan() {
  let selected = null
  for (const button of plans) {
    const active = button.dataset.scope === $('scope').value
    button.setAttribute('aria-pressed', String(active))
    if (active) selected = button.dataset.scope
  }
  if (!selected) {
    $('estimate').textContent = 'เลือกจำนวนรูปด้านบนเพื่อดูพื้นที่และความถี่ที่ครอบคลุม'
    return
  }
  const n = selectRows({ scope: selected }).length
  const pct = coverage(n).toFixed(2)
  $('estimate').textContent =
    'ทั้งชุด ' + n + ' รูป · ' + n * 2 + ' ไทล์ · ' + format(n * 32) + ' ไบต์ · ครอบคลุม ' + pct + '%'
}

function rowLabel(row) {
  return row.draftOrder ?? (row.inFont ? 'ชุดเดิม' : '–')
}

function makeRow(row) {
  const tr = document.createElement('tr')
  const source = row.orst ? 'ราชบัณฑิตฯ' : row.libthai ? 'LibThai' : 'ไม่พบในชุดคำ'
  const values = [
    rowLabel(row),
    row.glyph,
    row.examples.join(' · ') || '–',
    source,
    format(row.tnc),
    codes(row.glyph),
  ]
  for (const value of values) {
    const td = document.createElement('td')
    td.textContent = value
    tr.append(td)
  }
  const cell = tr.children[1]
  cell.className = row.inFont ? 'present' : row.rank ? '' : 'unseen'
  if (row.draftOrder) {
    const link = document.createElement('a')
    link.href = './?review=gaps&glyph=' + encodeURIComponent(row.glyph)
    link.textContent = row.glyph
    link.title = 'รีวิว ' + row.glyph + ' ใน Studio'
    cell.replaceChildren(link)
  }
  tr.children[4].className = 'number'
  tr.children[5].className = 'mono'
  return tr
}

function refresh() {
  const values = Object.fromEntries(filters.map((id) => [id, $(id).value]))
  visible = selectRows(values)
  $('count').textContent = 'ผลการตรวจ · ' + format(visible.length) + ' รูป'
  $('rows').replaceChildren(...visible.map(makeRow))
  $('none').hidden = visible.length > 0
  $('rows').closest('.scroll').scrollTop = 0
  for (const id of ['copy', 'txt', 'json']) $(id).disabled = !visible.length
  $('copy').textContent = 'คัดลอกรูป'
  $('manual').hidden = true
  showPlan()
}

function choose(scope) {
  $('filter').reset()
  $('scope').value = scope
  refresh()
}
for (const button of plans) button.onclick = () => choose(button.dataset.scope)
$('reset-filters').onclick = () => choose('gaps')
$('filter').onsubmit = (event) => event.preventDefault()
for (const id of filters) $(id).oninput = refresh

const textLabels = {
  missing: 'ขาดในชุดที่ต้องวาด',
  unseen: 'ขาดและไม่พบในสองชุดคำ',
  outside: 'ขาดนอกตาราง 1,408 รูป',
}
function checkText() {
  const text = $('sample').value
  const lines = Object.entries(inspectText(text))
    .filter(([, keys]) => keys.length)
    .map(([group, keys]) => textLabels[group] + ' (' + keys.length + ')  ' + keys.join(' '))
  $('result').textContent = text.trim() ? lines.join('\n') || 'ฟอนต์มีครบทุกช่องในข้อความนี้' : ''
}
$('sample').oninput = checkText
$('clear-text').onclick = () => {
  $('sample').value = ''
  checkText()
  $('sample').focus()
}

$('copy').onclick = async () => {
  const text = visible.map((row) => row.glyph).join(' ')
  try {
    await navigator.clipboard.writeText(text)
    $('copy').textContent = 'คัดลอกแล้ว'
  } catch {
    $('manual').hidden = false
    $('manual').value = text
    $('manual').select()
  }
}

function save(extension, type, content) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type }))
  a.download = 'Thai-Tile-Gaps-' + visible.length + '.' + extension
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

$('txt').onclick = () => {
  const lines = ['Thai Pixel Retro · 8×16 · ' + visible.length + ' รูป', '']
  for (let i = 0; i < visible.length; i += 16) {
    lines.push(visible.slice(i, i + 16).map((row) => row.glyph).join(' '))
  }
  lines.push('', 'ลำดับรีวิว\tรูป\tตัวอย่างคำ\tUnicode')
  for (const row of visible) {
    lines.push([rowLabel(row), row.glyph, row.examples.join(' · '), codes(row.glyph)].join('\t'))
  }
  save('txt', 'text/plain;charset=utf-8', lines.join('\n') + '\n')
}

$('json').onclick = () => {
  const items = visible.map((row) => ({
    glyph: row.glyph,
    codepoints: codes(row.glyph),
    in_font: row.inFont,
    priority: row.rank,
    review_order: row.draftOrder,
    first64_order: row.draftOrder <= 64 ? row.draftOrder : null,
    orst: row.orst > 0,
    libthai: row.libthai > 0,
    examples: row.examples,
    tnc_count: row.tnc,
    ttc_count: row.ttc,
  }))
  const data = { font: 'Thai Pixel Retro', version: '0b10c95+gaps355', count: items.length, items }
  save('json', 'application/json', JSON.stringify(data, null, 2))
}

refresh()
checkText()
