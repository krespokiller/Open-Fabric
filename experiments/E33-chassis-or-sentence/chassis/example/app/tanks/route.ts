import { app, isManager } from '@/lib/app';
import { f } from '@/lib/chassis';

export const GET = app.route({
  handler: async ({ db }) => {
    const tanks = await db.rows`
      select t.id, t.name, t.capacity_grams, coalesce(sum(d.grams), 0) as grams
      from tanks t left join deliveries d on d.tank_id = t.id
      group by t.id order by t.name`;
    return Response.json({ tanks });
  },
});

export const POST = app.route({
  allow: isManager,
  body: { name: f.text({ max: 60 }), capacity_grams: f.int({ min: 1 }) },
  handler: async ({ db, body }) => {
    const tank = await db.first`
      insert into tanks (name, capacity_grams) values (${body.name}, ${body.capacity_grams}) returning id, name, capacity_grams`;
    return Response.json(tank, { status: 201 });
  },
});
