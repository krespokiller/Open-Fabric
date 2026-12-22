import { endpoint, json } from '@/lib/http';
import { availability } from '@/lib/rooms';

export const GET = endpoint(['admin', 'customer'], async ({ req, params }) =>
  json(await availability(params.id, new URL(req.url).searchParams.get('date'))),
);
