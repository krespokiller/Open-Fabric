import { createBooking, listBookings } from '@/lib/bookings';
import { body, endpoint, idempotencyKey, json } from '@/lib/http';

export const POST = endpoint(['customer'], async ({ req, caller }) =>
  json(await createBooking(caller.id!, idempotencyKey(req), await body(req)), 201),
);

export const GET = endpoint(['customer'], async ({ caller }) => json({ bookings: await listBookings(caller.id!) }));
