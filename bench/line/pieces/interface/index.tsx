'use client';
// The interface pieces of the workshop. README.md says what each one is for; Sample.tsx shows them together.
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/spotlight/styles.css';
import '@fontsource-variable/figtree';
import '@fontsource-variable/bricolage-grotesque';
import './interface.css';
import { ActionIcon, Alert, Anchor, Box, Button, Drawer, Group, Loader, MantineProvider, NumberInput, Paper, PasswordInput, Radio, Select, SimpleGrid, Skeleton, Stack, Table, Text, Textarea, TextInput, Timeline, Title, Tooltip, Badge, useMantineColorScheme } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals, ModalsProvider } from '@mantine/modals';
import { notifications, Notifications } from '@mantine/notifications';
import { Spotlight, spotlight } from '@mantine/spotlight';
import { IconArrowLeft, IconChevronRight, IconCircleCheck, IconDots, IconLogout, IconMoon, IconSearch, IconSun } from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, isValidElement, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { LOOK, themeOf, type Look } from './theme';

export { LOOK, type Look } from './theme';

const Place = createContext({ lang: 'es-CO', zone: 'America/Bogota', home: 'COP' });
const say = (lang: string, es: string, en: string) => (lang.startsWith('es') ? es : en);

/** Wraps the whole application, once, in app/layout.tsx. currency is the one of every day: it is written "$ 85.000", and the others with their code, "85 USD". letters="large" when many of the people are old or have little practice. */
export function Interface({ look = LOOK, lang = 'es-CO', zone = 'America/Bogota', currency = 'COP', letters, children }: { look?: Look; lang?: string; zone?: string; currency?: string; letters?: 'large'; children: ReactNode }) {
  const theme = useMemo(() => themeOf(look), [look]), place = useMemo(() => ({ lang, zone, home: currency }), [lang, zone, currency]);
  useEffect(() => { document.documentElement.style.fontSize = letters === 'large' ? '112.5%' : ''; }, [letters]);
  return (
    <MantineProvider theme={theme} defaultColorScheme="light" cssVariablesResolver={() => ({ variables: {}, light: { '--of-paper': look.paper.light, '--mantine-color-dimmed': '#5b625e', '--mantine-color-error': '#b3261e' }, dark: { '--of-paper': look.paper.dark, '--mantine-color-dimmed': '#a3aaa6' } })}>
      <Place.Provider value={place}><ModalsProvider><Notifications position="top-right" limit={3} />{children}</ModalsProvider></Place.Provider>
    </MantineProvider>
  );
}

// ---------------------------------------------------------------- the frame

export type Item = { href: string; label: string; icon: ComponentType<{ size?: number; stroke?: number }>; count?: number; short?: string };
export type Nav = { label?: string; items: Item[] }[];

