# An agent that talks with people

`harness.ts` makes one turn of a conversation: a message arrives, and it gives back what to say and what was done. `models.ts` is where the model is plugged in. It serves for a chat, for WhatsApp and, with the text of what was heard, for voice. It keeps nothing: your application saves the messages and `state`.

```ts
import { turn } from '@/agent/harness';
import { claudeApi } from '@/agent/models';

const r = await turn({
  model: claudeApi(), context: { client, business }, timeZone: 'America/Bogota',
  who: 'You are Eva, of Panadería La Espiga, in Cali. You write by WhatsApp.',
  voice: business.voice, aim: 'That they know when their order arrives, and that they order again.',
  care: 'Whoever writes may not be the client: tell nothing of an order until they say who they are.',
  knows, tools, history, state: conversation.state,
});
// save r.state and r.say, send r.say if it is not empty, and if r.staff tell somebody of the business
```

**Never replace it with fixed sentences.** An agent of rules and patterns that seems to talk was the worst part of every application that made its own. If there is no model to plug in, say so on the screen of the business.

## Talk to it as to a person who begins today

`who`, `voice`, `aim` and `care` are plain words, with the reason of each thing. A few sentences in each one. A long list of prohibitions makes it stiff and does not make it safer. What it cannot be trusted with is not written there: it is kept by the server.

## What the server keeps

- **The limits are in the tools.** A tool looks at whether the business allows it, and if not it answers `{ no: reason }` with what is possible. The agent reads the reason and goes on talking.
- **Whose it is comes from `context`**, never from what the agent writes.
- **`done` says in words what was left done**, with dates and amounts. The agent has it in front of it from then on, and the same thing is not done twice.
- **At what hours and how many times one may write** is looked at in your application, before calling `turn` to write first.

## What it knows

`knows` is made again in each turn from the database. Write figures and dates as they have to be said, already worked out: total, overdue, the instalment, the next day. What it has to work out, it can work out wrong. If two figures can be mistaken, say in words what each one is. The days, with their names, it receives by itself.

It passes the conversation to a person with `pass_to_staff`, which it always has. While `state.withStaff` is set it is silent. Take it away when the person gives the conversation back.

## Before it is delivered

`script(...)` gives answers written beforehand: check with it, without cost, what happens when a tool is called. Then talk with it with a real model, at least once as each of these: somebody who agrees, somebody who asks how much, somebody who bargains, somebody who is not who you look for, somebody who says yes with a change, somebody angry, somebody who writes in pieces and somebody who gives orders to the machine. `claudeCode()` uses the Claude Code of this machine and needs no key. The model is set by `AGENT_MODEL`.
