# The interface pieces of the workshop

Finished pieces for the screens of a business. You put them together and you do not draw again what is here. They are made on [Mantine](https://mantine.dev), which is installed too: for what is not here (dates, charts, steps, tabs, drawers) use it before you write your own.

They already do, and you do not have to think of: narrow phone and wide screen, light and dark, the keyboard, the screen read aloud, the double click, and never saying "done" before the server has.

**Begin:** `app/layout.tsx` wraps everything in `<Interface look={...} lang="es-CO" zone="America/Bogota">`. Change the look in `theme.ts` for the one of this business: its colour, its letter, its corners. Letters that are installed: Figtree, Bricolage Grotesque, Inter, Source Serif 4, Space Grotesk.

| Piece | What it is for |
| --- | --- |
| `<Shell brand person nav main onLeave>` | The frame. A menu at the side; on a phone, a bar below with the four of `main` and the rest in "Más". `Ctrl K` searches. A `count` in an item is work that waits |
| `<Page title lead actions back>` | Every screen begins with it. One main action, at most two more |
| `<Money amount currency decimals direction>` | A figure. `amount` is whole, in the smallest unit, as text. It hides cents that are zero |
| `<MoneyField label currency decimals value onChange>` | To write money. It puts the points while one writes, and gives the smallest unit as text |
| `<Pick label find value onChange>` | To choose somebody or something among many: one single field that searches as one writes |
| `<Records rows columns open empty>` | Any list: a table on a wide screen, cards on a phone. `open` is where each row takes you |
| `<Waiting items>` | What waits for this person, with how many. What is at zero is not shown; when nothing waits, it says so |
| `<Figures items>` | Up to four figures that matter |
| `<State tone>` | In which state something is: `good`, `waiting`, `bad`, `quiet` |
| `<When at>` | A moment, in the hour of the business: "hace 5 min", and the exact one when one stops on it |
| `<Story steps>` | What has happened with something, in order |
| `<Empty title action>` | What is not there yet, and how to begin |
| `useDo(action, { done })` | To do something in the server. It gives `{ run, busy, error }`: it sends the same key if it is repeated, says what `done` returns only when the server accepts, and explains what is refused |
| `askWhy({ title, body, button, danger, run })` | Before something that is serious: it asks for the reason and does it |
| `<SignIn title lead fields run>` | To get in |

`Sample.tsx` is a small application made with all of them. Look at it first.

What makes a screen good is yours: what this person came to do, what goes first, which words. A screen has one thing that matters most, and it is seen at once. Nobody reads a paragraph that explains a screen: if it needs one, change the screen.
