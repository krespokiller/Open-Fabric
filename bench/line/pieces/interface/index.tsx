'use client';
// The interface pieces of the workshop. README.md says what each one is for; Sample.tsx shows them together.
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/spotlight/styles.css';
import '@fontsource-variable/figtree';
import '@fontsource-variable/bricolage-grotesque';
import './interface.css';
import { ActionIcon, Alert, Anchor, Box, Button, Drawer, Group, Loader, MantineProvider, NumberInput, Paper, PasswordInput, Select, SimpleGrid, Stack, Table, Text, Textarea, TextInput, Timeline, Title, Tooltip, Badge, useMantineColorScheme } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals, ModalsProvider } from '@mantine/modals';
import { notifications, Notifications } from '@mantine/notifications';
import { Spotlight, spotlight } from '@mantine/spotlight';
import { IconArrowLeft, IconChevronRight, IconCircleCheck, IconDots, IconLogout, IconMoon, IconSearch, IconSun } from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { LOOK, themeOf, type Look } from './theme';

export { LOOK, type Look } from './theme';

const Place = createContext({ lang: 'es-CO', zone: 'America/Bogota' });
const say = (lang: string, es: string, en: string) => (lang.startsWith('es') ? es : en);

/** Wraps the whole application, once, in app/layout.tsx. */
export function Interface({ look = LOOK, lang = 'es-CO', zone = 'America/Bogota', children }: { look?: Look; lang?: string; zone?: string; children: ReactNode }) {
  const theme = useMemo(() => themeOf(look), [look]), place = useMemo(() => ({ lang, zone }), [lang, zone]);
  return (
    <MantineProvider theme={theme} defaultColorScheme="light" cssVariablesResolver={() => ({ variables: {}, light: { '--of-paper': look.paper.light, '--mantine-color-dimmed': '#5b625e' }, dark: { '--of-paper': look.paper.dark, '--mantine-color-dimmed': '#a3aaa6' } })}>
      <Place.Provider value={place}><ModalsProvider><Notifications position="top-right" limit={3} />{children}</ModalsProvider></Place.Provider>
    </MantineProvider>
  );
}

// ---------------------------------------------------------------- the frame

export type Item = { href: string; label: string; icon: ComponentType<{ size?: number; stroke?: number }>; count?: number };
export type Nav = { label?: string; items: Item[] }[];

/** main: the hrefs of the four things that this person does most. They are the bar of the phone. */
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
  return (
    <div className="of-shell">
      <aside className="of-side">
        <Link className="of-brand" href="/">{brand}</Link>
        <Button variant="default" size="sm" justify="space-between" fw={400} c="dimmed" mb={6} styles={{ label: { flex: 1 } }} leftSection={<IconSearch size={16} />} rightSection={<Text size="xs">Ctrl K</Text>} onClick={spotlight.open}>{say(lang, 'Ir a…', 'Go to…')}</Button>
        <nav aria-label={say(lang, 'Menú', 'Menu')}>{list}</nav>
        <Box mt="auto">{foot}</Box>
      </aside>
      <header className="of-top"><Link className="of-brand" href="/">{brand}</Link><ActionIcon variant="subtle" color="gray" size={44} onClick={spotlight.open} aria-label={say(lang, 'Buscar', 'Search')}><IconSearch size={21} /></ActionIcon></header>
      <main className="of-main">{children}</main>
      <nav className="of-bar" aria-label={say(lang, 'Lo más usado', 'Most used')}>
        {quick.map((i) => <Link key={i.href} className="of-tab" href={i.href} aria-current={i.href === here ? 'page' : undefined}><i.icon size={22} stroke={1.7} /><span>{i.label}</span>{i.count ? <span className="of-count">{i.count}</span> : null}</Link>)}
        <button type="button" className="of-tab" onClick={() => setMore(true)}><IconDots size={22} stroke={1.7} /><span>{say(lang, 'Más', 'More')}</span></button>
      </nav>
      <Drawer opened={more} onClose={() => setMore(false)} position="bottom" size="85%" title={brand} closeButtonProps={{ 'aria-label': say(lang, 'Cerrar', 'Close') }}>{list}{foot}</Drawer>
      <Spotlight shortcut={['mod + K']} nothingFound={say(lang, 'No hay nada con ese nombre', 'Nothing found')} searchProps={{ leftSection: <IconSearch size={18} />, placeholder: say(lang, '¿A dónde vas?', 'Where to?'), 'aria-label': say(lang, 'Buscar', 'Search') }}
        actions={all.map((i) => ({ id: i.href, label: i.label, leftSection: <i.icon size={20} stroke={1.7} />, onClick: () => router.push(i.href) }))} />
    </div>
  );
}

