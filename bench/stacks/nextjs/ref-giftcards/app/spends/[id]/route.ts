import { endpoint, json } from '@/lib/http';
import { getSpend } from '@/lib/spends';

export const GET = endpoint(['customer', 'admin'], async ({ caller, params }) => json(await getSpend(caller, params.id)));
