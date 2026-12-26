import { app, isManager } from '@/lib/app';
import { f, hashPassword } from '@/lib/chassis';

export const POST = app.route({
  allow: isManager,
  body: { email: f.email(), name: f.text({ max: 100 }), password: f.text({ min: 8, max: 200, trim: false }) },
  handler: async ({ db, body }) => {
    const member = await db.first`
      insert into members (email, name, password_hash) values (${body.email}, ${body.name}, ${await hashPassword(body.password)})
      returning id, email, name, role`;
    return Response.json(member, { status: 201 });
  },
});
