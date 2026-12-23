import { suites, stressState, layout, screenBytes } from './stress.js'

const $ = (id) => document.getElementById('lab-' + id)
const missing = [0, 0, 0, 0, 126, 66, 66, 66, 66, 66, 66, 66, 126, 0, 0, 0]

function draw(canvas, lines, scale, simulate, grid) {
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#0c1119'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  lines.forEach((line, y) =>
    line.forEach(({ actual, rows, overlap }, x) => {
      const pixels = actual || simulate ? rows : missing
      pixels.forEach((bits, row) => {
        for (let col = 0; col < 8; col++) {
          const bit = 128 >> col
          if (!(bits & bit)) continue
          ctx.fillStyle = actual
            ? '#eff6ff'
            : simulate && overlap[row] & bit
              ? '#ff596f'
              : '#f8c370'
          ctx.fillRect((x * 8 + col) * scale, (y * 16 + row) * scale, scale, scale)
        }
      })
    }),
  )
  if (!grid) return
  ctx.fillStyle = '#85a1c04d'
  for (let x = 8 * scale; x < canvas.width; x += 8 * scale) ctx.fillRect(x - 1, 0, 1, canvas.height)
  for (let y = 8 * scale; y < canvas.height; y += 8 * scale) {
    ctx.fillStyle = y % (16 * scale) ? '#f8c37060' : '#85a1c099'
    ctx.fillRect(0, y - 1, canvas.width, 1)
  }
}

export function initStress({ jump, persist, download, getEntries }) {
  const toggle = document.getElementById('stress')
  const panel = document.getElementById('lab')
  let state = stressState()
  let lines = []
  const pages = () => suites[state.group]
  const key = (index = state.index) => state.group + '-' + index
  const decision = (i) => state.results[key(i)]

  function render() {
    if (panel.hidden) return
    lines = layout(pages()[state.index], getEntries())
    const simulate = $('sim').checked
    draw($('zoom'), lines, 4, simulate, $('grid').checked)
    draw($('real'), lines, 1, simulate, false)
    const cells = lines.flat().filter((c) => c.key !== ' ')
    const gaps = cells.filter((c) => !c.actual)
    const collisions = gaps.filter((c) => c.overlap.some(Boolean))
    $('width').textContent = lines.map((line) => line.length).join(' · ') + ' / 18 cells'
    $('coverage').textContent = [
      cells.length - gaps.length + ' in font',
      gaps.length + (simulate ? ' simulated' : ' missing'),
      ...(simulate && gaps.length ? [collisions.length + ' overlaps'] : []),
    ].join(' · ')
    $('bin').disabled = gaps.length > 0
    $('bin').title = gaps.length ? 'Only available for pages with no missing forms' : '18 × 8 tiles'
  }

  function refresh() {
    const list = pages()
    const page = list[state.index]
    $('suite').value = state.group
    $('count').textContent = 'Page ' + (state.index + 1) + ' / ' + list.length
    $('page').replaceChildren(
      ...list.map((p, i) => {
        const flag = decision(i) === 'pass' ? '✓ ' : decision(i) === 'check' ? '! ' : ''
        const option = document.createElement('option')
        option.value = String(i)
        option.textContent = flag + String(i + 1).padStart(2, '0') + ' · ' + p.title
        return option
      }),
    )
    $('page').value = String(state.index)
    $('prev').disabled = state.index === 0
    $('next').disabled = state.index === list.length - 1
    $('hint').textContent = page.hint
    $('gaps').hidden = state.group !== 'sweep'
    if (state.group === 'sweep') {
      const base = page.lines[0][0]
      $('gaps').href = './gaps.html?base=' + encodeURIComponent(base)
      $('gaps').textContent = 'Font gaps · ' + base + ' →'
    }
    $('text').textContent = page.lines.join('\n')
    const count = (s) => list.filter((_, i) => decision(i) === s).length
    $('review').textContent = count('pass') + ' passed · ' + count('check') + ' to recheck'
    $('find').disabled = !count('check')
    for (const id of ['pass', 'check'])
      $(id).setAttribute('aria-pressed', String(decision() === id))
    $('info').textContent = 'White: edit form · Amber: absent from font · Red: simulated overlap'
    render()
  }

  function select(index) {
    state.index = index
    refresh()
    persist()
  }
  toggle.onclick = () => {
    panel.hidden = !panel.hidden
    toggle.setAttribute('aria-expanded', String(!panel.hidden))
    if (!panel.hidden) refresh()
  }
  $('suite').onchange = () => {
    state.group = $('suite').value
    select(0)
  }
  $('page').onchange = () => select(Number($('page').value))
  $('prev').onclick = () => select(state.index - 1)
  $('next').onclick = () => select(state.index + 1)
  $('sim').onchange = $('grid').onchange = render
  for (const status of ['pass', 'check']) {
    $(status).onclick = () => {
      if (decision() === status) delete state.results[key()]
      else state.results[key()] = status
      select(state.index)
    }
  }
  $('find').onclick = () => {
    for (let n = 1; n <= pages().length; n++) {
      const i = (state.index + n) % pages().length
      if (decision(i) === 'check') return select(i)
    }
  }
  for (const canvas of [$('zoom'), $('real')]) {
    canvas.onclick = (e) => {
      const box = canvas.getBoundingClientRect()
      const x = Math.floor(((e.clientX - box.left) * 18) / box.width)
      const y = Math.floor(((e.clientY - box.top) * 4) / box.height)
      const cell = lines[y]?.[x]
      if (!cell) return
      const label = cell.key === ' ' ? 'Space' : cell.key
      const codes = [...cell.key].map(
        (c) => 'U+' + c.codePointAt(0).toString(16).padStart(4, '0').toUpperCase(),
      )
      $('info').textContent =
        label +
        ' · ' +
        codes.join(' ') +
        (cell.actual ? ' · Selected in editor' : ' · Missing form, preview only')
      if (cell.actual) jump(cell.key)
    }
  }
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('text').textContent)
      $('info').textContent = 'Copied four lines'
    } catch {
      const selection = window.getSelection()
      selection.selectAllChildren($('text'))
      $('info').textContent = 'Text selected. Use Copy on your device.'
    }
  }
  $('bin').onclick = () =>
    download('stress-' + key() + '.2bpp', screenBytes(lines), 'application/octet-stream')
  return {
    render,
    state: () => state,
    restore(value) {
      state = stressState(value)
      if (!panel.hidden) refresh()
    },
  }
}
