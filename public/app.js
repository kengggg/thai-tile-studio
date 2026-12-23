import { initStress } from './stress-view.js'
import { font } from './font.js'
import {
  keys,
  isThai,
  split,
  examples,
  labels,
  storageKey,
  encode,
  decode,
  bitmap,
  tileBytes,
} from './model.js'

const $ = (id) => document.getElementById(id)
const visibleName = (k) => (k === ' ' ? 'Space' : k)
let current = '',
  entries = {},
  queue = [],
  contextIndex = 0,
  clip = null,
  stroke = null
let contextCells = [],
  examplesFor = [],
  undoStack = []
const pad = $('pad'),
  buttons = new Map()
const entry = (k) => entries[k] || {}
const pixels = (k) => bitmap(entries, k)
const status = (k) => entry(k).status || 'open'
function warn(msg) {
  $('notice').textContent = msg
  $('notice').hidden = !msg
}
const lab = initStress({ jump, persist, download, getEntries: () => entries })
const snapshot = () => ({ ...encode(entries, current), stress: lab.state() })
let canWrite = true
function persist() {
  try {
    if (!canWrite) throw Error()
    localStorage.setItem(storageKey, JSON.stringify(snapshot()))
    $('saved').textContent = 'Saved locally'
    $('saved').className = ''
  } catch {
    $('saved').textContent = 'Save JSON before leaving'
    $('saved').className = 'error'
  }
}
function restore(data) {
  entries = data.entries
  lab.restore(data.stress)
  current = data.current
  undoStack = []
  clip = null
  stroke = null
  contextIndex = 0
}
try {
  const saved = localStorage.getItem(storageKey)
  if (saved) restore(decode(JSON.parse(saved)))
} catch {
  canWrite = false
  warn('Could not restore this browser’s copy. Open a backup or save JSON before leaving.')
}
function download(name, bytes, type) {
  const url = URL.createObjectURL(new Blob([bytes], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
$('help').onclick = () => $('guide').showModal()
$('open').onclick = () => $('file').click()
$('save').onclick = () =>
  download('thai-tile-review.json', JSON.stringify(snapshot(), null, 2), 'application/json')
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (file.size > 8 * 1024 * 1024) throw Error()
    const next = decode(JSON.parse(await file.text()))
    if (
      (!canWrite || Object.keys(entries).length) &&
      !confirm('Replace this browser’s review? Save JSON first if you want a backup.')
    )
      return
    canWrite = true
    restore(next)
    clearFilters('open')
    warn('')
  } catch {
    warn('Cannot open that file. Choose a Thai Tile Studio review JSON. Your work is unchanged.')
  }
}
$('bin').onclick = () =>
  download(
    'glyph-' + [...current].map((k) => k.codePointAt(0).toString(16)).join('-') + '.2bpp',
    tileBytes(pixels(current)),
    'application/octet-stream',
  )
function glyph(ctx, k, x = 0, y = 0, size = 1, color = '#eff6ff') {
  ctx.fillStyle = color
  pixels(k).forEach((row, j) => {
    for (let i = 0; i < 8; i++)
      if (row & (128 >> i)) ctx.fillRect(x + i * size, y + j * size, size, size)
  })
}
function drawPad() {
  const c = pad.getContext('2d')
  c.fillStyle = '#0d131c'
  c.fillRect(0, 0, 256, 512)
  glyph(c, current, 0, 0, 32, '#e1f5f1')
  c.fillStyle = '#344355'
  for (let i = 1; i < 16; i++) {
    if (i < 8) c.fillRect(32 * i - 1, 0, 2, 512)
    c.fillRect(0, 32 * i - 1, 256, 2)
  }
  c.fillStyle = '#ffb65a'
  c.fillRect(0, 254, 256, 4)
}
function updateTile(k) {
  const button = buttons.get(k)
  if (!button) return
  button.className = 'tile' + (current === k ? ' chosen' : '')
  button.setAttribute('aria-pressed', String(current === k))
  const ctx = button.querySelector('canvas').getContext('2d')
  ctx.clearRect(0, 0, 8, 16)
  glyph(ctx, k)
  const badge = button.querySelector('b'),
    s = status(k)
  badge.className = s
  badge.textContent = s === 'approved' ? '✓' : s === 'revise' ? '!' : ''
  button.querySelector('i').textContent = entry(k).rows ? '•' : ''
  button.title = visibleName(k) + ' · ' + labels[s]
}
function makeTile(k) {
  const btn = document.createElement('button'),
    c = document.createElement('canvas')
  c.width = 8
  c.height = 16
  const label = document.createElement('span')
  label.textContent = k === ' ' ? '␣' : k
  const dot = document.createElement('i')
  dot.className = 'dot'
  btn.append(c, label, document.createElement('b'), dot)
  btn.onclick = () => choose(k)
  btn.setAttribute('aria-label', visibleName(k))
  buttons.set(k, btn)
  updateTile(k)
  return btn
}
function examplesView() {
  const ex = examplesFor[contextIndex]
  const size = 18
  const first = ex.cells.indexOf(current)
  const start = 0
  contextCells = ex.cells.slice(start, start + size)
  $('focusLine').style.marginLeft = ((first - start) * 100) / size + '%'
  $('exIndex').textContent = contextIndex + 1 + ' / ' + examplesFor.length
  $('backEx').disabled = $('nextEx').disabled = examplesFor.length < 2
  const sentence = $('sentence')
  sentence.replaceChildren()
  for (const cell of contextCells) {
    const span = document.createElement(cell === current ? 'mark' : 'span')
    span.onclick = () => jump(cell)
    span.textContent = cell
    sentence.append(span)
  }
  for (const id of ['zoom', 'real']) {
    const canvas = $(id),
      c = canvas.getContext('2d')
    c.clearRect(0, 0, 144, 16)
    contextCells.forEach((k, i) => glyph(c, k, 8 * i, 0, 1, '#ffffff'))
    canvas.onclick = (e) => {
      const box = canvas.getBoundingClientRect(),
        k = contextCells[Math.floor(((e.clientX - box.left) * size) / box.width)]
      if (k && k !== current && examples.has(k)) jump(k)
    }
  }
}
function paintView() {
  drawPad()
  updateTile(current)
  examplesView()
  lab.render()
  const s = status(current)
  $('state').textContent = labels[s]
  $('state').className = s
  $('reset').disabled = !entry(current).rows
  $('undo').disabled = !undoStack.length
  $('pasteTop').disabled = $('pasteBottom').disabled = !clip
  $('unmark').disabled = s === 'open'
  $('share').textContent = clip ? 'Half copied · choose where to paste' : ''
}
function detail() {
  $('editor').hidden = $('context').hidden = !queue.length
  if (!queue.length) return lab.render()
  const i = queue.indexOf(current)
  $('index').textContent = i + 1 + ' / ' + queue.length
  $('prev').disabled = i === 0
  $('next').disabled = i === queue.length - 1
  $('formName').textContent = visibleName(current)
  $('formName').style.fontSize = current === ' ' ? '18px' : ''
  $('code').textContent = [...current]
    .map((c) => c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'))
    .join(' ')
  $('note').value = entry(current).note || ''
  examplesFor = examples.get(current)
  if (contextIndex >= examplesFor.length) contextIndex = 0
  const related = keys.filter((k) => k[0] === current[0])
  $('related').textContent = related.length + ' forms'
  $('variants').replaceChildren(
    ...related.map((k) => {
      const b = document.createElement('button')
      b.textContent = visibleName(k)
      b.className = k === current ? 'chosen' : ''
      b.onclick = () => jump(k)
      return b
    }),
  )
  const active = $('variants').querySelector('.chosen')
  $('variants').scrollLeft = active.offsetLeft - $('variants').offsetLeft - 50
  paintView()
}
function progress() {
  const done = keys.filter((k) => status(k) === 'approved').length,
    flags = keys.filter((k) => status(k) === 'revise').length
  const left = keys.length - done - flags,
    total = keys.length
  $('progress').textContent = done + flags + ' / ' + total + ' reviewed'
  $('counts').textContent = done + ' approved · ' + flags + ' need work · ' + left + ' left'
  $('done').style.width = (done * 100) / total + '%'
  $('flags').style.width = (flags * 100) / total + '%'
  $('emptyText').textContent =
    left || $('status').value !== 'open'
      ? 'No matching forms.'
      : flags
        ? 'All reviewed. Filter by Needs work to revisit flagged forms.'
        : 'All forms approved. Save JSON to keep a copy.'
}
function align() {
  const el = buttons.get(current),
    list = $('list')
  if (!el) return
  const a = el.getBoundingClientRect(),
    b = list.getBoundingClientRect()
  if (a.left < b.left) list.scrollLeft += a.left - b.left - 3
  else if (a.right > b.right) list.scrollLeft += a.right - b.right + 3
  if (a.top < b.top) list.scrollTop += a.top - b.top - 3
  else if (a.bottom > b.bottom) list.scrollTop += a.bottom - b.bottom + 3
}
function choose(k) {
  if (stroke || !k || !buttons.has(k)) return
  const old = current
  current = k
  contextIndex = 0
  if (old !== k) undoStack = []
  updateTile(old)
  detail()
  align()
  persist()
}
function jump(k) {
  if (!examples.has(k)) return
  if (buttons.has(k)) choose(k)
  else {
    current = k
    undoStack = []
    clearFilters()
  }
}
function matches(k) {
  const search = $('search').value,
    filter = $('status').value,
    kind = $('kind').value
  if (filter !== 'all' && !(filter === 'edited' ? entry(k).rows : status(k) === filter))
    return false
  if ((kind === 'other' && isThai(k)) || (kind !== 'all' && kind !== 'other' && !isThai(k)))
    return false
  if ((kind === 'base' && k.length > 1) || (kind === 'marks' && k.length === 1)) return false
  return (
    !search || k.includes(search) || visibleName(k).includes(search) || split(search).includes(k)
  )
}
function refresh(prefer = current) {
  const old = current,
    scroll = $('list').scrollTop,
    x = $('list').scrollLeft
  queue = keys.filter(matches)
  current = queue.includes(prefer) ? prefer : queue[0] || ''
  if (current !== old) undoStack = []
  contextIndex = 0
  $('count').textContent = queue.length + ' forms'
  buttons.clear()
  $('list').replaceChildren(...queue.map(makeTile))
  $('list').scrollTop = scroll
  $('list').scrollLeft = x
  $('empty').hidden = !!queue.length
  progress()
  detail()
  align()
  persist()
}
function clearFilters(filter = 'all') {
  $('search').value = ''
  $('kind').value = 'all'
  $('status').value = filter
  refresh()
}
$('clear').onclick = () => clearFilters()
for (const id of ['search', 'kind', 'status']) $(id).oninput = () => refresh()
function move(delta) {
  choose(queue[queue.indexOf(current) + delta])
}
$('prev').onclick = () => move(-1)
$('next').onclick = () => move(1)
for (const [id, d] of [
  ['backEx', -1],
  ['nextEx', 1],
])
  $(id).onclick = () => {
    contextIndex = (contextIndex + d + examplesFor.length) % examplesFor.length
    examplesView()
  }
function mark(value) {
  if (stroke || !examples.has(current)) return
  const i = queue.indexOf(current)
  entries[current] = { ...entry(current), status: value }
  const next =
    value === 'open' ? current : queue[i + 1] || queue.find((k) => status(k) === 'open') || current
  refresh(matches(next) ? next : queue.find((k) => matches(k)))
}
$('approve').onclick = () => mark('approved')
$('flag').onclick = () => mark('revise')
$('unmark').onclick = () => mark('open')
$('note').oninput = (e) => {
  entries[current] = { ...entry(current), note: e.target.value }
  persist()
}
function backup() {
  undoStack.push({ rows: entry(current).rows, status: status(current) })
  if (undoStack.length > 60) undoStack.shift()
}
function changed() {
  if (!matches(current))
    refresh(queue[queue.indexOf(current) + 1] || queue[queue.indexOf(current) - 1])
  else {
    paintView()
    progress()
    persist()
  }
}
function edit(rows) {
  const same = rows.every((n, i) => n === font[current][i])
  entries[current] = {
    ...entry(current),
    rows: same ? undefined : rows,
    status: status(current) === 'approved' ? 'open' : status(current),
  }
}
$('undo').onclick = () => {
  if (undoStack.length) {
    entries[current] = { ...entry(current), ...undoStack.pop() }
    changed()
  }
}
$('reset').onclick = () => {
  backup()
  edit(font[current])
  changed()
}
for (const [half, id] of ['top', 'bottom'].entries()) {
  $(id).onclick = () => {
    clip = pixels(current).slice(8 * half, 8 * half + 8)
    paintView()
  }
  $(half ? 'pasteBottom' : 'pasteTop').onclick = () => {
    if (!clip) return
    backup()
    const r = pixels(current).slice()
    r.splice(8 * half, 8, ...clip)
    edit(r)
    changed()
  }
}
function point(e) {
  const b = pad.getBoundingClientRect()
  return [
    Math.floor(((e.clientX - b.left) * 8) / b.width),
    Math.floor(((e.clientY - b.top) * 16) / b.height),
  ]
}
function paint(e) {
  if (!stroke || e.pointerId !== stroke.id) return
  const [x, y] = point(e)
  if (x < 0 || x > 7 || y < 0 || y > 15) return
  const { u, v, ink } = stroke,
    n = Math.max(1, Math.abs(x - u), Math.abs(y - v))
  const r = pixels(current).slice()
  for (let i = 1; i <= n; i++) {
    const j = Math.round(v + ((y - v) * i) / n),
      m = 128 >> Math.round(u + ((x - u) * i) / n)
    r[j] = ink ? r[j] | m : r[j] & ~m
  }
  stroke.u = x
  stroke.v = y
  edit(r)
  paintView()
}
pad.onpointerdown = (e) => {
  if (stroke || !e.isPrimary || e.button !== 0 || !current) return
  const [u, v] = point(e)
  if (u < 0 || u >= 8 || v < 0 || v >= 16) return
  pad.setPointerCapture(e.pointerId)
  backup()
  stroke = { id: e.pointerId, u, v, ink: !(pixels(current)[v] & (128 >> u)) }
  paint(e)
}
pad.onpointermove = paint
pad.onlostpointercapture =
  pad.onpointerup =
  pad.onpointercancel =
    (e) => {
      if (stroke && e.pointerId === stroke.id) {
        stroke = null
        changed()
      }
    }
document.addEventListener('keydown', (e) => {
  if (
    $('guide').open ||
    e.target.closest('#lab') ||
    !current ||
    stroke ||
    e.repeat ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    e.target.matches('input,textarea,select,a')
  )
    return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    move(e.key === 'ArrowLeft' ? -1 : 1)
  }
  if (
    e.key === 'Enter' &&
    (!e.target.matches('button') || e.target.matches('.tile,#variants button,#prev,#next'))
  ) {
    e.preventDefault()
    mark('approved')
  }
  if (e.key.toLowerCase() === 'f') {
    e.preventDefault()
    mark('revise')
  }
})
clearFilters('open')
