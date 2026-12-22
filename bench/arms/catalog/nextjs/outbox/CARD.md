Calls an external HTTP service when your transaction commits, and only then. The call is recorded in the table `outbox_messages` and a loop in the server sends it within about a second, with up to 10 attempts and growing delays. Several processes can run at once.

```ts
const client = await pool.connect();
try {
  await client.query('BEGIN');
  const paid = await client.query("UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'pending'", [id]);
  if (paid.rowCount === 1) { // each enqueue is another call: without this, repeating the request ships twice
    await enqueue(client, { kind: 'shipment', ref: id, url: `${process.env.COURIER_URL}/shipments`, body: { order: id } });
  }
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

- Adapt two functions in `lib/outbox/index.ts`: `secretHeaders` (authorization of the service) and `onSettled` (what to do when a call ends as `sent` or `dead`, such as saving the answer).
- The first `enqueue` starts the loop. To also send what was pending after a restart, call `startOutbox()` in `register()` of `instrumentation.ts`, importing it there with `await import('@/lib/outbox')` when `process.env.NEXT_RUNTIME === 'nodejs'`.
- Network errors, 5xx, 408, 425 and 429 are retried. So is 409 after the first attempt: the service may still be working on the earlier one. Any other 3xx or 4xx ends as `dead` at once.
- `dead` does not prove that the service did nothing: an attempt that timed out may have worked. Ask the service before you refund or send again.
- A call can arrive twice if a process dies halfway. Each attempt carries the same `Idempotency-Key`: the service should discard repeats.

It does not include: order between calls, `Retry-After`, deletion of old rows, or delivery on serverless platforms (there, call `deliverDue()` from a scheduled job).
