import { app } from '@/lib/app';
import { f, fail, newToken, verifyPassword } from '@/lib/chassis';

export const POST = app.route({
  public: true,
  transaction: false, // the slow hash must not hold a connection
  idempotency: 'off', // the answer holds a token, and must not be stored
  body: { email: f.email(), password: f.text({ trim: false }) },
  handler: async ({ db, body }) => {
    const member = await db.first<{ id: string; password_hash: string }>`select id, password_hash from members where email = ${body.email}`;
    const right = await verifyPassword(body.password, member?.password_hash);
    if (!member || !right) fail(401, 'wrong_credentials', 'That email and password do not match.');
    const { token, hash } = newToken();
    await db.run`insert into sessions (token_hash, member_id, expires_at) values (${hash}, ${member.id}, now() + interval '12 hours')`;
    return Response.json({ token }, { status: 201 });
  },
});
