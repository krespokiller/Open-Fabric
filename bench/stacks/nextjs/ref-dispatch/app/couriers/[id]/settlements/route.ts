import { settle } from '@/lib/couriers';
import { body, endpoint, idempotencyKey, json } from '@/lib/http';

export const POST = endpoint(['admin'], async ({ req, params }) =>
  json(await settle(params.id, idempotencyKey(req), await body(req)), 201),
);
