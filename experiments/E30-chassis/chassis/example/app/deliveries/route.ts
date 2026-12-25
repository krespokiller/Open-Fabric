import { app, isManager, ZONE } from '@/lib/app';
import { addDays, f, fail, instantAt, sql } from '@/lib/chassis';
import { CENTS_PER_KILO, columns, type Delivery } from '@/lib/deliveries';

export const GET = app.route({
  query: { day: f.optional(f.date()), limit: f.optional(f.int({ min: 1, max: 100 }), 50), offset: f.optional(f.int({ min: 0 }), 0) },
  handler: async ({ db, user, query: { day, limit, offset } }) => {
    const mine = isManager(user) ? sql`` : sql`and member_id = ${user.id}`;
    const thatDay = day
      ? sql`and delivered_at >= ${instantAt(day, '00:00', ZONE)} and delivered_at < ${instantAt(addDays(day, 1), '00:00', ZONE)}`
      : sql``;
    const deliveries = await db.rows<Delivery>`
      select ${columns} from deliveries where true ${mine} ${thatDay}
      order by delivered_at desc, id limit ${limit} offset ${offset}`;
    return Response.json({ deliveries });
  },
});

export const POST = app.route({
  body: { tank_id: f.uuid(), grade: f.oneOf('rosemary', 'heather', 'mixed'), grams: f.int({ min: 1, max: 900_000 }) },
  handler: async ({ db, user, body }) => {
    const tank = await db.first<{ free: number }>`
      select capacity_grams - coalesce((select sum(grams) from deliveries where tank_id = t.id), 0) as free
      from tanks t where id = ${body.tank_id}`;
    if (!tank) fail(422, 'unknown_tank', 'There is no such tank.', { tank_id: 'does not exist' });
    if (body.grams > tank.free) fail(409, 'tank_full', `Only ${tank.free} grams fit.`);
    const amount = Math.round((body.grams * CENTS_PER_KILO[body.grade]) / 1000);
    const delivery = await db.first<Delivery>`
      insert into deliveries (member_id, tank_id, grade, grams, amount_cents)
      values (${user.id}, ${body.tank_id}, ${body.grade}, ${body.grams}, ${amount}) returning ${columns}`;
    return Response.json(delivery, { status: 201 });
  },
});
