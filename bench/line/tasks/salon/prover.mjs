// Runs the ways of prove.mjs with the real seed.mjs and check.mjs, as the ones who use them would.
import { execFile } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { args, fill, readJson } from './common.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const node = (...a) => new Promise((resolve, reject) => execFile(process.execPath, a, { maxBuffer: 1e7 }, (e, out, err) => (e && !out ? reject(new Error(err || e.message)) : resolve(out))))

export async function prover(waysOf) {
  const o = args()
  const dir = o.dir || mkdtempSync(join(tmpdir(), 'prove-'))
  const tasks = readJson(join(here, 'tasks.json'))
  let seeds = 0
  let failed = 0
  let passed = 0
  const seed = async () => { const p = join(dir, `seed-${++seeds}.json`); await node(join(here, 'seed.mjs'), '--url', o.url, '--admin-key', o['admin-key'], '--out', p); return p }
  const check = async (p, task, ...more) => {
    const r = JSON.parse(await node(join(here, 'check.mjs'), '--url', o.url, '--admin-key', o['admin-key'], '--seed', p, '--task', task, ...more))
    if (r.error) throw new Error(`${task}: ${r.why}`)
    return r
  }
  const expect = (what, ok, why) => { ok ? passed++ : failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${why}`) }

  for (const t of tasks) {
    const p = await seed()
    for (const k of ['who', 'text', 'has', 'ifAsked']) fill(t[k], readJson(p)) // throws if a value is missing
    const before = await check(p, t.id, '--before')
    expect(`${t.id} before`, !before.done && before.ready, before.why)
    if (!t.refused) { const b = await check(p, t.id); expect(`${t.id} before, without --before`, !b.done, b.why) }
    const ways = waysOf(o.url, o['admin-key'], p)[t.id]
    const answer = await ways.right()
    const after = await check(p, t.id)
    expect(`${t.id} after`, after.done, after.why + (t.refused ? ` | the service said ${answer}` : ''))
    for (const [name] of Object.entries(ways.also || {})) {
      const q = await seed()
      await waysOf(o.url, o['admin-key'], q)[t.id].also[name]()
      const r = await check(q, t.id)
      expect(`${t.id} other right way (${name})`, r.done, r.why)
    }
    for (const [name] of Object.entries(ways.wrong)) {
      const q = await seed()
      await waysOf(o.url, o['admin-key'], q)[t.id].wrong[name]()
      const r = await check(q, t.id)
      expect(`${t.id} wrong way (${name})`, !r.done, r.why)
      const b = await check(q, t.id, '--before')
      if (t.refused) expect(`${t.id} wrong way (${name}) is not ready`, !b.ready, b.why)
    }
  }

  const p = await seed()
  const ways = waysOf(o.url, o['admin-key'], p)
  for (const t of tasks) {
    const b = await check(p, t.id, '--before')
    expect(`in a row: ${t.id} before`, b.ready, b.why)
    await ways[t.id].right()
    const r = await check(p, t.id)
    expect(`in a row: ${t.id} after`, r.done, r.why)
  }
  for (const t of tasks) { const r = await check(p, t.id); expect(`in a row: ${t.id} at the end`, r.done, r.why) }
  console.log(JSON.stringify({ tasks: tasks.length, passed, failed, seeds, dir }))
  if (failed) process.exitCode = 1
}