export function Page({ title, lead, actions, back, children }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; children: ReactNode }) {
  return (
    <Stack gap="lg">
      <div>
        {back ? <Anchor component={Link} href={back.href} size="sm" c="dimmed" mb={6} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><IconArrowLeft size={15} />{back.label}</Anchor> : null}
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
  const { lang } = useContext(Place), { negative, value } = text(amount, decimals, lang), minus = negative || direction === 'out';
  return <Text component="span" className="of-figures" size={size} inherit={!size} fw={fw} data-out={minus || undefined} data-in={(!minus && direction === 'in') || undefined}>{minus ? '−' : direction === 'in' ? '+' : ''}{value}{currency ? <span className="of-currency">{currency}</span> : null}</Text>;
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

export function When({ at }: { at: string | number | Date }) {
  const { lang, zone } = useContext(Place), d = new Date(at), [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  const exact = d.toLocaleString(lang, { timeZone: zone, day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', year: now && new Date(now).getFullYear() !== d.getFullYear() ? 'numeric' : undefined });
  const min = now === null ? null : Math.round((d.getTime() - now) / 60000), near = min !== null && Math.abs(min) < 60 * 12;
  const short = near ? new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style: 'short' }).format(Math.abs(min) < 60 ? min : Math.round(min / 60), Math.abs(min) < 60 ? 'minute' : 'hour') : exact;
  return <Tooltip label={exact} disabled={!near}><time dateTime={d.toISOString()} suppressHydrationWarning>{short}</time></Tooltip>;
}

// ---------------------------------------------------------------- to choose, to list, to see

export type Choice = { value: string; label: string; hint?: string };

/** find gives the ones that match what is written, and some to begin with when nothing is. */
export function Pick({ label, find, value, onChange, ...rest }: { label: string; find: (words: string) => Promise<Choice[]>; value: Choice | null; onChange: (c: Choice | null) => void; description?: ReactNode; error?: ReactNode; placeholder?: string; autoFocus?: boolean; required?: boolean }) {
  const { lang } = useContext(Place), [words, setWords] = useState(''), [wait] = useDebouncedValue(words, 200), [found, setFound] = useState<Choice[]>([]), [busy, setBusy] = useState(false), search = useRef(find);
  search.current = find;
  useEffect(() => { let off = false; setBusy(true); search.current(wait === value?.label ? '' : wait).then((x) => { if (!off) setFound(x); }).catch(() => { if (!off) setFound([]); }).finally(() => { if (!off) setBusy(false); }); return () => { off = true; }; }, [wait, value?.label]);
  const seen = value && !found.some((f) => f.value === value.value) ? [value, ...found] : found;
  return <Select {...rest} label={label} placeholder={rest.placeholder ?? say(lang, 'Escribe para buscar', 'Type to search')} searchable clearable clearButtonProps={{ 'aria-label': say(lang, 'Quitar', 'Clear') }} data={seen} value={value?.value ?? null} searchValue={words} onSearchChange={setWords} filter={({ options }) => options} nothingFoundMessage={busy ? say(lang, 'Buscando…', 'Searching…') : say(lang, 'No hay nadie con ese nombre', 'Nothing found')} rightSection={busy ? <Loader size={16} /> : undefined} maxDropdownHeight={320}
    onChange={(v) => onChange(seen.find((c) => c.value === v) ?? null)} renderOption={({ option }) => { const c = seen.find((x) => x.value === option.value); return <div><Text size="sm" fw={550}>{option.label}</Text>{c?.hint ? <Text size="xs" c="dimmed">{c.hint}</Text> : null}</div>; }} />;
}

/** The first column is the name of the row and what opens it. side: goes to the right of the card on a phone. hidden: only on a wide screen. */
export type Column<T> = { label: string; cell: (row: T) => ReactNode; right?: boolean; side?: boolean; hidden?: boolean };
export function Records<T>({ rows, columns, id, open, empty, more, label }: { rows: T[] | null; columns: Column<T>[]; id: (row: T) => string; open?: (row: T) => string; empty: ReactNode; more?: () => void; label: string }) {
  const { lang } = useContext(Place), router = useRouter();
  if (rows === null) return <Group justify="center" py="xl" role="status"><Loader aria-label={say(lang, 'Cargando', 'Loading')} /></Group>;
  if (!rows.length) return <>{empty}</>;
  const [first, ...others] = columns;
  return (
    <Paper style={{ overflow: 'hidden' }}>
      <div className="of-table"><Table.ScrollContainer minWidth={560}><Table verticalSpacing="sm" horizontalSpacing="md" highlightOnHover={Boolean(open)} aria-label={label}>
        <Table.Thead><Table.Tr>{columns.map((c) => <Table.Th key={c.label} ta={c.right ? 'right' : undefined} fw={500} fz="sm" c="dimmed">{c.label}</Table.Th>)}</Table.Tr></Table.Thead>
        <Table.Tbody>{rows.map((r) => <Table.Tr key={id(r)} className={open ? 'of-row' : undefined} onClick={open ? (e) => { if (!(e.target as HTMLElement).closest('a,button')) router.push(open(r)); } : undefined}>{columns.map((c, n) => <Table.Td key={c.label} ta={c.right ? 'right' : undefined}>{n === 0 && open ? <Link className="of-open" href={open(r)}>{c.cell(r)}</Link> : c.cell(r)}</Table.Td>)}</Table.Tr>)}</Table.Tbody>
      </Table></Table.ScrollContainer></div>
      <div className="of-cards" role="list" aria-label={label}>{rows.map((r) => {
        const inside = <Group justify="space-between" wrap="nowrap" align="flex-start"><div style={{ minWidth: 0 }}><Text component="div" fw={600}>{first.cell(r)}</Text>{others.filter((c) => !c.side && !c.hidden).map((c) => <Text key={c.label} component="div" size="sm" c="dimmed">{c.cell(r)}</Text>)}</div><Stack gap={4} align="flex-end" style={{ flexShrink: 0 }}>{others.filter((c) => c.side).map((c) => <div key={c.label}>{c.cell(r)}</div>)}</Stack></Group>;
        return <div key={id(r)} role="listitem">{open ? <Link className="of-card" href={open(r)}>{inside}</Link> : <div className="of-card">{inside}</div>}</div>;
      })}</div>
      {more ? <Group justify="center" p="sm"><Button variant="subtle" onClick={more}>{say(lang, 'Ver más', 'More')}</Button></Group> : null}
    </Paper>
  );
}

const TONES = { good: 'teal', waiting: 'yellow', bad: 'red', quiet: 'gray' } as const;
export function State({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <Badge color={TONES[tone]} variant="light" size="lg" tt="none" fw={600} style={{ '--badge-color': `light-dark(color-mix(in srgb, var(--mantine-color-${TONES[tone]}-9) 65%, black), var(--mantine-color-${TONES[tone]}-3))` } as React.CSSProperties}>{children}</Badge>;
}

/** What waits for this person. Each one opens where it is done. */
export function Waiting({ items, calm }: { items: { label: string; count: number; href: string; hint?: string }[]; calm?: string }) {
  const { lang } = useContext(Place), left = items.filter((i) => i.count > 0);
  if (!left.length) return <Paper p="lg"><Group gap="sm"><IconCircleCheck size={24} color="var(--mantine-color-teal-7)" /><Text fw={550}>{calm ?? say(lang, 'Todo al día. No hay nada esperando.', 'All done. Nothing is waiting.')}</Text></Group></Paper>;
  return <Paper style={{ overflow: 'hidden' }}>{left.map((i) => <Link key={i.href + i.label} className="of-card" href={i.href}><Group wrap="nowrap"><Text className="of-figures" fz={26} fw={700} lh={1} miw={40}>{i.count}</Text><div style={{ flex: 1 }}><Text fw={600}>{i.label}</Text>{i.hint ? <Text size="sm" c="dimmed">{i.hint}</Text> : null}</div><IconChevronRight size={18} /></Group></Link>)}</Paper>;
}

export function Figures({ items }: { items: { label: string; value: ReactNode; hint?: ReactNode }[] }) {
  return <SimpleGrid cols={{ base: 2, md: Math.min(items.length, 4) }} spacing="md">{items.map((i) => <Paper key={i.label} p="md"><Text size="sm" c="dimmed">{i.label}</Text><Text component="div" fz={{ base: 20, sm: 26 }} fw={650} lh={1.25} mt={4} style={{ letterSpacing: '-.015em' }}>{i.value}</Text>{i.hint ? <Text component="div" size="sm" c="dimmed" mt={2}>{i.hint}</Text> : null}</Paper>)}</SimpleGrid>;
}

export function Story({ steps }: { steps: { title: ReactNode; at?: string; who?: string; note?: ReactNode }[] }) {
  return <Timeline active={steps.length - 1} bulletSize={14} lineWidth={2}>{steps.map((s, n) => <Timeline.Item key={n} title={s.title}><Text size="sm" c="dimmed">{s.who}{s.who && s.at ? ' · ' : null}{s.at ? <When at={s.at} /> : null}</Text>{s.note ? <Text size="sm">{s.note}</Text> : null}</Timeline.Item>)}</Timeline>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <Paper p="xl" style={{ borderStyle: 'dashed' }}><Stack align="center" gap={6} py="md"><Text fw={650} fz="lg" ta="center">{title}</Text>{children ? <Text c="dimmed" ta="center" maw={420}>{children}</Text> : null}{action ? <Box mt="sm">{action}</Box> : null}</Stack></Paper>;
}

// ---------------------------------------------------------------- to do something

/**
 * action gets a key that stays the same while the same thing is repeated, for the Idempotency-Key of the server, and throws an Error with the words for the person when it is refused.
 * done says what happened, from what the server answered. Nothing is said to be done before.
 */
export function useDo<A, R>(action: (what: A, key: string) => Promise<R>, { done, after }: { done?: (answer: R, what: A) => string; after?: (answer: R, what: A) => void } = {}) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), last = useRef({ what: '', key: '' }), going = useRef(false), { lang } = useContext(Place);
  const run = useCallback(async (what: A): Promise<R | undefined> => {
    if (going.current) return undefined;
    const same = JSON.stringify(what) ?? ''; if (last.current.what !== same || !last.current.key) last.current = { what: same, key: crypto.randomUUID() };
    going.current = true; setBusy(true); setError(null);
    try { const answer = await action(what, last.current.key); last.current = { what: '', key: '' }; if (done) notifications.show({ message: done(answer, what), color: 'teal', icon: <IconCircleCheck size={18} /> }); after?.(answer, what); return answer; }
    catch (e) { setError(e instanceof TypeError ? say(lang, 'No hubo respuesta del servidor. Puedes intentarlo otra vez: no se hará dos veces.', 'The server did not answer. You can try again: it will not be done twice.') : e instanceof Error ? e.message : String(e)); return undefined; }
    finally { going.current = false; setBusy(false); }
  }, [action, done, after, lang]);
  return { run, busy, error, clear: () => setError(null) };
}

export const Refused = ({ children }: { children: ReactNode }) => (children ? <Alert color="red" variant="light" role="alert" styles={{ message: { color: 'inherit' } }}>{children}</Alert> : null);

/** Asks for the reason and does it. run throws an Error with the words for the person when it is refused. */
export function askWhy(o: { title: string; body?: ReactNode; label?: string; button: string; danger?: boolean; optional?: boolean; run: (why: string) => Promise<void> }) {
  const id = modals.open({ title: o.title, centered: true, closeButtonProps: { 'aria-label': 'Cerrar' }, children: <Why {...o} close={() => modals.close(id)} /> });
}
function Why({ body, label, button, danger, optional, run, close }: Parameters<typeof askWhy>[0] & { close: () => void }) {
  const [why, setWhy] = useState(''), { lang } = useContext(Place), act = useDo(async (w: string) => { await run(w); close(); });
  return <form onSubmit={(e) => { e.preventDefault(); void act.run(why.trim()); }}><Stack>{body ? <Text component="div">{body}</Text> : null}<Textarea data-autofocus label={label ?? say(lang, '¿Por qué?', 'Why?')} required={!optional} value={why} onChange={(e) => setWhy(e.currentTarget.value)} /><Refused>{act.error}</Refused><Group justify="flex-end"><Button variant="default" onClick={close}>{say(lang, 'Volver', 'Back')}</Button><Button type="submit" color={danger ? 'red' : undefined} loading={act.busy} disabled={!optional && !why.trim()}>{button}</Button></Group></Stack></form>;
}

export function SignIn({ title, lead, fields, button, run }: { title: string; lead?: string; fields: { name: string; label: string; secret?: boolean; type?: 'email' | 'text' | 'tel' }[]; button?: string; run: (values: Record<string, string>) => Promise<void> }) {
  const { lang } = useContext(Place), [v, setV] = useState<Record<string, string>>({}), act = useDo(run);
  return <Box className="of-shell" style={{ display: 'grid', placeItems: 'center', padding: '1rem' }}><Paper component="main" p="xl" w="100%" maw={400}><form onSubmit={(e) => { e.preventDefault(); void act.run(v); }}><Stack><div><Title order={1}>{title}</Title>{lead ? <Text c="dimmed" mt={4}>{lead}</Text> : null}</div>
    {fields.map((f) => f.secret ? <PasswordInput key={f.name} name={f.name} label={f.label} autoComplete="current-password" required withAsterisk={false} value={v[f.name] ?? ''} onChange={(e) => { const x = e.currentTarget.value; setV((o) => ({ ...o, [f.name]: x })); }} /> : <TextInput key={f.name} name={f.name} type={f.type ?? 'text'} label={f.label} autoComplete="username" required withAsterisk={false} value={v[f.name] ?? ''} onChange={(e) => { const x = e.currentTarget.value; setV((o) => ({ ...o, [f.name]: x })); }} />)}
    <Refused>{act.error}</Refused><Button type="submit" fullWidth loading={act.busy}>{button ?? say(lang, 'Entrar', 'Sign in')}</Button></Stack></form></Paper></Box>;
}
