import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const source = name => readFileSync(new URL(`../.preview-v2/${name}.js`, import.meta.url), 'utf8')
const row = (text, slug) => ({ text, link: `/cases/${slug}/README` })
const star = row('01 · StarArena:演唱会抢票系统', 'stararena-ticketing')
const patch = row('02 · PatchDesk:轻量工单 SaaS', 'patchdesk-saas')
const doc = row('03 · DocuMind:企业 RAG 知识库', 'documind-rag')
const sync = row('04 · SyncRoom:实时协同工作台', 'syncroom-collaboration')
const newCase = row('07 · NewCase:新增阅读案例', 'new-case')

function preview(cases) {
  const elements = new Map()
  function element() {
    return { innerHTML: '', classList: { add() {}, remove() {}, toggle() {} }, dataset: {},
      addEventListener() {}, setAttribute() {}, removeAttribute() {}, close() {}, focus() {}, offsetTop: 0 }
  }
  const select = key => {
    if (key === '#board' || key === 'dialog.flowViewer[open]' || key === '.comments .giscus') return null
    if (!elements.has(key)) elements.set(key, element())
    return elements.get(key)
  }
  const context = vm.createContext({
    catalog: { cases, groups: [Array.from({ length: 22 }, (_, i) => ({ link: `/tutorial/${i}`, text: `Lesson ${i}` }))],
      templates: [], topics: [], supplements: [] },
    contentDB: null, icons: {}, URL, AbortController,
    fetch: () => new Promise(() => {}),
    document: { querySelector: select, querySelectorAll: () => [], addEventListener() {},
      documentElement: element(), body: element(), head: { append() {} } },
    location: { href: 'https://example.test/#cases', protocol: 'https:', hash: '#cases' },
    window: { scrollTo() {}, addEventListener() {}, innerHeight: 900 },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: { getItem: () => null },
    ResizeObserver: class { disconnect() {} observe() {} }
  })
  for (const name of ['scenarios', 'reader', 'app']) vm.runInContext(source(name), context)
  return {
    html: () => select('main').innerHTML,
    search(query) {
      select('#query').value = query
      context.results()
      return select('.results').innerHTML
    },
    navigate(hash) {
      context.location.hash = hash
      context.render()
      return select('main').innerHTML
    }
  }
}

test('case list, global search and reader share stable interactive and reading destinations', () => {
  for (const cases of [[star, patch, doc, sync], [sync, newCase, doc, star, patch]]) {
    const site = preview(cases)
    const list = site.html().split('<a class="caseRow" ').slice(1)
    for (const [index, item] of cases.entries()) {
      const slug = item.link.split('/')[2]
      const key = { 'stararena-ticketing': [0, 'queue'], 'patchdesk-saas': [1, 'outbox'], 'documind-rag': [2, 'mix'] }[slug]
      const reader = `#read/cases/${slug}`
      const dest = key ? `#case/${key[0]}/1/${key[1]}` : reader
      assert.ok(list[index].startsWith(`href="${dest}"`), `${slug} case list destination`)
      assert.ok(list[index].includes(key ? '交互推演' : '阅读案例'), `${slug} case badge`)
      const expectedSearch = key ? `#case/${key[0]}/1/` : reader
      assert.ok(site.search(item.text.split(' · ')[1].split(':')[0]).includes(`href="${expectedSearch}"`))
      const article = site.navigate(reader)
      if (key) {
        assert.ok(article.includes(`class="labLink" href="${dest}"`))
        const scenario = site.navigate(dest)
        assert.ok(scenario.includes(`href="${reader}">阅读案例原文`))
      } else assert.doesNotMatch(article, /class="labLink"/)
    }
  }
})
