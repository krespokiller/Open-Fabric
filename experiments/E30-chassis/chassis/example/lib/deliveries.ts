import { sql } from '@/lib/chassis';

export interface Delivery {
  id: string;
  member_id: string;
  tank_id: string;
  grade: string;
  grams: number;
  amount_cents: number;
  payout_id: string | null;
  delivered_at: Date;
}

export const columns = sql`id, member_id, tank_id, grade, grams, amount_cents, payout_id, delivered_at`;
export const CENTS_PER_KILO = { rosemary: 1150, heather: 1390, mixed: 875 } as const;
