import { bearer, createApp, hashToken } from '@/lib/chassis';
import { pool } from '@/lib/db';
import { schema } from '@/lib/schema';

export interface Member {
  id: string;
  name: string;
  role: 'member' | 'manager';
}

export const ZONE = 'Europe/Madrid';
export const isManager = (member: Member) => member.role === 'manager';

export const app = createApp({
  pool,
  schema,
  authenticate: async (request, db) => {
    const token = bearer(request);
    if (!token) return null;
    const member = await db.first<Member>`
      select m.id, m.name, m.role from sessions s join members m on m.id = s.member_id
      where s.token_hash = ${hashToken(token)} and s.expires_at > now()`;
    return member ?? null;
  },
  constraints: {
    members_email_once: [409, 'email_taken', 'There is already a member with that email.'],
    tanks_name_once: [409, 'name_taken', 'There is already a tank with that name.'],
  },
});
