import { getCard, moveLastDay } from '@/lib/cards';
import { body, endpoint, json } from '@/lib/http';

export const GET = endpoint(['customer', 'admin'], async ({ caller, params }) => json(await getCard(caller, params.id)));

export const PATCH = endpoint(['admin'], async ({ req, params }) => json(await moveLastDay(params.id, await body(req))));