/** main: the hrefs of the four things that this person does most. They are the bar of the phone. short is the name of one word that a place has there. */
export function Shell({ brand, person, nav, main, onLeave, children }: { brand: string; person: { name: string; role?: string }; nav: Nav; main: string[]; onLeave: () => void; children: ReactNode }) {
  const path = usePathname(), router = useRouter(), { lang } = useContext(Place), [more, setMore] = useState(false);
  const all = nav.flatMap((g) => g.items), here = [...all].sort((a, b) => b.href.length - a.href.length).find((i) => path === i.href || (i.href !== '/' && path.startsWith(`${i.href}/`)))?.href;
  const { toggleColorScheme } = useMantineColorScheme();
  const quick = main.map((h) => all.find((i) => i.href === h)).filter((i): i is Item => Boolean(i)).slice(0, 4);
  const Row = ({ i }: { i: Item }) => <Link className="of-link" href={i.href} aria-current={i.href === here ? 'page' : undefined} onClick={() => setMore(false)}><i.icon size={19} stroke={1.7} /><span>{i.label}</span>{i.count ? <span className="of-count">{i.count}</span> : null}</Link>;
  const list = nav.map((g, n) => <Box key={n}>{g.label ? <div className="of-group">{g.label}</div> : null}{g.items.map((i) => <Row key={i.href} i={i} />)}</Box>);
  const foot = (
    <Group justify="space-between" wrap="nowrap" pt="md" px="xs">
      <Box style={{ minWidth: 0 }}><Text size="sm" fw={600} truncate>{person.name}</Text>{person.role ? <Text size="xs" c="dimmed" truncate>{person.role}</Text> : null}</Box>
      <Group gap={4} wrap="nowrap">
        <ActionIcon variant="subtle" color="gray" size="lg" onClick={() => toggleColorScheme()} aria-label={say(lang, 'Cambiar entre claro y oscuro', 'Light or dark')}><Box component="span" darkHidden lh={0}><IconMoon size={18} /></Box><Box component="span" lightHidden lh={0}><IconSun size={18} /></Box></ActionIcon>
        <Tooltip label={say(lang, 'Salir', 'Sign out')}><ActionIcon variant="subtle" color="gray" size="lg" onClick={onLeave} aria-label={say(lang, 'Salir', 'Sign out')}><IconLogout size={18} /></ActionIcon></Tooltip>
      </Group>
    </Group>
  );
  const few = all.length <= 5;
  const above = <header className="of-above"><Link className="of-brand" href="/">{brand}</Link><nav aria-label={say(lang, 'Menú', 'Menu')}>{all.map((i) => <Link key={i.href} href={i.href} aria-current={i.href === here ? 'page' : undefined}>{i.label}{i.count ? <span className="of-count">{i.count}</span> : null}</Link>)}</nav>{foot}</header>;
  return (
    <div className="of-shell" data-few={few || undefined}>
      <a className="of-skip" href="#of-main">{say(lang, 'Ir al contenido', 'Skip to content')}</a>
      {few ? above : <aside className="of-side">
        <Link className="of-brand" href="/">{brand}</Link>
        <Button variant="default" size="sm" justify="space-between" fw={400} c="dimmed" mb={6} styles={{ label: { flex: 1 } }} leftSection={<IconSearch size={16} />} rightSection={<Text size="xs">Ctrl K</Text>} onClick={spotlight.open}>{say(lang, 'Ir a…', 'Go to…')}</Button>
        <nav aria-label={say(lang, 'Menú', 'Menu')}>{list}</nav>
        <div className="of-foot">{foot}</div>
      </aside>}
      <header className="of-top"><Link className="of-brand" href="/">{brand}</Link><ActionIcon variant="subtle" color="gray" size={44} onClick={spotlight.open} aria-label={say(lang, 'Buscar', 'Search')}><IconSearch size={21} /></ActionIcon></header>
      <main className="of-main" id="of-main" tabIndex={-1}>{children}</main>
      <nav className="of-bar" aria-label={say(lang, 'Lo más usado', 'Most used')}>
        {quick.map((i) => <Link key={i.href} className="of-tab" href={i.href} aria-current={i.href === here ? 'page' : undefined}><i.icon size={22} stroke={1.7} /><span>{i.short ?? i.label}</span>{i.count ? <span className="of-count">{i.count}</span> : null}</Link>)}
        <button type="button" className="of-tab" onClick={() => setMore(true)}><IconDots size={22} stroke={1.7} /><span>{say(lang, 'Más', 'More')}</span></button>
      </nav>
      <Drawer opened={more} onClose={() => setMore(false)} position="bottom" size="85%" title={brand} closeButtonProps={{ 'aria-label': say(lang, 'Cerrar', 'Close') }}>{list}{foot}</Drawer>
      <Spotlight shortcut={['mod + K']} nothingFound={say(lang, 'No hay nada con ese nombre', 'Nothing found')} searchProps={{ leftSection: <IconSearch size={18} />, placeholder: say(lang, 'Buscar', 'Search'), 'aria-label': say(lang, 'Buscar', 'Search') }}
        actions={all.map((i) => ({ id: i.href, label: i.label, leftSection: <i.icon size={20} stroke={1.7} />, onClick: () => router.push(i.href) }))} />
    </div>
  );
}

