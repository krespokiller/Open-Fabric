import { report } from '@/lib/bookings';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['admin'], async ({ req }) => {
  const query = new URL(req.url).searchParams;
  return json(await report(query.get('from'), query.get('to')));
});
