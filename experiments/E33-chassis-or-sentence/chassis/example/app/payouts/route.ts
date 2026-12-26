import { app, isManager } from '@/lib/app';
import { f, fail, percentOf } from '@/lib/chassis';

const FEE_PERCENT = 3.5;

export const POST = app.route({
  allow: isManager,
  idempotency: 'required',
  body: { member_id: f.uuid() },
  handler: async ({ db, body, afterCommit }) => {
    const { gross } = await db.oneOr404<{ gross: number }>`
      select coalesce(sum(amount_cents), 0) as gross from deliveries where member_id = ${body.member_id} and payout_id is null`;
    if (gross === 0) fail(409, 'nothing_owed', 'Nothing is owed to this member.');
    const fee = percentOf(gross, FEE_PERCENT);
    const payout = await db.oneOr404<{ id: string; number: number }>`
      insert into payouts (number, member_id, gross_cents, fee_cents, net_cents)
      values ((select coalesce(max(number), 0) + 1 from payouts), ${body.member_id}, ${gross}, ${fee}, ${gross - fee})
      returning id, number, member_id, gross_cents, fee_cents, net_cents, paid_at`;
    await db.run`update deliveries set payout_id = ${payout.id} where member_id = ${body.member_id} and payout_id is null`;
    afterCommit(() => console.log(`payout ${payout.number}: the letter to the member would go out now`));
    return Response.json(payout, { status: 201 });
  },
});