export function Page({ title, lead, actions, back, children }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; children: ReactNode }) {
  return (
    <Stack gap="lg">
      <div>
        {back ? <Anchor component={Link} href={back.href} size="sm" c="dimmed" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minHeight: '2.75rem' }}><IconArrowLeft size={15} />{back.label}</Anchor> : null}
        <Group justify="space-between" align="flex-end" gap="md"><div><Title order={1}>{title}</Title>{lead ? <Text c="dimmed" mt={4}>{lead}</Text> : null}</div>{actions ? <Group gap="xs">{actions}</Group> : null}</Group>
      </div>
      {children}
    </Stack>
  );
}

export function Section({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return <section><Group justify="space-between" mb="sm"><Title order={2}>{title}</Title>{actions}</Group>{children}</section>;
}

// ---------------------------------------------------------------- money and time

const text = (amount: string | bigint | number, decimals: number, lang: string) => {
  const n = BigInt(amount), digits = (n < 0n ? -n : n).toString().padStart(decimals + 1, '0');
  const whole = BigInt(digits.slice(0, digits.length - decimals)).toLocaleString(lang), cents = decimals ? digits.slice(-decimals) : '';
  return { negative: n < 0n, value: whole + (/[1-9]/.test(cents) ? (lang.startsWith('en') ? '.' : ',') + cents : '') };
};

/** amount: whole, in the smallest unit of the currency. direction paints it and puts its sign: money that comes in or goes out. */
export function Money({ amount, currency, decimals = 2, direction, size, fw = 600 }: { amount: string | bigint | number; currency?: string; decimals?: number; direction?: 'in' | 'out'; size?: string; fw?: number }) {
  const { lang, home } = useContext(Place), { negative, value } = text(amount, decimals, lang), minus = negative || direction === 'out';
  return <Text component="span" className="of-figures" size={size} inherit={!size} fw={fw} data-out={minus || undefined} data-in={(!minus && direction === 'in') || undefined}>{minus ? '−' : direction === 'in' ? '+' : ''}{currency && currency === home ? '$\u00a0' : ''}{value}{currency && currency !== home ? <span className="of-currency">{currency}</span> : null}</Text>;
}

/** Gives the smallest unit as text, or '' while there is nothing. */
export function MoneyField({ label, currency, decimals = 2, value, onChange, ...rest }: { label: string; currency?: string; decimals?: number; value: string; onChange: (minor: string) => void; description?: ReactNode; error?: ReactNode; autoFocus?: boolean; required?: boolean }) {
  const { lang } = useContext(Place), point = lang.startsWith('en') ? '.' : ',';
  const [typed, setTyped] = useState<string>(() => (value ? plain(value, decimals) : '')), last = useRef(value);
  useEffect(() => { if (value !== last.current) { last.current = value; setTyped(value ? plain(value, decimals) : ''); } }, [value, decimals]);
  return <NumberInput {...rest} label={label} value={typed} valueIsNumericString hideControls allowNegative={false} decimalScale={decimals} decimalSeparator={point} thousandSeparator={point === ',' ? '.' : ','} inputMode="decimal" rightSection={currency ? <Text size="sm" c="dimmed" pr="md">{currency}</Text> : null} rightSectionWidth={64} styles={{ input: { fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: '1.25rem' } }}
    onChange={(v) => { const s = String(v); setTyped(s); const [a, b = ''] = s.split('.'); const minor = s === '' ? '' : BigInt(`${a || '0'}${b.padEnd(decimals, '0').slice(0, decimals)}`).toString(); last.current = minor; onChange(minor); }} />;
}
const plain = (minor: string, d: number) => { const s = minor.padStart(d + 1, '0'); return d ? `${s.slice(0, -d)}.${s.slice(-d)}`.replace(/\.?0+$/, (z) => (z.startsWith('.') ? '' : z)) : s; };

/** A moment, in the hour of the business: "hoy, 3:20 p. m.", "ayer, 9:05 a. m.", "24 dic". It does not change while one looks at it. day: only the day. */
export function When({ at, day }: { at: string | number | Date; day?: boolean }) {
  const { lang, zone } = useContext(Place), d = new Date(at), name = (x: Date) => x.toLocaleDateString('en-CA', { timeZone: zone }), now = new Date();
  const ago = Math.round((Date.parse(name(now)) - Date.parse(name(d))) / 86400000), hour = d.toLocaleTimeString(lang, { timeZone: zone, hour: 'numeric', minute: '2-digit' });
  const date = d.toLocaleDateString(lang, { timeZone: zone, day: 'numeric', month: 'short', year: name(now).slice(0, 4) !== name(d).slice(0, 4) ? 'numeric' : undefined }).replace(/ de /g, ' ').replace('.', '');
  const near = ago >= -1 && ago <= 1 ? new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-ago, 'day') : null;
  return <time dateTime={d.toISOString()} title={`${date}, ${hour}`} suppressHydrationWarning>{near ? (day ? near : `${near}, ${hour}`) : date}</time>;
}

