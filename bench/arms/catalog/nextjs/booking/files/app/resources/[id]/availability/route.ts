import { getAvailability } from '@/lib/booking/catalog';

export const dynamic = 'force-dynamic';

export const GET = async (req: Request, ctx: { params: Promise<{ id: string }> }) => getAvailability(req, (await ctx.params).id);
