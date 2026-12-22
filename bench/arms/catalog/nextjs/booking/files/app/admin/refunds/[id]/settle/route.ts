import { settleRefund } from '@/lib/booking/admin';

export const POST = async (req: Request, ctx: { params: Promise<{ id: string }> }) => settleRefund(req, (await ctx.params).id);
