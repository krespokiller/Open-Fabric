import { getBooking } from '@/lib/booking/bookings';

export const dynamic = 'force-dynamic';

export const GET = async (req: Request, ctx: { params: Promise<{ id: string }> }) => getBooking(req, (await ctx.params).id);
