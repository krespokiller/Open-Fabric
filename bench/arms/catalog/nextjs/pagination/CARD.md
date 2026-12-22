Pages through a SELECT with `?limit=` and `?cursor=`. The cursor holds the position of the last row, so every page costs the same and rows added or deleted meanwhile do not repeat or hide others.

```ts
import { PageError, pageRequest, paginate } from '@/lib/pagination';

try {
  const page = await paginate<Order>({
    sql: 'SELECT id, total, created_at FROM orders WHERE customer_id = $1', // no ORDER BY, no LIMIT
    params: [customerId],
    sort: { columns: [{ name: 'created_at', type: 'timestamptz' }, { name: 'id', type: 'bigint' }], direction: 'desc' },
    page: pageRequest(request.url, { defaultLimit: 20, maxLimit: 100 }),
  });
  return Response.json(page); // { items, nextCursor }: nextCursor is null on the last page
} catch (error) {
  if (error instanceof PageError) return error.toResponse(); // 400
  throw error;
}
```

- The sort columns must be in the SELECT and not nullable, and the last one must be unique.
- Create an index on the filter and the sort columns, here `(customer_id, created_at, id)`.
- In a transaction, pass its client as the second argument.

It does not include: a total count, previous pages, or different directions per column. The cursor is encoded, not signed: it holds the sort values of the last row, and permissions must be in the `sql`.
