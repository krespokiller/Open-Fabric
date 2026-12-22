import { take } from '@/lib/deliveries';
import { endpoint, json } from '@/lib/http';

export const POST = endpoint(['courier'], async ({ caller, params }) => json(await take(caller.id!, params.id)));