// ---------------------------------------------------------------- to choose, to list, to see

export type Choice = { value: string; label: string; hint?: string };

/** find gives the ones that match what is written, and some to begin with when nothing is. */
export function Pick({ label, find, value, onChange, ...rest }: { label: string; find: (words: string) => Promise<Choice[]>; value: Choice | null; onChange: (c: Choice | null) => void; description?: ReactNode; error?: ReactNode; placeholder?: string; autoFocus?: boolean; required?: boolean }) {
  const { lang } = useContext(Place), [words, setWords] = useState(''), [wait] = useDebouncedValue(words, 200), [found, setFound] = useState<Choice[]>([]), [busy, setBusy] = useState(false), search = useRef(find);
  search.current = find;
  useEffect(() => { let off = false; setBusy(true); search.current(wait === value?.label ? '' : wait).then((x) => { if (!off) setFound(x); }).catch(() => { if (!off) setFound([]); }).finally(() => { if (!off) setBusy(false); }); return () => { off = true; }; }, [wait, value?.label]);
  const seen = value && !found.some((f) => f.value === value.value) ? [value, ...found] : found;
  return <Select {...rest} label={label} placeholder={rest.placeholder ?? `${say(lang, 'Buscar', 'Search')} ${label.replace(/[¿?]/g, '').toLowerCase()}`} searchable clearable openOnFocus={false} clearButtonProps={{ 'aria-label': say(lang, 'Quitar', 'Clear') }} data={seen} value={value?.value ?? null} searchValue={words} onSearchChange={setWords} filter={({ options }) => options} nothingFoundMessage={busy ? say(lang, 'Buscando…', 'Searching…') : say(lang, 'No aparece con ese nombre', 'Nothing found')} rightSection={busy ? <Loader size={16} /> : undefined} maxDropdownHeight={320}
    onChange={(v) => onChange(seen.find((c) => c.value === v) ?? null)} renderOption={({ option }) => { const c = seen.find((x) => x.value === option.value); return <div><Text size="sm" fw={550}>{option.label}</Text>{c?.hint ? <Text size="xs" c="dimmed">{c.hint}</Text> : null}</div>; }} />;
}

// A button already says what it does: on a phone the name of its column is not put before it ("Editar Editar").
const presses = (cell: ReactNode): boolean => isValidElement<{ onClick?: unknown; children?: ReactNode }>(cell) && (cell.type === Button || !!cell.props.onClick || [cell.props.children].flat().some((x) => presses(x as ReactNode)));

