import { app, isManager, ZONE } from '@/lib/app';
import { f, fail, localDay, type Db } from '@/lib/chassis';
import { columns, type Delivery } from '@/lib/deliveries';
import type { Member } from '@/lib/app';

/** The delivery, if this person may see it: that of another member does not exist. */
const visible = (db: Db, id: string, user: Member) => db.oneOr404<Delivery>`
  select ${columns} from deliveries where id = ${id} and (member_id = ${user.id} or ${isManager(user)})`;

export const GET = app.route({
  params: { id: f.uuid() },
  handler: async ({ db, user, params }) => Response.json(await visible(db, params.id, user)),
});

export const DELETE = app.route({
  params: { id: f.uuid() },
  handler: async ({ db, user, params }) => {
    const delivery = await visible(db, params.id, user);
    if (delivery.payout_id) fail(409, 'already_paid', 'It is already paid.');
    if (localDay(delivery.delivered_at, ZONE) !== localDay(new Date(), ZONE)) fail(409, 'too_late', 'Only on the day it was made.');
    await db.run`delete from deliveries where id = ${params.id}`;
    return new Response(null, { status: 204 });
  },
});
