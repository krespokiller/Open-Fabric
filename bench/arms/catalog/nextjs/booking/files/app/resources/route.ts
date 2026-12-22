import { createResource, listResources } from '@/lib/booking/catalog';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) => listResources(req);
export const POST = (req: Request) => createResource(req);
