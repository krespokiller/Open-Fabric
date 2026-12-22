import { getBalance } from '@/lib/cards';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['admin', 'customer'], async ({ params }) => json(await getBalance(params.code)));
