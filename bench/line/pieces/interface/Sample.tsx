'use client';
// All the pieces together: a workshop that repairs bicycles. It is only to look at and to copy from; it belongs to no business.
import { Button, Grid, Group, Paper, Stack, Textarea } from '@mantine/core';
import { IconBike, IconCash, IconHome, IconPlus, IconUsers } from '@tabler/icons-react';
import Link from 'next/link';
import { useState } from 'react';
import { askWhy, Empty, Figures, Money, MoneyField, Page, Pick, Records, Refused, Section, Shell, State, Story, useDo, Waiting, When, type Choice } from './index';

type Repair = { id: string; bike: string; owner: string; state: 'waiting' | 'ready' | 'stopped'; price: string; since: string };
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
const REPAIRS: Repair[] = [
  { id: '1', bike: 'Monark roja, cambio de cadena', owner: 'Lina Prada', state: 'ready', price: '8500000', since: ago(12) },
  { id: '2', bike: 'BMX de Tomás, frenos', owner: 'Rubén Gil', state: 'waiting', price: '4250050', since: ago(190) },
  { id: '3', bike: 'Plegable azul, llanta', owner: 'Nora Vélez', state: 'stopped', price: '3000000', since: ago(60 * 50) },
];
const SAID = { waiting: ['waiting', 'En el banco'], ready: ['good', 'Lista'], stopped: ['bad', 'Falta un repuesto'] } as const;
const people: Choice[] = [{ value: 'a', label: 'Lina Prada', hint: '2 bicicletas' }, { value: 'b', label: 'Rubén Gil', hint: 'Debe $42.500,50' }];
const find = async (w: string) => people.filter((p) => p.label.toLowerCase().includes(w.toLowerCase()));

export default function Sample() {
  const [who, setWho] = useState<Choice | null>(null), [price, setPrice] = useState(''), [what, setWhat] = useState('');
  const save = useDo(async (x: { who: string; price: string; what: string }, key: string) => { void key; if (x.price === '100') throw new Error('Un arreglo no puede costar tan poco. Revisa el precio.'); return x; }, { done: () => `Quedó anotada la bicicleta de ${who?.label}.`, after: () => { setWho(null); setPrice(''); setWhat(''); } });
  return (
    <Shell brand="Pedal" person={{ name: 'Marta Ríos', role: 'Taller' }} main={['/sample', '/sample/bikes', '/sample/people']} onLeave={() => {}}
      nav={[{ items: [{ href: '/sample', label: 'Hoy', icon: IconHome }, { href: '/sample/bikes', label: 'Bicicletas', icon: IconBike, count: 2 }] }, { label: 'Consultar', items: [{ href: '/sample/people', label: 'Personas', icon: IconUsers }, { href: '/sample/cash', label: 'Caja', icon: IconCash }] }]}>
      <Page title="Hoy en el taller" actions={<Button component={Link} href="#nueva" leftSection={<IconPlus size={18} />}>Recibir una bicicleta</Button>}>
        <Waiting items={[{ label: 'Listas para entregar', count: 1, href: '/sample/bikes', hint: 'Avisa a quien la dejó' }, { label: 'Les falta un repuesto', count: 1, href: '/sample/bikes' }, { label: 'Sin precio', count: 0, href: '/sample/bikes' }]} />
        <Figures items={[{ label: 'En el taller', value: '3' }, { label: 'Por cobrar', value: <Money amount="15750050" currency="COP" /> }, { label: 'Entró hoy', value: <Money amount="24000000" currency="COP" />, hint: '4 pagos' }]} />
        <Section title="Bicicletas"><Records label="Bicicletas" rows={REPAIRS} id={(r) => r.id} open={(r) => `/sample/bikes/${r.id}`} empty={<Empty title="No hay ninguna bicicleta" />}
          columns={[{ label: 'Bicicleta', cell: (r) => r.bike }, { label: 'De', cell: (r) => r.owner }, { label: 'Llegó', cell: (r) => <When at={r.since} />, hidden: true }, { label: 'Estado', cell: (r) => <State tone={SAID[r.state][0]}>{SAID[r.state][1]}</State>, side: true }, { label: 'Precio', cell: (r) => <Money amount={r.price} currency="COP" />, right: true, side: true }]} /></Section>
        <Grid gap="lg">
          <Grid.Col span={{ base: 12, md: 7 }}><Section title="Recibir una bicicleta"><Paper p="lg" id="nueva"><form onSubmit={(e) => { e.preventDefault(); if (who) void save.run({ who: who.value, price, what }); }}><Stack>
            <Pick label="¿De quién es?" find={find} value={who} onChange={setWho} required />
            <MoneyField label="¿Cuánto vale el arreglo?" currency="COP" value={price} onChange={setPrice} required />
            <Textarea label="¿Qué hay que hacerle?" value={what} onChange={(e) => setWhat(e.currentTarget.value)} />
            <Refused>{save.error}</Refused>
            <Group><Button type="submit" loading={save.busy} disabled={!who || !price}>Recibir</Button></Group>
          </Stack></form></Paper></Section></Grid.Col>
          <Grid.Col span={{ base: 12, md: 5 }}><Section title="Monark roja" actions={<Button variant="light" color="red" size="sm" onClick={() => askWhy({ title: 'Devolver sin arreglar', body: 'Lina no paga nada y la bicicleta sale del taller.', button: 'Devolver', danger: true, run: async () => {} })}>Devolver sin arreglar</Button>}><Paper p="lg"><Story steps={[{ title: 'Llegó', who: 'Marta', at: ago(300) }, { title: 'En el banco', who: 'Iván', at: ago(120), note: 'La cadena estaba partida.' }, { title: 'Lista', who: 'Iván', at: ago(12) }]} /></Paper></Section></Grid.Col>
        </Grid>
      </Page>
    </Shell>
  );
}
