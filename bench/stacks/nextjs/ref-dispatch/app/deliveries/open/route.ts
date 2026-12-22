import { listOpen } from '@/lib/deliveries';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['admin', 'courier'], async () => json({ deliveries: await listOpen() }));