/** The first column is the name of the row, and the whole row opens it. right: a figure; on a phone it takes its name with it. side: goes to the right on a phone. hidden: only on a wide screen. Four columns are plenty. */
export type Column<T> = { label: string; cell: (row: T) => ReactNode; right?: boolean; side?: boolean; hidden?: boolean };
/** rows is null while they come: the same rows are drawn in grey, so nothing jumps when they arrive. */
export function Records<T>({ rows, columns, id, open, empty, more, label }: { rows: T[] | null; columns: Column<T>[]; id: (row: T) => string; open?: (row: T) => string; empty: ReactNode; more?: () => void; label: string }) {
  const { lang } = useContext(Place), wait = rows === null, seen: (T | null)[] = rows ?? [null, null, null, null, null];
  if (rows && !rows.length) return <>{empty}</>;
  const [first, ...others] = columns, grey = (n: number, w: string) => <Skeleton height={12} width={w} my={5} key={n} />;
  return (
    <div aria-busy={wait || undefined}>
      {wait ? <span role="status" className="of-hear">{say(lang, 'Cargando', 'Loading')}</span> : null}
      <div className="of-table"><Table.ScrollContainer minWidth={560}><Table verticalSpacing="sm" horizontalSpacing={0} aria-label={label}>
        <Table.Thead><Table.Tr>{columns.map((c) => <Table.Th key={c.label} ta={c.right ? 'right' : undefined} fw={500} fz="sm" c="dimmed">{c.label}</Table.Th>)}</Table.Tr></Table.Thead>
        <Table.Tbody>{seen.map((r, k) => <Table.Tr key={r ? id(r) : k} className={r && open ? 'of-row' : undefined}>{columns.map((c, n) => <Table.Td key={c.label} ta={c.right ? 'right' : undefined}>{!r ? grey(n, n ? '45%' : '70%') : n === 0 && open ? <Link className="of-open" href={open(r)}>{c.cell(r)}</Link> : c.cell(r)}</Table.Td>)}</Table.Tr>)}</Table.Tbody>
      </Table></Table.ScrollContainer></div>
      <div className="of-cards" role="list" aria-label={label}>{seen.map((r, k) => {
        if (!r) return <div key={k} className="of-card">{grey(0, '60%')}{grey(1, '35%')}</div>;
        const inside = <Group justify="space-between" wrap="nowrap" align="flex-start"><div style={{ minWidth: 0 }}><Text component="div" fw={600}>{first.cell(r)}</Text>{others.filter((c) => !c.side && !c.hidden).map((c) => <Text key={c.label} component="div" size="sm" c="dimmed">{c.right && !presses(c.cell(r)) ? `${c.label} ` : null}{c.cell(r)}</Text>)}</div><Stack gap={2} align="flex-end" style={{ flexShrink: 0 }}>{others.filter((c) => c.side).map((c) => <div key={c.label}>{c.cell(r)}</div>)}</Stack></Group>;
        return <div key={id(r)} role="listitem">{open ? <Link className="of-card" href={open(r)}>{inside}</Link> : <div className="of-card">{inside}</div>}</div>;
      })}</div>
      {more ? <Group justify="center" p="sm"><Button variant="subtle" onClick={more}>{say(lang, 'Ver más', 'More')}</Button></Group> : null}
    </div>
  );
}

/** In which state something is, in words. Painted only if it is wrong, or if it waits for somebody to do something: if every row has a colour, none is seen. */
export function State({ wrong, waits, children }: { wrong?: boolean; waits?: boolean; children: ReactNode }) {
  return wrong || waits ? <Badge color={wrong ? 'red' : 'yellow'} variant="light" size="lg" tt="none" fw={600} className={wrong ? 'of-wrong' : 'of-waits'}>{children}</Badge> : <Text component="span" inherit>{children}</Text>;
}

/** Above a list: the words that are searched, in the whole width, and in which state, all in sight. all is what is seen on entering: what is still open, not only the first state. children: another filter, beside the search. */
export function Find({ words, onWords, hint, states, state, onState, children }: { children?: ReactNode; words?: string; onWords?: (words: string) => void; hint?: string; states?: { value: string; label: string; count?: number }[]; state?: string; onState?: (state: string) => void }) {
  const { lang } = useContext(Place), name = hint ?? say(lang, 'Buscar por nombre', 'Search by name');
  return <div className="of-find"><div className="of-search">{onWords ? <TextInput type="search" value={words ?? ''} onChange={(e) => onWords(e.currentTarget.value)} placeholder={name} aria-label={name} leftSection={<IconSearch size={18} aria-hidden />} /> : null}{children}</div>
    {states?.length ? <div className="of-states" role="group" aria-label={say(lang, 'Estado', 'State')}>{states.map((s) => <button key={s.value} type="button" aria-pressed={s.value === state} onClick={() => onState?.(s.value)}>{s.label}{s.count ? <span>{s.count}</span> : null}</button>)}</div> : null}</div>;
}

