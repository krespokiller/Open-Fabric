import { createRoom, listRooms } from '@/lib/booking/catalog';

export const dynamic = 'force-dynamic';

export const GET = (req: Request) => listRooms(req);
export const POST = (req: Request) => createRoom(req);
