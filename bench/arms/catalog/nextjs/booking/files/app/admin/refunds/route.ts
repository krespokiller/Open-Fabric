import { listRefundsDue } from '@/lib/booking/admin';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) => listRefundsDue(req);