/** What waits for this person. Each one opens where it is done. */
export function Waiting({ items, calm }: { items: { label: string; count: number; href: string; hint?: string }[]; calm?: string }) {
  const { lang } = useContext(Place), left = items.filter((i) => i.count > 0);
  if (!left.length) return <Group gap="sm"><IconCircleCheck size={22} color="var(--mantine-color-teal-7)" /><Text>{calm ?? say(lang, 'No hay nada pendiente', 'Nothing is waiting')}</Text></Group>;
  return <div className="of-lines">{left.map((i) => <Link key={i.href + i.label} className="of-card" href={i.href}><Group wrap="nowrap"><Text className="of-figures" fz={26} fw={700} lh={1} miw={40}>{i.count}</Text><div style={{ flex: 1 }}><Text fw={600}>{i.label}</Text>{i.hint ? <Text size="sm" c="dimmed">{i.hint}</Text> : null}</div><IconChevronRight size={18} aria-hidden /></Group></Link>)}</div>;
}

/** A page that only leads to others, such as the one of who runs the place: in groups named by what they are for, and each one says what is done there. What waits goes first, with Waiting. */
export function Places({ groups }: { groups: { label: string; items: { label: string; href: string; hint?: string }[] }[] }) {
  return <div className="of-places">{groups.filter((g) => g.items.length).map((g) => <section key={g.label}><Title order={2} fz="lg" mb={4}>{g.label}</Title><div className="of-lines">{g.items.map((i) => <Link key={i.href} className="of-card" href={i.href}><Group wrap="nowrap" justify="space-between"><div style={{ minWidth: 0 }}><Text fw={600}>{i.label}</Text>{i.hint ? <Text size="sm" c="dimmed">{i.hint}</Text> : null}</div><IconChevronRight size={18} style={{ flexShrink: 0 }} aria-hidden /></Group></Link>)}</div></section>)}</div>;
}

export function Figures({ items }: { items: { label: string; value: ReactNode; hint?: ReactNode }[] }) {
  return <SimpleGrid cols={{ base: 2, md: Math.min(items.length, 4) }} spacing="md">{items.map((i) => <div key={i.label}><Text size="sm" c="dimmed">{i.label}</Text><Text component="div" fz={{ base: 20, sm: 26 }} fw={650} lh={1.25} mt={4} style={{ letterSpacing: '-.015em' }}>{i.value}</Text>{i.hint ? <Text component="div" size="sm" c="dimmed" mt={2}>{i.hint}</Text> : null}</div>)}</SimpleGrid>;
}

/** The last thing goes first. Give them in the order in which they happened. */
export function Story({ steps }: { steps: { title: ReactNode; at?: string; who?: string; note?: ReactNode }[] }) {
  return <Timeline active={-1} bulletSize={14} lineWidth={2}>{[...steps].reverse().map((s, n) => <Timeline.Item key={n} title={s.title}><Text size="sm" c="dimmed">{s.who}{s.who && s.at ? ', ' : null}{s.at ? <When at={s.at} /> : null}</Text>{s.note ? <Text size="sm">{s.note}</Text> : null}</Timeline.Item>)}</Timeline>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <Stack align="flex-start" gap={4} py="xl"><Text fw={600} fz="lg">{title}</Text>{children ? <Text c="dimmed" maw={420}>{children}</Text> : null}{action ? <Box mt="sm">{action}</Box> : null}</Stack>;
}

/** One of a few: all of them in sight. For more than six, or for people and things, use Pick. */
export function Choose({ label, options, value, onChange, error }: { label: string; options: Choice[]; value: string | null; onChange: (value: string) => void; error?: ReactNode }) {
  return <Radio.Group label={label} value={value} onChange={onChange} error={error}><Stack gap="xs" mt={6}>{options.map((o) => <Radio.Card key={o.value} value={o.value} className="of-choice"><Group wrap="nowrap"><Radio.Indicator /><div><Text fw={550}>{o.label}</Text>{o.hint ? <Text size="sm" c="dimmed">{o.hint}</Text> : null}</div></Group></Radio.Card>)}</Stack></Radio.Group>;
}

/** What is known of something: a name and what it is, one under the other. change opens where it is corrected. */
export function Facts({ items }: { items: { label: string; value: ReactNode; change?: () => void }[] }) {
  const { lang } = useContext(Place);
  return <dl className="of-facts">{items.map((i) => <div key={i.label}><dt>{i.label}</dt><dd><span>{i.value}</span>{i.change ? <Button component="button" type="button" variant="subtle" size="compact-md" onClick={i.change} aria-label={`${say(lang, 'Cambiar', 'Change')} ${i.label}`}>{say(lang, 'Cambiar', 'Change')}</Button> : null}</dd></div>)}</dl>;
}

