import { createCustomer } from '@/lib/booking/catalog';

export const POST = (req: Request) => createCustomer(req);
