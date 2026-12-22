import { buyCard } from '@/lib/cards';
import { body, endpoint, idempotencyKey, json } from '@/lib/http';

export const POST = endpoint(['customer'], async ({ req, caller }) =>
  json(await buyCard(caller.id!, idempotencyKey(req), await body(req)), 201),
);
