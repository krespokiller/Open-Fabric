import { report } from '@/lib/deliveries';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['admin'], async ({ req }) => json(await report(new URL(req.url).searchParams.get('date'))));
