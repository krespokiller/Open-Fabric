import { app } from '@/lib/app';

export const GET = app.route({
  public: true,
  handler: async ({ db }) => {
    await db.run`select 1`;
    return Response.json({ ok: true });
  },
});
