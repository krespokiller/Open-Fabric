import { createDelivery } from '@/lib/deliveries';
import { body, endpoint, idempotencyKey, json } from '@/lib/http';

export const POST = endpoint(['admin'], async ({ req }) => json(await createDelivery(idempotencyKey(req), await body(req)), 201));
