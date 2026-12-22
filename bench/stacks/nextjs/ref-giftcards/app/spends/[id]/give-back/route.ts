import { body, endpoint, idempotencyKey, json } from '@/lib/http';
import { giveBack } from '@/lib/spends';

export const POST = endpoint(['admin'], async ({ req, params }) =>
  json(await giveBack(params.id, idempotencyKey(req), await body(req))),
);
