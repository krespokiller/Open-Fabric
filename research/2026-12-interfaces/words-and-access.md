# Words, accessibility and ease for phone-first business screens in Spanish

2026-12-27. How far each source was read:

- **[R]** read at the source. GOV.UK, W3C, Shopify, IBM, Mailchimp, axe-core and CLDR were read in their public repositories. The public page may differ slightly.
- **[S]** known only from a search summary. The network here blocks nngroup.com, gov.uk, w3.org and most sites. Figures are unchecked.
- **[K]** from general knowledge, not looked up.

**Evidence** = a study with people or measured data. **Guidance** = an organisation's rule, often based on testing it does not quantify. **Opinion** = this study's inference.

## A. Writing

### A1. Why short and plain

- People had time to read at most 28% of the words on an average page, more likely 20%. 25 people, 45,237 page views, data from 2005. Evidence [S] ([NN/g](https://www.nngroup.com/articles/how-little-do-users-read/))
- Simpler text raised task success from 46% to 82% for people with low literacy, and from 68% to 93% for the rest. 50 people, one site, sponsored work. The strongest evidence found. Evidence [S] ([NN/g](https://www.nngroup.com/articles/writing-for-lower-literacy-users/))
- Use the most common words, one idea per sentence, active voice, literal language, no double negatives. Split paragraphs over 50 words. Guidance [R] ([COGA](https://www.w3.org/TR/coga-usable/))
- Sentence limits: GOV.UK 25 words, guidance [S] ([blog](https://insidegovuk.blog.gov.uk/2014/08/04/sentence-length-why-25-words-is-our-limit/)). Colombia's DNP authors' manual: 20, the unit is unclear in the extract, guidance [S] ([DNP](https://colaboracion.dnp.gov.co/CDT/DNP/SIG/M-GC-02%20Manual%20de%20Pautas%20para%20Autores.Pu.pdf)). Colombia Compra Eficiente: 20 words, guidance [S] ([guide](https://www.colombiacompra.gov.co/wp-content/uploads/2025/05/cce-rec-gi-01_guia_lenguaje_claro_v2_31-12-2024-1.pdf)). The popular "14 words = 90% understood" is second-hand: do not cite it.
- ISO 24495-1 (in Spanish, UNE-ISO 24495-1:2024): readers can find, understand and use what they need. Judge by whether the text works, not by a formula. Guidance [S] ([ISO](https://www.iso.org/standard/78907.html))
- DNP: short sentences, subject + verb + complement, active voice, verbs instead of nouns. Guidance [S] ([DNP guide](https://colaboracion.dnp.gov.co/CDT/Prensa/Publicaciones/11%20GUIA%20DEL%20LENGUAJE%20CLARO.pdf))
- RAE and ASALE publish a [guía panhispánica de lenguaje claro](https://www.asale.org/sites/default/files/2025-10/Gu%C3%ADa%20panhisp%C3%A1nica%20de%20lenguaje%20claro%20y%20accesible.pdf). Not read. Nothing usable was found from México or Spain.

**A readability score.** The INFLESZ scale calls 55–65 "normal" and 65–80 "bastante fácil"; validated on patient texts. Evidence [S] ([Barrio-Cantalejo](https://recyt.fecyt.es/index.php/ASSN/article/view/1953)). Use it on paragraphs, never on labels. Opinion.

### A2. Tú, usted, vos

- DIAN has a public UX writing guide: friendly tone in general, "usted" in personalised or legal messages, no tuteo in official ones. Guidance [S] ([DIAN](https://www.dian.gov.co/Prensa/Documents/DIAN-design-system/Lineamientos-UX-Writing-DIAN.pdf))
- Mercado Pago uses "tú" on every Spanish site, never "vos" or "usted". Guidance [S] ([guide](https://www.mercadopago.com.co/developers/es/docs/style-guide/voice-and-tone.md))
- In spontaneous Bogotá speech: usted 51.95%, tú 42.15%, vos 5.90%. Evidence [S] ([study](https://www.researchgate.net/publication/343725634_USTED_TU_SUMERCE_Y_VOS_FORMAS_PRONOMINALES_DE_TRATAMIENTO_EN_EL_ESPANOL_DE_BOGOTA_COLOMBIA))
- No public writing guide from Nubank or Mercado Libre was found.

**Proposal, opinion, for the owner to confirm.** Make it one setting per application, never mixed. Default to "usted" in Colombia for residents, older people and staff: "tú" can sound wrong in money or legal messages. Most text needs neither: infinitive on buttons ("Guardar"), nouns on labels ("Fecha de entrega").

### A3. Dates, hours, money

| Item | Rule | Source |
| --- | --- | --- |
| Date | "5 de marzo de 2026"; tight space: "jue, 5 de mar". Day before month | es-CO locale data [R] ([CLDR](https://github.com/unicode-org/cldr-json)) |
| Hour | "3:07 p. m.", 12 hours, with spaces and points | CLDR [R]; [RAE](https://www.rae.es/ortograf%C3%ADa/modelo-de-doce-horas) [S] |
| Noon | CLDR abbreviates it "m.". Write "12:00 del mediodía" | Data [R]; wording is opinion |
| Money | "$ 1.250.000", non-breaking space, no decimals unless cents matter | CLDR + `Intl` output [R]; decimals are opinion |
| Conflict | RAE wants a space between thousands, not a point. Follow the locale: it is what `Intl` prints and what Colombian users see | [RAE](https://www.rae.es/dpd/n%C3%BAmeros) [S]; choice is opinion |

Use `Intl` with `es-CO` and a fixed time zone.

### A4. Rules for each kind of text

Lengths in *italics* are proposals. All examples are original.

**1. Screen title.** Say what the screen is or what to do. A question page uses the question as its title ([GOV.UK](https://design-system.service.gov.uk/patterns/question-pages/) [R]). A check page tells the person what to do, or they miss the button ([GOV.UK](https://design-system.service.gov.uk/patterns/check-answers/) [R]). *Up to 5 words, 40 characters.*
- "Gestión de cartera" → "Clientes que deben"

**2. Button.** Verb + object; the result must be predictable; no articles or punctuation ([Shopify](https://polaris.shopify.com/components/actions/button) [R]). 1–3 words on one line ([Material](https://m3.material.io/components/buttons/guidelines) [S]). "Guardar", "Cerrar" and "Cancelar" can stand alone. One main button per screen ([GOV.UK](https://design-system.service.gov.uk/components/button/) [R]).
- "Aceptar" → "Registrar pago"

**3. Field label.** Always visible, above the field, common words, no colon, never only a placeholder ([GOV.UK](https://design-system.service.gov.uk/components/text-input/) [R]). 1–3 words ([Shopify](https://polaris.shopify.com/components/selection-and-input/select) [R]). Mark the optional ones "(opcional)" ([GOV.UK](https://design-system.service.gov.uk/patterns/question-pages/) [R]).
- "Vr. unit.:" → "Precio por unidad"

**4. Help.** One short sentence, no full stop, no links; the screen reader reads all of it each time ([GOV.UK](https://design-system.service.gov.uk/components/text-input/) [R]). *Up to 12 words.* Only when most people need it.
- "Digite el identificador tributario sin dígito de verificación." → "Está en el RUT. Escríbalo sin el último número"

**5. Error.** Say what happened and how to fix it, reuse the label's words, sit beside the field, keep what was typed. Banned in the source: "please", "sorry", "valid", "invalid", "forgot", "this field is required" ([GOV.UK](https://design-system.service.gov.uk/components/error-message/) [R]). One sentence ([Shopify](https://polaris.shopify.com/components/selection-and-input/inline-error) [R]), at most two lines in a form ([Carbon](https://carbondesignsystem.com/patterns/common-actions/) [R]). GOV.UK reports that users of all types recovered with these messages, without figures.
- Empty: "Este campo es obligatorio" → "Escriba el nombre del cliente"
- Wrong: "Valor inválido" → "El abono no puede pasar de $ 80.000, que es lo que debe"
- Our fault: "Error 500" → "No pudimos guardar el pago. Lo que escribió sigue aquí. Intente de nuevo"

**6. Confirming a serious action.** The title is a question with verb + noun and no "¿Está seguro?" ([Shopify](https://polaris.shopify.com/components/deprecated/modal) [R]). The body states the consequence. The buttons name each outcome, never "Sí / No"; use it rarely or people stop reading it ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/) [S]).
- "¿Está seguro? Sí / No" → "¿Anular el recibo 1042? Ana volverá a deber $ 80.000. [Anular recibo] [Dejarlo como está]"

**7. Success.** Noun + participle, 3 words at most in a short notice; no "successfully" ([Shopify](https://polaris.shopify.com/components/deprecated/toast) [R]). After a payment or request add the number, what happens next and when ([GOV.UK](https://design-system.service.gov.uk/patterns/confirmation-pages/) [R]).
- "La operación se realizó exitosamente" → "Pago registrado"

**8. Empty screen.** Say what will appear here and give one main action; never blame ([Shopify](https://polaris.shopify.com/components/layout-and-structure/empty-state) [R]). Tell "nothing yet" from "nothing matches the search" ([Carbon](https://carbondesignsystem.com/patterns/empty-states-pattern/) [R] distinguishes the types).
- "No hay registros" → "Todavía no hay clientes. Agregue el primero para anotar sus pagos. [Agregar cliente]"

**9. State.** One word, two at most, a participle ([Shopify](https://polaris.shopify.com/components/feedback-indicators/badge) [R]). An adjective, not a verb, not in capitals, not like a button: people tried to press states that looked like buttons ([GOV.UK](https://design-system.service.gov.uk/components/tag/) [R], reported testing).
- "EN PROCESO DE VALIDACIÓN" → "Por revisar"

**10. Menu item.** The word users say, always with visible text beside the icon. People predicted what an icon did 88% of the time with a label and 60% without. Evidence [S] ([UserTesting](https://www.usertesting.com/blog/user-friendly-ui-icons/)). At most five main choices per screen, guidance [R] ([COGA](https://www.w3.org/TR/coga-usable/)). *1–2 words.*
- "Terceros" → "Clientes"

**A conflict.** Shopify lets "+" replace "+ Add" [R]. The figures above and COGA point the other way for these users.

### A5. Words a program can reject (opinion, built from the sources)

inválido, válido, obligatorio, por favor, lo sentimos, ups, exitosamente, con éxito, error + code, está seguro, haga clic aquí, aquí (as the whole link), procesar, gestionar, parametrizar, módulo, registro(s) as a noun, ítem, "Sr(a).", "(s)", null, undefined, NaN, raw codes such as `PENDING_REVIEW`, and Spanglish such as "setear".

## B. Accessibility beyond the checker

### B1. What automatic tools catch

- GOV.UK planted 142 barriers in a page. The best of 13 tools found 40%, axe 29% (2018). Counting the raw data, no tool gave an outright failure for 42 of them. Evidence [R] ([audit](https://alphagov.github.io/accessibility-tool-audit/), [data](https://github.com/alphagov/accessibility-tool-audit))
- Among those missed by all: colour alone, focus not visible, content broken when text grows, targets too small, alert shown too briefly, hint not tied to its field, no suggestion in the error, Escape not closing a dialog, focus not kept in it [R].
- Deque counts 57% of issues *by volume* in its own audits, and automatic findings in only 16 of 50 criteria. Vendor data. Evidence [S] ([Deque](https://www.deque.com/automated-accessibility-coverage-report/))
- axe ships its `target-size` rule **off by default** [R] ([rules](https://github.com/dequelabs/axe-core/blob/develop/doc/rule-descriptions.md)). Turn it on.

A script that acts (presses Tab, zooms, measures) can still catch most of these. Opinion.

### B2. New in WCAG 2.2 (levels A and AA)

The text of each criterion is [R] ([WCAG 2.2](https://www.w3.org/TR/WCAG22/)). The checks are proposals.

| Criterion | Rule for the kit | Check with a browser |
| --- | --- | --- |
| Target size 2.5.8 AA: 24×24 px | 48 px for everything, 56 px for the main button | Measure each control's box at 360 px wide |
| Focus not obscured 2.4.11 AA | Fixed bars never cover the focused control; use `scroll-padding` | Press Tab through; test `elementFromPoint` at the control's centre |
| Dragging 2.5.7 AA | Every drag also has buttons ("Subir", "Bajar") | Complete the task with clicks only |
| Consistent help 3.2.6 A | "Ayuda" in the same order on every screen | Compare its position in the page order |
| Redundant entry 3.3.7 A | Never ask twice in one process | Fill step 1; later fields with the same meaning arrive filled |
| Accessible authentication 3.3.8 AA | Paste and password managers work; no puzzles | Paste into each login field; check `autocomplete` |

### B3. Older people

- Over 65: 43% slower, 55% of tasks done against 75%, 2.4 errors per task against 1.1 (2013). They often missed badly worded or badly placed error messages. Evidence [S] ([NN/g](https://www.nngroup.com/articles/usability-seniors-improvements/))
- Touch target: 9.2 mm is enough for a thumb, evidence [S] ([Parhi 2006](https://dx.doi.org/10.1145/1152215.1152260)). For older people 11.43 mm, with 3.17–12.7 mm between targets, evidence [S] ([Jin 2007, W3C summary](https://www.w3.org/WAI/GL/mobile-a11y-tf/wiki/Summary_of_Research_on_Touch/Pointer_Target_Size)). A phone has roughly 160 px per inch [K], so 48 px ≈ 7.6 mm and 56 px ≈ 8.9 mm. W3C suggests 44 px for important controls [R] ([Understanding](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Make the **whole row** the target: a full-width 56 px row passes easily.
- Text: 14 points was suggested for older readers by a 2001 study [S]. A 2022 review found that they prefer larger text, up to a size where reading gets worse, and that no single size fits all. Evidence [S] ([Hou](https://pmc.ncbi.nlm.nih.gov/articles/PMC9376262/)). Rule, opinion: body 18 px, nothing under 16 px, everything in `rem`, zoom never blocked. A field under 16 px also makes iPhones zoom [K].
- W3C's 2008 review: WCAG covers nearly all older users' needs [S] ([W3C](https://www.w3.org/TR/wai-age-literature/)).

### B4. Low literacy

- Text interfaces were hard for first-time users with low literacy and error-prone even for readers new to them. 90 people, four countries. Numbers may be fine. Evidence [S] ([Medhi](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf))
- Deep menus were harder with less schooling, even without text. 60 people. Evidence [S] ([Medhi](https://www.microsoft.com/en-us/research/?p=164235))

Rule, opinion: flat menu, icon plus word, big numerals, a phone or WhatsApp link to a person on every screen. COGA asks for easy human help at each step [R].

### B5. Behaviour for screen readers and settings

| Topic | Rule | Source | Check |
| --- | --- | --- | --- |
| Headings | One `h1`; levels in order. 71.6% explore by headings | [WebAIM](https://webaim.org/blog/screen-reader-user-survey-10-results/) [S] | Count and order |
| Table | Real `<table>`, `<caption>`, `scope`, numbers to the right | [GOV.UK](https://design-system.service.gov.uk/components/table/) [R] | Roles in the accessibility tree |
| Table on phone | Cards or list under 600 px, same labels in text | Opinion | No sideways scroll at 320 px |
| Notices | `role="status"` for success, `alert` for errors, without moving focus | [WCAG 4.1.3](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html), [APG](https://www.w3.org/WAI/ARIA/apg/patterns/alert/) [R] | The live region exists before; its text changes after |
| Notice time | Do not vanish by themselves (APG). If it has "Deshacer": at least 10 s | APG, [Shopify](https://polaris.shopify.com/components/deprecated/toast) [R] | Still there after 10 s |
| Dialog | Focus enters, stays, Escape closes, focus returns; name from title; focus first on the harmless button if it cannot be undone | [APG](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) [R] | Script with Tab and Escape |
| Form errors | After sending: summary on top that takes the focus, a link to each field, the same words beside it | [GOV.UK](https://design-system.service.gov.uk/patterns/validation/) [R] | Send empty; read `activeElement` |
| Loading | `aria-busy`, text "Cargando pagos…", then the result is announced | WCAG 4.1.3 [R]; wording opinion | Slow the network; read the tree |
| Motion | With `prefers-reduced-motion`, no movement | [WCAG 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html), AAA [R] | Emulate; no running animations |
| Text 200% | Nothing cut or covered; also 320 px wide without sideways scroll, tables exempt | [1.4.4](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html), [1.4.10](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) [R] | Root at 200%; compare `scrollWidth` with `clientWidth` |
| Colour | Each state has a word, plus icon or shape. Carbon asks for three signals | [1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html), [Carbon](https://carbondesignsystem.com/patterns/status-indicator-pattern/) [R] | Remove colour; states still have different text |
| Contrast | Text 4.5:1; borders, icons and focus 3:1 | [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) [R] | axe, plus own check of borders |
| Spoken name | The name includes the visible text; repeated "Editar" adds whose ("Editar pago de Ana") | [2.5.3](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) [R] | Compare name and text; reject duplicates |

A program cannot say whether words are understood. COGA asks for tests with real people [R].

## C. Faster and with fewer mistakes

| Topic | Finding | Strength | Rule |
| --- | --- | --- | --- |
| Following basic form guidance | Improved forms: faster, fewer attempts to send, happier users; n = 65 | Evidence [S] ([Seckler 2014](https://research.google/pubs/designing-usable-web-forms-empirical-evaluation-of-web-form-improvement-guidelines/)) | Build it into the piece |
| When to show errors | **In conflict.** After sending: best in two studies, n = 77 and 90 ([Bargas-Avila 2007](https://edoc-vmtest.ub.unibas.ch/8009/1/iwc19-0330.pdf)) [S]. On leaving the field: 22% fewer errors, 42% less time, n = 22 ([Wroblewski 2009](https://alistapart.com/article/inline-validation-in-web-forms/)) [S]. GOV.UK forbids it on leaving the field, for slow typists [R] | Mixed | First check on sending. After that, clear each error as soon as it is fixed. Never while typing the first time |
| Autofill | About 35% less time, 75% less abandonment | Correlational, US [S] ([Chrome](https://developer.chrome.com/blog/autofill-insights-2024)) | `autocomplete` on name, phone, email, address |
| One column | 15.4 s faster | One vendor study; a counterexample exists [S] ([CXL](https://conversionxl.com/research-study/form-field-usability/)) | One column |
| Fewer fields | Ask only for what is needed; every step adds mistakes | Guidance [R] COGA | Justify each field; fold the optional ones |
| Defaults | No measured study found | Opinion | Today's date, last method used, quantity 1. Do **not** preselect answers to real questions ([GOV.UK](https://design-system.service.gov.uk/components/select/) [R]) |
| Drop-down lists | Some users cannot close them, type in them or see there is more | Reported testing [R] (same page) | Up to 5 options: visible buttons. More: search |
| Keyboard | `inputmode="numeric"`; not `type="number"`, which can change by accident | Guidance [R] ([GOV.UK](https://design-system.service.gov.uk/components/text-input/)) | Same |
| Formatting while typing | Better accuracy and easier checking | Qualitative, cards and phones [S] ([Baymard](https://baymard.com/blog/input-masking-form-field)) | Show "80.000" as typed; keep the cursor in place |
| Accept any format | Ignore spaces, points and "$" | Guidance [R] ([GOV.UK](https://design-system.service.gov.uk/patterns/validation/), COGA) | "$80.000", "80 000" and "80000" are equal. Never read "1.250" as 1,25 |
| Looking over your own data | Visual checking left about 25–28 times more errors than typing it twice, no better than not checking | Evidence, students [S] ([Barchard 2011](https://online210.psych.wisc.edu/wp-content/uploads/PSY-210_Unit_Materials/PSY-210_Unit05_Materials/Barchard_abstract_CHB_2011.pdf)) | A review screen is not enough for money. Show the *consequence* ("Quedará debiendo $ 20.000") and warn on odd values |
| Undo or confirm | No controlled comparison found; experts prefer undo and few confirmations | Expert opinion [S] ([NN/g](https://www.nngroup.com/articles/confirmation-dialog/), [Spool](https://alistapart.com/article/neveruseawarning)) | Easy to recreate: do it, offer "Deshacer". Hard: confirm. WCAG 3.3.4 requires undo, check or review for money and data [R] |
| Double tap | Repeated sending happened in a real service | Reported [R] ([GOV.UK](https://design-system.service.gov.uk/components/button/)) | Ignore the second tap and also reject it on the server |
| Disabled buttons | Poor contrast, confusing | Guidance [R] (same page) | Keep active; say what is missing |
| Visible status | 0.1 s feels instant; over 1 s show work; over 10 s show progress and a way out | Long-standing [S] ([NN/g](https://www.nngroup.com/articles/response-times-3-important-limits/)) | "Guardando…" in the button after 1 s |
| Back and lost work | Back never loses what was typed | Guidance [R] COGA | Type, go back, return: still there |

## D. Limits

- No study here tested business applications with older Colombians.
- Every NN/g figure is [S]. Allowing nngroup.com, gov.uk, w3.org, dian.gov.co, dnp.gov.co and rae.es would settle most open points; read the DIAN guide first.
- Length limits in italics, 18 px, 48/56 px and "usted" by default are proposals.
