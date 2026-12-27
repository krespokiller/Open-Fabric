# How respected products build everyday business screens

Date: 2026-12-27.

## How to read this

The network here blocks most product sites. Every claim is marked:

- **[S]** read at the source: the published text of the design system or standard, from its public repository. The link is the public page.
- **[X]** seen only as a search-engine extract of the page. The page itself was not opened.
- **[M]** my inference from the sources, or general knowledge. No source states it.

Then the kind of evidence: *test* (users observed or measured), *standard*, *guidance* (a team's rule, usually without published data), *product fact*, *opinion*.

No screenshot was viewed, so exact layouts are not confirmed.

## 1. Home of an operations person

**Common pattern**

- Shopify Home is the clearest model. It lists open order tasks, each with a count: capture a payment, fulfil an order, process a return, review high-risk orders, submit dispute evidence. Recent sales sit beside them. [X, product fact] https://help.shopify.com/en/manual/shopify-admin/shopify-home
- Stripe's Home shows analytics and surfaces actions needed, such as unresolved disputes and identity checks. [X, product fact] https://docs.stripe.com/dashboard/basics
- Mercury keeps a task feed. Finished items leave by themselves, and tasks depend on the person's role. [X, product fact] https://support.mercury.com/hc/en-us/articles/28769957843732-Managing-tasks-in-your-Task-Feed
- Airbnb's host "Today" opens on requests and upcoming bookings. A request card shows the possible earnings, the guest's rating, accept and decline, and a 24-hour countdown. [X, product fact] https://www.airbnb.com/resources/hosting-homes/a/reservations-redesigned-765
- Nubank ranked competing alerts so that the most critical one wins when several happen at once. [X, product fact] https://building.nubank.com/building-the-new-mobile-app-header/

**What is left out.** Everything that names no next step. But sellers complained when Square's redesign took away the daily sales and transfer summaries at the top [X, user comments] https://community.squareup.com/t5/Payments-Troubleshooting/New-Dashboard-Interface-Navigation-Pain/m-p/800512. So keep the one or two figures people check every day.

**For the kit [M]**

- Order: work waiting; then at most two daily figures; then recent movement.
- A waiting item reads verb, object, count, and the reason it is urgent: "Aprobar 3 pagos. El primero vence hoy". The whole line opens the list already filtered.
- At zero, the line disappears. If all are zero, one sentence: "No hay nada pendiente".
- No greeting, no four equal metric tiles.

## 2. Lists

**The row**

- Clicking an item should open its detail page. [S, guidance] https://polaris-react.shopify.com/components/tables/index-table
- In Uber's Base, when a list item is clickable its entire surface becomes the tap target. [S, product fact] https://baseweb.design/components/list/
- The first column should be a name people recognise, not a generated code. Column order follows importance; related columns are adjacent. [X, guidance] https://www.nngroup.com/articles/data-tables/
- GitHub: minimise the number of columns; one piece of data per column; avoid wrapping and truncation; right-align numbers with tabular figures. [S, guidance] https://primer.style/components/data-table
- No source gives a maximum number of columns. Shopify's own sample product list has six labelled columns (product, price, status, inventory, type, vendor). [S, product fact] https://polaris-react.shopify.com/patterns/resource-index-layout. My ceiling for the kit is five on desktop. [M]
- On a phone [M]: a row, not a squeezed table. Name on the left, amount on the right, one quiet second line, and the exception if there is one.

**Status: badge or text**

- IBM Carbon: avoid status indicators when no user action is required or when the status is not significant; use plain text. More than five or six indicators can overwhelm. [S, guidance] https://carbondesignsystem.com/patterns/status-indicator-pattern/
- UK Ministry of Justice: a badge loses its value when used a lot. [S, guidance] https://design-patterns.service.justice.gov.uk/components/badge/
- GOV.UK: sometimes one status is enough, because an item without a tag is understood to be in the other state. Start with the fewest statuses. Use adjectives, not verbs. [S, guidance] https://design-system.service.gov.uk/components/tag/
- Same page: several teams saw users click dark filled tags, taking them for buttons, so the design moved to a light background with dark text. [S, *test*, numbers not given]
- Shopify asks for one word, two for a complex state, in the past participle ("refunded"). [S, guidance] https://polaris-react.shopify.com/components/feedback-indicators/badge
- **Disagreement:** Shopify's sample puts a green "Active" badge on every active row. The owner's rule (badges for exceptions only) agrees with IBM and the Ministry of Justice instead.

**Filters, search, length**

- Filters and sorting sit above the list. Saved views work as tabs (All, Active, Draft). [S, product fact] https://polaris-react.shopify.com/components/selection-and-input/index-filters
- Offer only needed filters; show those applied, each removable. A usability test found users do not always see that they can filter, and some try the column headings. [S, *test*] https://design-patterns.service.justice.gov.uk/components/filter/
- No filters when there are few items. [S, guidance] https://design-patterns.service.justice.gov.uk/patterns/filter-a-list/
- Paginate above 50 items. [S, guidance] Shopify index table, above.

**Empty and loading**

- Empty: distinguish "never used", "nothing right now", "no results" and "it failed". One primary action at most. [S, guidance] https://primer.style/ui-patterns/empty-states and https://carbondesignsystem.com/patterns/empty-states-pattern/
- Under 1 second, show no loading state: the flash makes the product feel slower. From 1 to 3 seconds, an indeterminate one. From 3 to 10, show progress if possible. Above 10, move it to the background. [S, guidance] https://primer.style/ui-patterns/loading
- A skeleton copies the final layout. Text that never changes, such as the title, is shown for real. [S, guidance] https://polaris-react.shopify.com/components/feedback-indicators/skeleton-page. Buttons and fields do not need skeletons. [S, guidance] https://carbondesignsystem.com/patterns/loading-pattern/

## 3. Detail of one thing

- Shopify: two thirds for what defines the thing, one third for status, metadata and summaries; a single column on a phone; content in order of importance; actions in the page header; ordinary object actions (duplicate, archive, delete) last. [S, guidance] https://polaris-react.shopify.com/patterns/resource-details-layout
- No more than two filled buttons in a card. [S, guidance] https://polaris-react.shopify.com/patterns/common-actions/best-practices. GOV.UK: avoid more than one main button per page. [S, guidance] https://design-system.service.gov.uk/components/button/
- Stripe puts Refund at the top right of the payment page, and the refund's reference inside a Timeline entry. [X, product fact] https://docs.stripe.com/refunds
- History entries carry a short title, date and who or what did it; newest first. If the time is unknown, do not invent 00:00. [S, guidance] https://design-patterns.service.justice.gov.uk/components/timeline/
- Data pairs go in a plain list of label and value. A bordered card is not for a small amount of information. [S, guidance] https://design-system.service.gov.uk/components/summary-list/

**For the kit [M]:** name; amount or key fact; state in a sentence ("Vence hoy. Faltan $ 12.000"); the one action; data; history. On a phone, the action stays reachable at the bottom.

## 4. Moving money and other serious actions

**The standard.** WCAG 2.2 criterion 3.3.4 asks that legal and financial submissions be reversible, checked, or confirmed. [S, *standard*] https://www.w3.org/WAI/WCAG22/Understanding/error-prevention-legal-financial-data.html

**Steps**

- Wise: recipient, way to pay with the fee and arrival time of each, check, send. [X, product fact] https://wise.com/help/articles/2977959/how-do-i-send-money
- Mercury: method; amount, source account and date; optional details; review; then a button that says "Send Payment" or "Schedule Payment". [X, product fact] https://support.mercury.com/hc/en-us/articles/30231584548756-Sending-domestic-payments
- Pix, by its rules: the payer's bank shows the payment and recipient data and asks for confirmation. [X, *standard*] https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/versoes_futuras/III_ManualdeFluxosdoProcessodeEfetivacaodoPix-versao2-2.pdf
- Mercado Pago: destination, amount, check the holder's name, authenticate, receipt. [X, product fact, partly from press] https://www.mercadopago.com.mx/blog/como-hacer-una-transferencia-bancaria

The shared shape is three moments: enter, review, result.

**Review**

- One page just before sending. The title says what to do, the page makes clear that nothing is done yet, each section has its own "Change", and returning keeps the data. The button names the action. GOV.UK says it raises confidence and cuts errors. [S, guidance; linked case study not read] https://design-system.service.gov.uk/patterns/check-answers/

**Amount**

- Do not use a number input: people change the value by accident when scrolling, and wrong input gets no feedback. Use text with a numeric keypad. Accept a pasted symbol. [S, *test* described in a linked post] https://design-system.service.gov.uk/components/text-input/

**Undo or confirm**

- Carbon's three levels: easy to undo, act at once; cannot be undone, confirm and say what will happen; very costly, also type the name. [S, guidance] https://carbondesignsystem.com/patterns/common-actions/
- Repeated confirmations train people to click without reading; buttons should name each outcome, never Yes/No; provide undo as well. [X, guidance] https://www.nngroup.com/articles/confirmation-dialog/. I found no controlled experiment behind the habit claim.
- Red buttons only for serious, hard-to-undo actions; the first click uses a normal button, the last one the red. [S, guidance] GOV.UK button, above.
- Money already sent cannot be undone. So money: review page. Archiving, assigning, marking as paid by mistake: act and offer undo. [M]

**After**

- The result page must give a reference, what happens next and when, and a way to keep a record. [S, guidance] https://design-system.service.gov.uk/patterns/confirmation-pages/. The Back button must not repeat the payment. [S, guidance] https://design-system.service.gov.uk/patterns/question-pages/
- Small actions: a message of three words at most, noun plus verb ("Product updated"). With an action such as Undo it stays at least 10 seconds, and the same action exists elsewhere. Never errors. [S, guidance] https://polaris-react.shopify.com/components/deprecated/toast

## 5. Forms

- **One column.** In Baymard's testing, single-column forms gave fewer skipped fields, misread fields and errors. Two or three inputs on a line are fine when they are one thing. [X, *test*] https://baymard.com/blog/avoid-multi-column-forms
- **Labels above, always visible.** Placeholders never replace the label, a hint or an example. [S, guidance] GOV.UK text input. Eye tracking measured about 50 ms from label to field when above and 500 ms when left-aligned beside it; small, old study, and a later one favoured right-aligned labels in multi-column forms. [X, *test*] https://www.uxmatters.com/mt/archives/2006/07/label-placement-in-forms.php
- **Help.** One short sentence, no link, no full stop, only if most people need it. [S, guidance] GOV.UK question pages.
- **Required or optional.** GOV.UK marks only "(optional)" and bans asterisks. [S, guidance] Baymard saw 32% of participants miss a required field when only the optional ones were marked, and wants both marked; short forms suffer much less. [X, *test*] https://baymard.com/blog/required-optional-form-fields. For the kit: remove optional fields first, then mark "(opcional)" in words; mark both in long mixed forms. [M]
- **Errors.** GOV.UK: not when leaving a field; wait for the button. [S, guidance] https://design-system.service.gov.uk/patterns/validation/. Baymard: on leaving the field, never before, and the message must vanish the moment it is fixed. [X, *test*] https://baymard.com/blog/inline-form-validation. A 2009 test with 22 people found 22% more success with the best inline version, and worse results when it judged while typing. [X, *test*, small] https://alistapart.com/article/inline-validation-in-web-forms/. All agree: never while typing. For the kit: on pressing the button, then clear live. [M]
- **Error text.** Say how to fix it. No "sorry", "valid" or "invalid". Keep everything typed. GOV.UK tested this style in live services: users understood and recovered. [S, *test*] https://design-system.service.gov.uk/components/error-message/
- **Selects are a last resort:** research saw people struggle with them. Use radios for few options. Do not preselect answers that matter; settings may be preselected. [S, *test*] https://design-system.service.gov.uk/components/select/
- **Defaults** when nearly certain, such as today's date. [S, guidance] https://carbondesignsystem.com/patterns/forms-pattern/
- **Save button.** GitHub: never disabled or hidden, even if the form is invalid. [S, guidance] https://primer.style/ui-patterns/saving. Carbon disagrees for short forms, but disables it after pressing to avoid duplicates. [S, guidance]
- **One question or several.** GOV.UK starts with one per page and accepts grouping for internal staff who repeat tasks. [S, guidance] For staff, group related fields on one short page. [M]

## 6. Navigation

- Phone bottom bar: three to five destinations with icon and label. [S, guidance] Material https://github.com/material-components/material-components-android/blob/master/docs/components/BottomNavigation.md. Uber Base says the same; extra pages go to an overflow. [S] https://baseweb.design/components/bottom-navigation/
- Hidden menus cost use. In NN/g's study (179 people, 6 sites), hidden navigation was used in 57% of phone cases against 86% for partly visible, and 27% against 48 to 50% on desktop. [X, *test*, 2016] https://www.nngroup.com/articles/hamburger-menus/.
- Navigation is not a site map: only top-level sections. [S, guidance] https://design-system.service.gov.uk/patterns/navigate-a-service/
- Desktop: side list for several sections, top bar for two to four. [M] Linear dimmed its sidebar because it stayed prominent after people had arrived. [X, product fact] https://linear.app/now/behind-the-latest-design-refresh
- Counts may appear in navigation, for unread or waiting work only, with hidden text saying what is counted. [S, guidance] https://design-patterns.service.justice.gov.uk/components/notification-badge/. Shopify forbids badges there. [S]
- A command menu is an extra, never the only path. I found no evidence on its value here. [M]

## 7. Look

**Numbers read at source**

| | Shopify admin | GOV.UK |
| --- | --- | --- |
| Body text | 13px (12 small, 14 large) | 19px (16 small) |
| Headings | 14, 20, 24px in ordinary use | 21 to 27px on phones |
| Rhythm | 4px grid, line heights included | 5px steps |
| Padding | card 16px, table cell 6px, card gap 16px | 15 to 20px usual |
| Line length | not given | about 75 characters |

Sources: https://github.com/Shopify/polaris/tree/main/polaris-tokens/src and https://design-system.service.gov.uk/styles/type-scale/ [S]. Shopify's 13px serves a dense desktop. On phones use 16px body. [M] GitHub pads content 16px up to large screens. [S] https://primer.style/foundations/layout

- **Targets.** 24 by 24 CSS pixels minimum (AA); 44 by 44 enhanced (AAA). [S, *standard*] https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- **Figures.** Tabular digits for every currency amount; never monospace for alignment. [S, guidance] https://polaris-react.shopify.com/design/typography/using-type
- **Colour.** One meaning per colour, never alone. Fills only on small surfaces. [S, guidance] https://polaris-react.shopify.com/design/colors/using-color. No source gives a maximum; I propose neutrals, one action colour, one alarm colour. [M]
- **Boxes and lines.** Shopify reserves dividers for tables, and avoids putting a table in a card when it is the card's only content. [S, guidance] https://polaris-react.shopify.com/design/layout/spacial-organization. Linear found separators had multiplied without reason and softened them; it also cut icons, their size and their coloured backgrounds. [X]

**What makes a screen look machine-made.** All opinion; no study was found. Sources: Anthropic's design guidance https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md [S], Refero https://github.com/referodesign/refero_skill [S], Pixelslop https://www.npmjs.com/package/pixelslop [S]. Beyond the owner's list, they name:

- everything cut into identical rounded cards with one radius and one soft shadow, and cards inside cards;
- a small label in capitals above every heading;
- a big number with a small label and supporting figures, by default;
- a subtitle that repeats the title;
- the same gap everywhere, so nothing groups;
- several buttons of equal weight;
- indigo or violet by default, gradients, and the newer cream with serif and terracotta;
- emoji as icons.

Also: data joined with middle dots, arrows after button text, monospace for small labels, a dialog for each task, and an icon above each heading.

**What designers do instead.** Remove a box and see if anything is lost; delete 30% of the words and see if it improves [S, Refero]; aim for a school-level reading age and start with the verb [S] https://polaris-react.shopify.com/content/fundamentals; keep one name for an action from button to message [S, Anthropic]; group by unequal space: small inside a group, large between groups [M].

**Spanish.** Short English strings can double or triple when translated (IBM figures, up to 10 characters: 200 to 300%). [S] https://www.w3.org/International/articles/article-text-size. Let labels wrap, and test with long Spanish text.

## Gaps

- Nothing usable was found on Mercado Libre's Andes system or its seller panel from first-party pages.
- Baymard studies shoppers and GOV.UK studies citizens. Neither studies staff who repeat a task all day.
- Most guidance here has no published numbers.
