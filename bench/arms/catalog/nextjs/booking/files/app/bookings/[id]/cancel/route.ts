import { cancelBooking } from '@/lib/booking/bookings';

export const POST = async (req: Request, ctx: { params: Promise<{ id: string }> }) => cancelBooking(req, (await ctx.params).id);
