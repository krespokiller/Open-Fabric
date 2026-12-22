import { paymentsWebhook } from '@/lib/booking/webhook';

export const POST = (req: Request) => paymentsWebhook(req);
