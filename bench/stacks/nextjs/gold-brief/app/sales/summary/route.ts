import { salesSummary } from '@/lib/of/handlers';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) => salesSummary(req);
