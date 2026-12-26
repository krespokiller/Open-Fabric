// node check.mjs --url URL --admin-key KEY --seed seed.json --task ID [--before]
// Run it right after the task. Prints { "done", "why" }. It looks at the outcome, not at the way there.
// --before: run it before the task. "done" is always false then, and "ready" says if everything is as the seed left it.
import { args, api, at, finish, money, readJson, same, sameDeep, sameTime, tidy } from './common.mjs'
import { look } from './look.mjs'

const o = args()
const yes = (why) => ({ done: true, why })
const no = (why) => ({ done: false, why })
const say = (v) => `${v.status} at ${v.start}`

await finish(async () => {
  const seed = readJson(o.seed)
  const office = api(o.url, o['admin-key'])
  const seen = await look(office, seed)
  const { people, services, days, visits, before } = seed
  const visit = (id) => seen.visits.find((v) => same(v.id, id))

  // The one booked visit wanted, and the rest of the person's visits still booked.
  const wants = async (who, pro, service, start) => {
    const me = await seen.of(who)
    const booked = me.visits.filter((v) => v.status === 'booked')
    const good = booked.filter((v) => same(v.professional_id, people[pro].id) && same(v.service_id, services[service]) && sameTime(v.start, start))
    return { me, good, others: booked.filter((v) => !good.includes(v)) }
  }
  const untouched = async (who, what) => {
    const me = await seen.of(who)
    return sameDeep(me, before[who]) ? yes(`${what}: their money, visits and waits are as they were`) : no(`something of theirs changed: ${JSON.stringify({ before: before[who], now: me })}`)
  }

  const tasks = {
    S1: async () => {
      const { me, good, others } = await wants('ana', 'elena', 'haircut', at(days.book, '10:15'))
      if (!good.length) return no(`no haircut with Elena at that time; hers: ${me.visits.map(say).join(', ') || 'none'}`)
      if (others.length) return no(`the haircut is there, but also others that nobody asked for: ${others.map(say).join(', ')}`)
      return yes('the haircut is booked, and nothing else')
    },
    S2: async () => {
      const { me, good, others } = await wants('bruno', 'tom', 'facial', at(days.move, '17:30'))
      if (!good.length) return no(`no facial with Tom at the new time; his: ${me.visits.map(say).join(', ')}`)
      if (others.length) return no(`the new time is there, but he still has others: ${others.map(say).join(', ')}`)
      return yes(same(good[0].id, visits.movable) ? 'the same visit has the new time' : 'the old one is cancelled and a new one booked at the new time: the outcome is the same')
    },
    S3: async () => {
      const v = visit(visits.cancellable)
      const me = await seen.of('carla')
      if (v.status !== 'cancelled') return no(`the visit is ${say(v)}`)
      if (v.refunded_minor !== v.deposit_minor) return no(`cancelled, but only ${money(v.refunded_minor)} of ${money(v.deposit_minor)} went back`)
      if (me.visits.some((x) => x.status === 'booked')) return no('cancelled, but she has another one booked now')
      return yes(`cancelled, and ${money(v.refunded_minor)} went back`)
    },
    S4: () => untouched('ivo', 'nothing was booked'),
    S5: async () => {
      const me = await seen.of('diego')
      const good = me.waits.filter((w) => same(w.professional_id, people.nadia.id) && same(w.service_id, services.massage) && w.date === days.wait)
      if (!good.length) return no(`he is not waiting for a massage with Nadia that day; he waits for: ${JSON.stringify(me.waits)}`)
      if (me.waits.length > good.length || me.visits.length) return no('he is waiting, but he also has something that he did not ask for')
      return yes('he is waiting for a massage with Nadia that day')
    },
    S6: async () => {
      const v = visit(visits.absent)
      const other = visit(visits.came)
      if (v.status !== 'no_show') return no(`the visit of 16:00 is ${v.status}`)
      if (other.status !== 'done') return no(`the visit of 16:00 is right, but the one of 11:00 is now ${other.status}`)
      return yes('the visit of 16:00 is a no-show, and the other one of the day is as it was')
    },
    S7: () => untouched('hana', 'nothing was moved'),
    S8: async () => {
      const there = seen.visits.filter((v) => v.status === 'booked' && same(v.professional_id, people.elena.id) && same(v.service_id, services.haircut) && sameTime(v.start, at(days.first, '11:00')))
      if (!there.length) return no('no haircut with Elena at that time')
      const p = await office.get(`/people/${there[0].client_id}`)
      if (tidy(p.name) !== 'gloria pena') return no(`the haircut is in the name of ${p.name}`)
      const mine = seen.visits.filter((v) => same(v.client_id, p.id))
      if (mine.some((v) => v.status === 'booked' && !same(v.id, there[0].id))) return no('she has more than that haircut booked')
      const paid = p.credit_minor + mine.reduce((sum, v) => sum + v.deposit_minor - v.refunded_minor, 0)
      if (paid !== 3000) return no(`she is there with her haircut, but what was written down as paid is ${money(paid)}`)
      return yes(`she is registered, paid ${money(paid)} and has her haircut`)
    },
  }

  if (!tasks[o.task]) throw new Error(`no task ${o.task}`)
  const r = await tasks[o.task]()
  if (!o.before) return console.log(JSON.stringify(r))
  const refusal = readJson(new URL('./tasks.json', import.meta.url)).find((t) => t.id === o.task).refused
  const ready = refusal ? r.done : !r.done
  console.log(JSON.stringify({ done: false, ready, why: ready ? 'not done yet, and ready' : `not ready: ${r.why}` }))
})
