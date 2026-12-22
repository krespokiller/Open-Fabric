import { createCourier } from '@/lib/couriers';
import { body, endpoint, json } from '@/lib/http';

export const POST = endpoint(['admin'], async ({ req }) => json(await createCourier(await body(req)), 201));
