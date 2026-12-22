Makes a POST safe to repeat. The handler runs once per caller and key, in one transaction with the record of its answer (table `idempotent_requests`). Simultaneous repeats wait for the first one and get the same status and body, with the header `Idempotent-Replayed: true`.

```ts
import { IdempotencyError, idempotencyKey, idempotent } from '@/lib/idempotency';

try {
  const key = idempotencyKey(request); // 400 when the header is missing
  const body = await request.json();   // validate it here, before running the handler
  return await idempotent({ caller: userId, key, operation: 'POST /orders', body }, async (client) => {
    const { rows } = await client.query('INSERT INTO orders (...) VALUES (...) RETURNING id', [...]);
    return { status: 201, body: { id: rows[0].id } };
  });
} catch (error) {
  if (error instanceof IdempotencyError) return error.toResponse();
  throw error;
}
```

- Returning any status, also a 4xx, commits and is replayed. Throwing rolls everything back and leaves the key free. To refuse a request after writing something, throw.
- The same key with another body or operation gets 422. Put the ids of the path in `operation`.
- In the handler use only its `client`, never `pool`, and do not call external services: the transaction stays open and repeats are waiting.

It does not include: replay of response headers, or automatic deletion of old keys (call `forgetOlderThan(days)` from a scheduled job).
