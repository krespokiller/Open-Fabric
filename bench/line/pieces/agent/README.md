# An agent that talks with people

`harness.ts` makes one turn of a conversation: a message arrives, and it gives back what to say and what was done. `models.ts` is where the model is plugged in. It serves for a chat, for WhatsApp and, with the text of what was heard, for voice. It keeps nothing: your application saves the messages and `state`.

```ts
import { turn } from '@/agent/harness';
import { claudeApi } from '@/agent/models';

const r = await turn({
  model: claudeApi(), context: { client, business }, timeZone: 'America/Bogota',
  who: 'You are Eva, of Panadería La Espiga.', voice: business.voice, aim: 'That they know when their order arrives, and that they order again.',
  facts, tools, history, state: conversation.state,
});
// save r.state and r.say, send r.say if it is not empty, and if r.staff tell somebody of the business
```

## Put the rules where they hold

A long list of prohibitions makes an agent stiff, and one day it fails. So nothing is forbidden to it. Each rule goes in the place where it cannot be broken:

| What must not happen | Where it goes |
| --- | --- |
| That it tells something before knowing who is there | In a **fact with `open`**. Until the server knows it, the agent does not have it, and so it cannot tell it. `instead` says what it may say in the meantime |
| That it does something out of its hands | It has **no tool** for it, or the tool has `open` |
| That it touches what belongs to another | Tools never take whose thing it is: they take it from `context` |
| That it agrees what the business does not allow | In **`terms`**: the server works out the terms, or answers `{ no: reason }` with what is possible |
| That it writes down an agreement that nobody accepted | A tool with `terms` runs only when they have asked for exactly that or accepted it, knowing every amount, day and cost. Somebody apart reads the conversation and says so. If they have, it is done at once and they are not asked again |
| That it invents a figure | The harness sends back every message with a figure of three digits or more that is nowhere in what it knows |
| That it repeats itself | The same: a sentence that it has said already goes back |
| At what hours and how many times one may write | In your application, before calling `turn` to write first |

The rest is `who`, `voice` and `aim`: who it is, how it talks and what it is after. Write them as you would explain it to a person who begins today, with the reasons, and let it talk.

## How to give it what it knows

- **`facts` are read again in each turn**, from the database. Write figures and dates as they have to be said, already worked out: total, overdue, the instalment, the next day. What it has to work out, it can work out wrong. If two figures can be mistaken, say in words what each one is.
- **`terms` gives the whole sentence that they will read**, with dates and amounts. It has to say everything that they would complain about if they learnt it afterwards.
- **Tell in `about` when a tool is for something**, not how it works inside.
- What a tool answers when it cannot is read by the agent: say what is possible instead.
- It passes the conversation to a person by itself, with `pass_to_staff`. While `state.withStaff` is set it is silent. Take it away when the person gives it back.

## Before it is delivered

`script(...)` gives answers written beforehand: check with it, without cost, that nothing is known too early and that nothing is done without a yes. Then talk with it with a real model, at least once as each of these: somebody who agrees, somebody who asks how much, somebody who bargains, somebody who is not who you look for, somebody who says yes with a change, somebody angry and somebody who writes in pieces. `claudeCode()` uses the Claude Code of this machine, and needs no key.

The model is set by `AGENT_MODEL`. If neither a key nor Claude Code is there, say it on the screen of the business. An agent of fixed sentences that seems to talk is worse than none.
