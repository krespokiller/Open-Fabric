'use client';
// Three screens made with the pieces, to look at and to copy from: what there is today, one thing, and a form.
// A workshop that repairs bicycles. It belongs to no business.
import { Button, Group, Stack } from '@mantine/core';
import { IconCash, IconHome, IconUsers } from '@tabler/icons-react';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { askWhy, Choose, Empty, Find, Money, MoneyField, Page, Pick, Receipt, Records, Review, Section, Shell, State, Story, useDo, Waiting, When, Wrong, type Choice } from './index';

type Repair = { id: string; bike: string; owner: string; state: 'working' | 'ready' | 'stopped'; price: string; since: string };
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const REPAIRS: Repair[] = [
  { id: '1', bike: 'Monark roja', owner: 'Lina Prada', state: 'ready', price: '8500000', since: ago(12) },
  { id: '2', bike: 'BMX azul', owner: 'Rubén Gil', state: 'working', price: '4250050', since: ago(190) },
  { id: '3', bike: 'Plegable gris', owner: 'Nora Vélez', state: 'stopped', price: '3000000', since: ago(60 * 50) },
  { id: '4', bike: 'Trek de ruta', owner: 'Iván Mora', state: 'working', price: '12000000', since: ago(60 * 80) },
];
const SAID = { working: 'En arreglo', ready: 'Lista', stopped: 'Falta un repuesto' };
const people: Choice[] = [{ value: 'a', label: 'Lina Prada', hint: '2 bicicletas' }, { value: 'b', label: 'Rubén Gil', hint: '1 bicicleta' }];

const Frame = ({ children }: { children: ReactNode }) => (
  <Shell brand="Pedal" person={{ name: 'Marta Ríos' }} main={['/sample', '/sample/people', '/sample/cash']} onLeave={() => {}}
    nav={[{ items: [{ href: '/sample', label: 'Hoy', icon: IconHome }, { href: '/sample/people', label: 'Clientes', icon: IconUsers }, { href: '/sample/cash', label: 'Caja', icon: IconCash }] }]}>{children}</Shell>
);

/** What there is today. What waits goes first, and then the list. */
export function Today() {
  const [rows, setRows] = useState<Repair[] | null>(null), [words, setWords] = useState(''), [state, setState] = useState('open');
  useEffect(() => { const t = setTimeout(() => setRows(REPAIRS), 300); return () => clearTimeout(t); }, []);
  return (
    <Frame><Page title="Bicicletas" actions={<Button component={Link} href="/sample/new">Registrar pago</Button>}>
      <Waiting items={[{ label: 'Entregar', count: 1, href: '/sample/one' }, { label: 'Pedir repuesto', count: 1, href: '/sample/one' }]} />
      <Find words={words} onWords={setWords} hint="Buscar por bicicleta o cliente" states={[{ value: 'open', label: 'En el taller' }, { value: 'given', label: 'Entregadas' }]} state={state} onState={setState} />
      <Records label="Bicicletas" rows={state === 'given' ? [] : rows && rows.filter((r) => `${r.bike} ${r.owner}`.toLowerCase().includes(words.toLowerCase()))} id={(r) => r.id} open={() => '/sample/one'} empty={<Empty title={words ? 'Ninguna bicicleta con ese nombre' : state === 'given' ? 'Todavía no se ha entregado ninguna' : 'No hay bicicletas en el taller'} />}
        columns={[{ label: 'Bicicleta', cell: (r) => r.bike }, { label: 'Cliente', cell: (r) => r.owner }, { label: 'Llegó', cell: (r) => <When at={r.since} day />, hidden: true }, { label: 'Estado', cell: (r) => <State wrong={r.state === 'stopped'} waits={r.state === 'ready'}>{SAID[r.state]}</State> }, { label: 'Precio', cell: (r) => <Money amount={r.price} currency="COP" />, right: true, side: true }]} />
    </Page></Frame>
  );
}

/** One thing: what matters of it, what can be done now, and what has happened. */
export function One() {
  const give = useDo(async () => null, { done: () => 'Monark roja entregada', undo: async () => null });
  return (
    <Frame><Page title="Monark roja" lead="Lina Prada" back={{ href: '/sample', label: 'Bicicletas' }}
      actions={<><Button variant="default" onClick={() => askWhy({ title: 'Devolver sin arreglar', body: 'Lina no paga nada.', button: 'Devolver', danger: true, run: async () => {} })}>Devolver sin arreglar</Button><Button loading={give.busy} onClick={() => void give.run(null)}>Entregar</Button></>}>
      <Money amount="8500000" currency="COP" size="2rem" />
      <Section title="Historia"><Story steps={[{ title: 'Llegó', who: 'Marta', at: ago(300) }, { title: 'En arreglo', who: 'Iván', at: ago(120), note: 'La cadena estaba partida' }, { title: 'Lista', who: 'Iván', at: ago(12) }]} /></Section>
    </Page></Frame>
  );
}

/** A form: one column, what is needed and nothing else. Because it takes money, it is read once before, and there is a receipt after. */
export function New() {
  const [who, setWho] = useState<Choice | null>(null), [price, setPrice] = useState(''), [how, setHow] = useState<string | null>(null), [step, setStep] = useState<'write' | 'review' | 'done'>('write');
  const check = useDo(async () => {
    const wrong: Record<string, string> = {}; if (!who) wrong.who = 'Escoge el cliente'; if (!price) wrong.price = 'Escribe cuánto pagó'; if (!how) wrong.how = 'Escoge cómo pagó';
    if (Object.keys(wrong).length) throw new Wrong(wrong);
  }, { after: () => setStep('review') });
  const save = useDo(async (_: null, key: string) => { void key; return { number: 214 }; }, { after: () => setStep('done') });
  const facts = [{ label: 'Cliente', value: who?.label }, { label: 'Pagó', value: <Money amount={price || '0'} currency="COP" /> }, { label: 'Con', value: how }], edit = () => setStep('write');
  return (
    <Frame>{step === 'review' ? <Review title="Revisa el pago" items={facts.map((f) => ({ ...f, change: edit }))} button="Registrar pago" act={save} onBack={edit} />
      : step === 'done' ? <Receipt title="Pago registrado" items={[{ label: 'Recibo', value: '214' }, ...facts]} action={<Button component={Link} href="/sample">Ver bicicletas</Button>} />
      : <Page title="Registrar pago" back={{ href: '/sample', label: 'Bicicletas' }}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); void check.run(undefined); }}><Stack maw={440} gap="lg">
          <Pick label="Cliente" find={async (w) => people.filter((p) => p.label.toLowerCase().includes(w.toLowerCase()))} value={who} onChange={(c) => { setWho(c); check.fix('who'); }} error={check.wrong.who} />
          <MoneyField label="¿Cuánto pagó?" currency="COP" value={price} onChange={(v) => { setPrice(v); check.fix('price'); }} error={check.wrong.price} />
          <Choose label="¿Cómo pagó?" options={[{ value: 'Efectivo', label: 'Efectivo' }, { value: 'Transferencia', label: 'Transferencia' }]} value={how} onChange={(v) => { setHow(v); check.fix('how'); }} error={check.wrong.how} />
          <Group><Button type="submit">Continuar</Button></Group>
        </Stack></form>
      </Page>}</Frame>
  );
}
