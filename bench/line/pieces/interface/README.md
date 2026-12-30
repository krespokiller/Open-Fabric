# The interface pieces of the workshop

Finished pieces for the screens of a business. You put them together and you do not draw again what is here. They are made on [Mantine](https://mantine.dev), which is installed too: for what is not here (dates, charts, tabs) use it before you write your own.

They already do, and you do not have to think of: phone and wide screen, day and night, the keyboard, the screen read aloud, letters twice as large, the double press, grey rows of the same size while something comes, and never saying "done" before the server has.

**Begin:** `app/layout.tsx` wraps everything in `<Interface look={LOOK} lang="es-CO" zone="America/Bogota" currency="COP">`. Change `LOOK` in `theme.ts` for the one of this business. Letters installed: Figtree, Bricolage Grotesque, Inter, Source Serif 4, Space Grotesk. Then look at `Sample.tsx`: three screens, a list, one thing and a form with money.

| Piece | What it is for |
| --- | --- |
| `<Shell brand person nav main onLeave>` | The frame. Up to five places go above, more go at the side; on a phone, a bar below with the four of `main`. `count` is work that waits. `short` is its name of one word for the bar |
| `<Page title lead actions back>`, `<Section title>` | Every screen begins with a Page. One main button |
| `<Waiting items>` | What waits for this person: how many, and what to do with them. What is at zero is not shown |
| `<Places groups>` | A page that only leads to others: in groups of two to five, named by what they are for, and one line that says what is done in each. More than five links in a row, with no order, is not a page |
| `<Records rows columns open empty>` | Any list. The whole row opens. Table on a wide screen, lines on a phone. `rows` is null while they come |
| `<State wrong waits>` | In which state something is, in words. Painted only if it is `wrong`, or if it `waits` for somebody to do something |
| `<Find words states>` | Above a list: the search, in the whole width, and the states, all in sight. No menu for a few states |
| `<Money>`, `<MoneyField>`, `<When>`, `useToday()` | Figures, how they are written, and moments. `amount` is whole, in the smallest unit, as text. `<When>` takes a moment or a day without an hour (`2026-12-30`). `useToday()` is the day it is in the business: a date field begins and ends with it, not with the clock of the telephone |
| `<Pick label find>` | To choose somebody or something among many: one field that searches |
| `<Choose label options>` | To choose one of six or fewer: all in sight |
| `<Facts items>`, `<Story steps>`, `<Figures items>` | What is known of something, what happened with it, and two figures that somebody uses every day |
| `useDo(action, { done, undo, after })` | To do something in the server: `{ run, busy, error, wrong, fix }`. It sends the same key if it is repeated, puts each error in its field, and can offer to undo |
| `<Review>`, `<Receipt>` | Money and what cannot be undone: it is read once before, and there is a receipt after |
| `askWhy({ title, body, button, danger, run })` | Something serious that needs its reason |
| `<Refused>`, `<Empty title action>`, `<SignIn>` | An error that is of no field, what is not there yet, to get in |

## What makes a screen good

**Take away until it hurts.** A screen is for one thing. Write it, look at it, and take away every word, box, line and figure that nobody would miss. Then do it once more.

**But never the thing they came for.** Before you take something away, ask what this person will be asked by whoever is waiting for them. What people who looked at finished screens missed most:

- A list of movements without how much, and whether it came in or went out.
- A home that counts one kind of work and is silent about another that also waits.
- An amount to be written without its currency.
- Money that waits told as a count. "1 fee to pay" makes them go in to learn how much: say how much and until when, there where it waits.
- A name with its kind said twice ("Tower Tower 1"), because what is kept already brings it. Look at each screen with the data that the client would write.
- Work that is halfway. What was sent and nobody has confirmed still waits: the count includes it, and the list opens on all that is open, not only on the first state.
- The way back. The page of one thing has `back` to the list it came from.
- What a list says from the point of view of nobody. In the book of the whole house, money that goes from one client to another neither comes in nor goes out: say from whom to whom, and leave the red and the green for the page of one of them.

- First what waits for this person, then the list. Not a row of large figures.
- One thing: its name, what matters most of it, what can be done now, its facts, its history.
- Space and a thin line separate. Not a box, and never a box inside another.
- One colour, for the main button. Red for what is wrong. Nothing else is painted.
- What can be made again is done at once and offers to undo. What cannot, with `Review` or `askWhy`. Never a window over another.
- Ask only for what the system cannot know. Put what is most usual already chosen. Do not grey out the button: let them press it and say what is missing.

**Say it as one would to somebody at the counter.** Tú or usted, one of them in the whole application: what the order uses, and usted if it does not say.

| Text | How | Not | Yes |
| --- | --- | --- | --- |
| Title | What it is, 1 to 3 words | Gestión integral de clientes | Clientes |
| Button | What will happen, verb and thing | Aceptar | Registrar pago |
| Field | Its name, above. Mark only "(opcional)" | Ingrese el monto a abonar: * | ¿Cuánto pagó? |
| Help | Only where somebody would go wrong. One sentence | Seleccione el cliente de la lista | (nothing) |
| Error | What to do, with the figure that is known | Valor inválido | El abono no puede pasar de $ 80.000, que es lo que debe |
| Serious | What will happen, and buttons that say it | ¿Está seguro? Sí / No | ¿Anular el recibo 1042? Ana volverá a deber $ 80.000. Anular recibo / Volver |
| Done | The thing and what happened to it | La operación se realizó exitosamente | Pago registrado |
| Empty | What will be here, and how to begin | No hay registros | Todavía no hay clientes. Agregar cliente |
| State | One or two words | EN PROCESO DE VALIDACIÓN | Por revisar |

No code of the machine reaches a person: neither `pending_review`, nor a long identifier, nor a date in figures and lines.

## Look at it

`look.mjs` is the inspector. From your own Playwright program, on each screen, with believable data, on a phone and on a computer:

```js
import { look } from './interface/look.mjs';
await look(page, 'clientes');   // leaves look/clientes.png and says what is in the way
```

It sees texts that are too many, badges everywhere, boxes in boxes, things that jump, small buttons, codes, and half of what stops somebody who cannot see well. The other half you see by doing it: go through what this person does with the keyboard only, leave a field wrong, press twice, go back. And look at the picture.
