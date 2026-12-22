import { report } from '@/lib/cards';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['admin'], async () => json(await report()));
