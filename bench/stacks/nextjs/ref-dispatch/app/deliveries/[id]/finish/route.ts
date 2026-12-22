import { finish } from '@/lib/deliveries';
import { body, endpoint, json } from '@/lib/http';

export const POST = endpoint(['courier'], async ({ req, caller, params }) => json(await finish(caller.id!, params.id, await body(req))));
