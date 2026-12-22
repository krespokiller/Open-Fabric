import { body, endpoint, json } from '@/lib/http';
import { createRoom, listRooms } from '@/lib/rooms';

export const POST = endpoint(['admin'], async ({ req }) => json(await createRoom(await body(req)), 201));

export const GET = endpoint(['admin', 'customer'], async () => json({ rooms: await listRooms() }));
