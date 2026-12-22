import { getAccount } from '@/lib/couriers';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['courier', 'admin'], async ({ caller, params }) => json(await getAccount(caller, params.id)));
