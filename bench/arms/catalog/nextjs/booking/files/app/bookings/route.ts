import { createBooking, listBookings } from '@/lib/booking/bookings';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) => listBookings(req);
export const POST = (req: Request) => createBooking(req);
