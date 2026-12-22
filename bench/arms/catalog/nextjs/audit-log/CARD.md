Records who did what to which entity, with its values before and after, in the table `audit_entries`. A trigger refuses UPDATE, DELETE and TRUNCATE on it.

```ts
import { auditHistory, recordAudit } from '@/lib/audit-log';

// Inside the transaction that makes the change:
const before = (await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [id])).rows[0];
const after = (await client.query("UPDATE orders SET status = 'cancelled' WHERE id = $1 RETURNING *", [id])).rows[0];
await recordAudit(client, { actor: userId, action: 'order.cancel', entityType: 'order', entityId: id, before, after });

// Later:
const entries = await auditHistory({ entityType: 'order', entityId: id, limit: 50 }); // newest first
```

- It needs the client of your transaction: if the change is rolled back, so is the entry.
- `actor`, `action`, `entityType` and `entityId` are non-empty strings: convert numeric ids with `String(id)`.
- Properties named `password`, `secret`, `token`, `api_key`, `authorization`, or ending in `_hash`, `_secret` or `_token`, are saved as `[redacted]`. The list is `SENSITIVE`, at the top of the file.

It does not include: routes, a computed difference, removal of personal data, or protection from the owner of the database, who can drop the trigger.
