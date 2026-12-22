import { createCustomer } from '@/lib/customers';
import { body, endpoint, json } from '@/lib/http';

export const POST = endpoint(['admin'], async ({ req }) => json(await createCustomer(await body(req)), 201));
