import { cancel } from '@/lib/deliveries';
import { endpoint, json } from '@/lib/http';

export const POST = endpoint(['admin'], async ({ params }) => json(await cancel(params.id)));