/** Before something that cannot be undone: what is about to happen, to be read once. button says the action, with its amount if there is one. */
export function Review({ title, items, note, button, danger, act, onBack }: { title: string; items: { label: string; value: ReactNode; change?: () => void }[]; note?: ReactNode; button: string; danger?: boolean; act: { run: (x: null) => Promise<unknown>; busy: boolean; error: string | null }; onBack: () => void }) {
  const { lang } = useContext(Place), top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); }, []);
  return <Stack maw={480} gap="lg"><Title order={1} ref={top} tabIndex={-1} className="of-quiet">{title}</Title><Facts items={items} />{note ? <Text>{note}</Text> : null}<Group><Button color={danger ? 'red' : undefined} loading={act.busy} onClick={() => void act.run(null)}>{button}</Button><Button variant="subtle" onClick={onBack}>{say(lang, 'Volver', 'Back')}</Button></Group><Refused>{act.error}</Refused></Stack>;
}

/** After it: what happened, with its number and what comes next. Only with what the server answered. */
export function Receipt({ title, items, next, action }: { title: string; items: { label: string; value: ReactNode }[]; next?: ReactNode; action?: ReactNode }) {
  const { lang } = useContext(Place), top = useRef<HTMLHeadingElement>(null);
  useEffect(() => { top.current?.focus(); }, []);
  return <Stack maw={480} gap="lg"><div><IconCircleCheck size={40} stroke={1.5} color="var(--mantine-color-teal-7)" aria-hidden /><Title order={1} ref={top} tabIndex={-1} className="of-quiet">{title}</Title>{next ? <Text mt={4}>{next}</Text> : null}</div><Facts items={items} /><Group>{action}<Button variant="default" onClick={() => window.print()}>{say(lang, 'Guardar comprobante', 'Save receipt')}</Button></Group></Stack>;
}

// ---------------------------------------------------------------- to do something

/** Throw it when something that was written has to be corrected: new Wrong({ price: 'Escribe el precio' }). Each field shows its own. */
export class Wrong extends Error { constructor(public fields: Record<string, string>, message = '') { super(message); } }

/**
 * action gets a key that stays the same while the same thing is repeated, for the Idempotency-Key of the server, and throws an Error with the words for the person when it is refused.
 * When something that was written is wrong, action throws new Wrong({ field: words }): put wrong.field in the error of that field and call fix('field') when it changes.
 * done says what happened, from what the server answered. Nothing is said to be done before.
 */
export function useDo<A, R>(action: (what: A, key: string) => Promise<R>, { done, undo, after }: { done?: (answer: R, what: A) => string; undo?: (answer: R, what: A) => Promise<unknown>; after?: (answer: R, what: A) => void } = {}) {
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState<Record<string, string>>({}), [error, setError] = useState<string | null>(null), last = useRef({ what: '', key: '' }), going = useRef(false), { lang } = useContext(Place);
  const run = useCallback(async (what: A): Promise<R | undefined> => {
    if (going.current) return undefined;
    const same = JSON.stringify(what) ?? ''; if (last.current.what !== same || !last.current.key) last.current = { what: same, key: crypto.randomUUID() };
    going.current = true; setBusy(true); setError(null); setWrong({});
    try { const answer = await action(what, last.current.key); last.current = { what: '', key: '' }; if (done) told(done(answer, what), undo && (() => undo(answer, what)), lang); after?.(answer, what); return answer; }
    catch (e) {
      if (e instanceof Wrong) { setWrong(e.fields); setTimeout(() => document.querySelector<HTMLElement>('main [aria-invalid="true"], [role=dialog] [aria-invalid="true"]')?.focus(), 50); if (e.message) setError(e.message); return undefined; }
      setError(e instanceof TypeError ? say(lang, 'No hubo respuesta. Al intentarlo otra vez no se hará dos veces.', 'No answer. Trying again will not do it twice.') : e instanceof Error ? e.message : String(e)); return undefined; }
    finally { going.current = false; setBusy(false); }
  }, [action, done, undo, after, lang]);
  const fix = useCallback((field: string) => { setError(null); setWrong((w) => { if (!w[field]) return w; const { [field]: _, ...left } = w; return left; }); }, []);
  return { run, busy, error, wrong, fix };
}

