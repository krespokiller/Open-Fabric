import { getBooking } from '@/lib/bookings';
import { endpoint, json } from '@/lib/http';

export const GET = endpoint(['customer', 'admin'], async ({ caller, params }) => json(await getBooking(caller, params.id)));
