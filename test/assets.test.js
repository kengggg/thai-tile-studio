import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { describe, test } from 'node:test'

const publicDir = new URL('../public/', import.meta.url)
const read = (name) => readFileSync(new URL(name, publicDir), 'utf8')

describe('static assets', () => {
  test('index.html uses relative ./ asset paths', () => {
    const html = read('index.html')
    const refs = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map((m) => m[1])
    assert.ok(refs.length >= 4)
    for (const href of refs) {
      if (href.startsWith('#') || href.startsWith('http')) continue
      assert.ok(
        href.startsWith('./'),
        `expected relative ./ path, got ${href}`,
      )
      assert.doesNotMatch(href, /^https?:/)
      assert.doesNotMatch(href, /^\//)
    }
    assert.match(html, /src="\.\/app\.js(?:\?v=\d+)?"/)
    assert.match(html, /href="\.\/style\.css(?:\?v=\d+)?"/)
    assert.match(html, /href="\.\/icon\.svg"/)
    assert.match(html, /href="\.\/OFL\.txt"/)
  })

  test('the report is linked from Studio and loads its assets under either Pages prefix', () => {
    assert.match(read('index.html'), /href="\.\/gaps\.html"/)
    const report = read('gaps.html')
    assert.match(report, /href="\.\/"/)
    for (const name of ['first64', 'gaps', 'remaining']) {
      assert.ok(report.includes('href="./?review=' + name + '"'))
      assert.ok(read('index.html').includes('data-set="' + name + '"'))
    }
    for (const page of ['index.html', 'gaps.html']) {
      const imports = JSON.parse(read(page).match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports
      for (const file of ['font', 'model', 'drafts', 'draft-samples']) {
        const path = './' + file + '.js'
        assert.equal(imports[path], path + '?v=740')
      }
    }
    assert.match(report, /src="\.\/gaps-view\.js(?:\?v=\d+)?"/)
    for (const [, ref] of report.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
      if (ref === './' || /^\.\/\?review=(first64|gaps|remaining)$/.test(ref) || ref.startsWith('https://')) continue
      assert.ok(ref.startsWith('./') && read(ref.split('?')[0]).length > 0, ref)
    }
    for (const file of ['gaps.js', 'gaps-view.js', 'gap-data.js']) {
      for (const [, spec] of read(file).matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
        assert.ok(spec.startsWith('./') && read(spec).length > 0, spec)
      }
    }
  })

  test('HTML/JS do not hard-code 361 forms or a root-absolute lab path', () => {
    const html = read('index.html')
    assert.match(html, /740/)
    assert.doesNotMatch(html, /\b361\b/)
    assert.match(html, /Thai Pixel Retro/)
    const jsFiles = ['app.js', 'model.js', 'samples.js', 'font.js', 'checks.js', 'stress.js', 'stress-view.js']
    for (const name of jsFiles) {
      const src = read(name)
      assert.doesNotMatch(src, /['"]\/thai-tile-studio\//)
      assert.doesNotMatch(src, /\b361\b/)
    }
  })

  test('public JS modules import each other with ./ relative specifiers', () => {
    for (const name of ['app.js', 'model.js', 'samples.js', 'font.js', 'checks.js', 'stress.js', 'stress-view.js']) {
      const src = read(name)
      for (const spec of src.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
        assert.ok(spec[1].startsWith('./'), `${name} import ${spec[1]}`)
      }
    }
  })

  test('OFL notice names Thai Pixel Retro and respects PS LCD 3310', () => {
    const ofl = read('OFL.txt')
    assert.match(ofl, /Thai Pixel Retro/)
    assert.match(ofl, /Pongsathorn Sraouthai/)
    assert.match(ofl, /SIL Open Font License/)
    assert.match(ofl, /Reserved Font Name/)
  })

  test('required public files are present', () => {
    const names = new Set(readdirSync(publicDir))
    for (const file of [
      'index.html',
      'app.js',
      'checks.js',
      'stress.js',
      'stress-view.js',
      'model.js',
      'font.js',
      'base-font.js',
      'drafts.js',
      'draft-samples.js',
      'samples.js',
      'style.css',
      'icon.svg',
      'cover.svg',
      'OFL.txt',
    ]) {
      assert.ok(names.has(file), `missing public/${file}`)
    }
  })
})