function told(words: string, undo: (() => Promise<unknown>) | undefined, lang: string) {
  const id = notifications.show({ color: 'teal', icon: <IconCircleCheck size={18} />, autoClose: undo ? 15000 : 10000, message: undo ? <Group justify="space-between" wrap="nowrap"><span>{words}</span><Button size="compact-sm" variant="subtle" onClick={async () => { notifications.hide(id); try { await undo(); notifications.show({ message: say(lang, 'Listo, quedó como estaba', 'Undone') }); } catch (e) { notifications.show({ color: 'red', autoClose: 10000, message: e instanceof Error ? e.message : String(e) }); } }}>{say(lang, 'Deshacer', 'Undo')}</Button></Group> : words });
}

export const Refused = ({ children }: { children: ReactNode }) => (children ? <Alert color="red" variant="light" role="alert" styles={{ message: { color: 'inherit' } }}>{children}</Alert> : null);

/** Asks for the reason and does it. run throws an Error with the words for the person when it is refused. */
export function askWhy(o: { title: string; body?: ReactNode; label?: string; button: string; danger?: boolean; optional?: boolean; run: (why: string) => Promise<void> }) {
  modals.closeAll();
  const id = modals.open({ title: o.title, centered: true, closeButtonProps: { 'aria-label': 'Cerrar' }, children: <Why {...o} close={() => modals.close(id)} /> });
}
function Why({ body, label, button, danger, optional, run, close }: Parameters<typeof askWhy>[0] & { close: () => void }) {
  const [why, setWhy] = useState(''), { lang } = useContext(Place), act = useDo(async (w: string) => { await run(w); close(); });
  return <form onSubmit={(e) => { e.preventDefault(); void act.run(why.trim()); }}><Stack>{body ? <Text component="div">{body}</Text> : null}<Textarea data-autofocus label={label ?? say(lang, '¿Por qué?', 'Why?')} required={!optional} value={why} onChange={(e) => setWhy(e.currentTarget.value)} /><Group justify="flex-end"><Button variant="default" onClick={close}>{say(lang, 'Volver', 'Back')}</Button><Button type="submit" color={danger ? 'red' : undefined} loading={act.busy}>{button}</Button></Group><Refused>{act.error}</Refused></Stack></form>;
}

export function SignIn({ title, lead, fields, button, run }: { title: string; lead?: string; fields: { name: string; label: string; secret?: boolean; type?: 'email' | 'text' | 'tel' }[]; button?: string; run: (values: Record<string, string>) => Promise<void> }) {
  const { lang } = useContext(Place), [v, setV] = useState<Record<string, string>>({}), act = useDo(run);
  return <Box className="of-shell" style={{ display: 'grid', placeItems: 'center', padding: '1rem' }}><Paper component="main" p="xl" w="100%" maw={400}><form onSubmit={(e) => { e.preventDefault(); void act.run(v); }}><Stack><div><Title order={1}>{title}</Title>{lead ? <Text c="dimmed" mt={4}>{lead}</Text> : null}</div>
    {fields.map((f) => f.secret ? <PasswordInput key={f.name} name={f.name} label={f.label} autoComplete="current-password" required withAsterisk={false} value={v[f.name] ?? ''} onChange={(e) => { const x = e.currentTarget.value; setV((o) => ({ ...o, [f.name]: x })); }} /> : <TextInput key={f.name} name={f.name} type={f.type ?? 'text'} label={f.label} autoComplete="username" required withAsterisk={false} value={v[f.name] ?? ''} onChange={(e) => { const x = e.currentTarget.value; setV((o) => ({ ...o, [f.name]: x })); }} />)}
    <Button type="submit" fullWidth loading={act.busy}>{button ?? say(lang, 'Entrar', 'Sign in')}</Button><Refused>{act.error}</Refused></Stack></form></Paper></Box>;
}
