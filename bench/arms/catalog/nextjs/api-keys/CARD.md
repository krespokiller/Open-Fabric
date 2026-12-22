Authentication with `Authorization: Bearer <key>` for two kinds of caller: the admin, whose key is the environment variable `ADMIN_API_KEY`, and people, who have keys in the table `person_api_keys`. Only the SHA-256 of a personal key is stored, and keys are compared in constant time.

```ts
import { AuthError, createKey, requireAdmin, requirePerson } from '@/lib/api-keys';

export async function GET(request: Request) {
  try {
    const { ownerId } = await requirePerson(request); // your own id for the person
    return Response.json({ ownerId });
  } catch (error) {
    if (error instanceof AuthError) return error.toResponse(); // 401 or 403
    throw error;
  }
}
```

- `createKey(ownerId)` returns `{ id, key }`. Show `key` to the person then: it cannot be read again. `revokeKey(id)` cancels it.
- `requireCaller` accepts both kinds, and `authenticate` returns null instead of throwing.
- Inside a transaction, pass its client as the last argument, for example to create a person and their key together.
- If `ADMIN_API_KEY` is not set, nobody is admin.

It does not include: routes, a table of people (`ownerId` is any string), expiry dates, scopes, or a limit of failed attempts.
