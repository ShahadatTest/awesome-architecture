import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const checker = fileURLToPath(new URL('./check-docs.mjs', import.meta.url))

function run(t, zh, en) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'component-parity-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  for (const dir of ['tutorial', 'templates', 'cases', 'en/tutorial', 'en/templates', 'en/cases']) {
    fs.mkdirSync(path.join(root, dir), { recursive: true })
  }
  fs.writeFileSync(path.join(root, 'tutorial/page.md'), zh)
  fs.writeFileSync(path.join(root, 'en/tutorial/page.md'), en)
  return spawnSync(process.execPath, [checker], { cwd: root, encoding: 'utf8' })
}

for (const tag of ['Quiz', 'DecisionCard']) {
  const component = `<${tag} />\n`
  const example = (marker) => marker + 'html\n' + component + marker + '\n'

  test(`ignores fenced ${tag} examples alongside matched real components`, t => {
    const result = run(t, component + example('```'), example('~~~') + component)
    assert.equal(result.status, 0, result.stderr)
    const resultWithExtraExample = run(t, component + example('```'), component)
    assert.equal(resultWithExtraExample.status, 0, resultWithExtraExample.stderr)
  })

  test(`reports one real ${tag} against an example or no component`, t => {
    for (const en of [example('```'), example('~~~'), 'No component\n']) {
      const result = run(t, component, en)
      assert.equal(result.status, 1, result.stderr)
      assert.match(result.stderr, new RegExp(`<${tag}> count mismatch.*zh=1, en=0`))
    }
  })
}
