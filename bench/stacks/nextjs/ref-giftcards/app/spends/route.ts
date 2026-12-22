import { body, endpoint, idempotencyKey, json } from '@/lib/http';
import { spend } from '@/lib/spends';

export const POST = endpoint(['customer'], async ({ req, caller }) =>
  json(await spend(caller.id!, idempotencyKey(req), await body(req)), 201),
);
