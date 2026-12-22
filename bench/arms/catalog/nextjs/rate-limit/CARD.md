Limits how many requests a key can make in a period. The count is in PostgreSQL (table `rate_limit_hits`), so all the processes share it. The window slides: no period of that length has more than `limit` allowed requests.

```ts
import { rateLimit, tooManyRequests } from '@/lib/rate-limit';

const result = await rateLimit({ name: 'login', key: email.toLowerCase(), limit: 5, windowSeconds: 60 });
if (!result.allowed) return tooManyRequests(result); // 429 with Retry-After
```

- `name` separates limits: the same key counts apart in each one. `result` also has `remaining` and `retryAfterSeconds`.
- Call it before opening a transaction. It accepts a client, but then the key stays locked until the transaction ends and a rollback undoes the count.
- Refused requests do not count.
- To limit by address, take it from the header that your proxy sets. A client can invent `x-forwarded-for`.

It does not include: limits above 1000 per window (it stores one timestamp per request), or a fallback when the database is down (it throws). It costs one write per request, so it does not protect from a flood: that belongs in the proxy.
