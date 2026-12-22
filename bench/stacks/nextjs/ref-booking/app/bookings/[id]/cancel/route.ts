import { cancelBooking } from '@/lib/bookings';
import { endpoint, json } from '@/lib/http';

export const POST = endpoint(['customer', 'admin'], async ({ caller, params }) => json(await cancelBooking(caller, params.id)));
