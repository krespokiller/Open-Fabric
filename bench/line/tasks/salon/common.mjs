// Shared by seed, check and prove. No dependencies.
import { readFileSync } from 'node:fs'

export function args() {
  const out = {}
  const a = process.argv.slice(2)
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue
    const name = a[i].slice(2)
    if (a[i + 1] === undefined || a[i + 1].startsWith('--')) out[name] = true
    else out[name] = a[++i]
  }
  return out
}

export const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

export function api(url, key) {
  const base = url.replace(/\/$/, '')
  // Returns { status, body } and never throws for an answer that is not a 2xx.
  const raw = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { authorization: `Bearer ${key}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    let parsed = null
    try { parsed = JSON.parse(text) } catch { parsed = text.slice(0, 200) }
    return { status: res.status, body: parsed }
  }
  const must = async (method, path, body, headers) => {
    const r = await raw(method, path, body, headers)
    if (r.status < 200 || r.status > 299) throw new Error(`${method} ${path} answered ${r.status}: ${JSON.stringify(r.body)}`)
    return r.body
  }
  return { raw, get: (p) => must('GET', p), post: (p, b = {}, h) => must('POST', p, b, h) }
}

export const same = (a, b) => String(a) === String(b)
export const sameDeep = (a, b) => JSON.stringify(a) === JSON.stringify(b)
export const money = (minor) => (minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const tidy = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

// Days, always in UTC, counted from the day the seed runs.
export const dayAt = (now, plus) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + plus)).toISOString().slice(0, 10)
export const sayDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(',', '')
export const weekday = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay() || 7
export const at = (day, hhmm) => `${day}T${hhmm}:00Z`
export const sameTime = (a, b) => new Date(a).getTime() === new Date(b).getTime()

// {{name}} in a text of tasks.json is the value of "name" in the "fill" of seed.json.
export const fill = (text, seed) => text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (seed.fill[k] === undefined) throw new Error(`the seed has no value for {{${k}}}`)
  return seed.fill[k]
})

export async function finish(fn) {
  try { await fn() } catch (e) { console.log(JSON.stringify({ done: false, why: `could not run: ${e.message}`, error: true })); process.exitCode = 2 }
}
