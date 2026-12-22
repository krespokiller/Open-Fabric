import { getDelivery } from '@/lib/deliveries';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['courier', 'admin'], async ({ caller, params }) => json(await getDelivery(caller, params.id)));
