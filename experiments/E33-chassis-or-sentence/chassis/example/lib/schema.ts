import { hashPassword, type Step } from '@/lib/chassis';

export const schema: Step[] = [
  `create table members (
     id uuid primary key default gen_random_uuid(),
     email text not null constraint members_email_once unique,
     name text not null,
     role text not null default 'member' check (role in ('member', 'manager')),
     password_hash text not null
   );
   create table sessions (
     token_hash text primary key,
     member_id uuid not null references members,
     expires_at timestamptz not null
   );
   create table tanks (
     id uuid primary key default gen_random_uuid(),
     name text not null constraint tanks_name_once unique,
     capacity_grams integer not null check (capacity_grams > 0)
   );
   create table payouts (
     id uuid primary key default gen_random_uuid(),
     number integer not null unique,
     member_id uuid not null references members,
     gross_cents bigint not null,
     fee_cents bigint not null,
     net_cents bigint not null check (net_cents = gross_cents - fee_cents),
     paid_at timestamptz not null default now()
   );
   create table deliveries (
     id uuid primary key default gen_random_uuid(),
     member_id uuid not null references members,
     tank_id uuid not null references tanks,
     grade text not null,
     grams integer not null check (grams > 0),
     amount_cents integer not null check (amount_cents >= 0),
     payout_id uuid references payouts,
     delivered_at timestamptz not null default now()
   );
   create index on deliveries (member_id, delivered_at);`,

  async (db) => {
    const password = process.env.MANAGER_PASSWORD;
    if (!password) throw new Error('MANAGER_PASSWORD is missing');
    await db.run`insert into members (email, name, role, password_hash)
      values ('ada@colmena.test', 'Ada', 'manager', ${await hashPassword(password)})`;
  },
];
