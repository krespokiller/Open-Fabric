Sends a CSV download of any size without loading it in memory. Fields are quoted when needed, and text that a spreadsheet would run as a formula gets an apostrophe in front.

```ts
import { csvResponse, queryRows } from '@/lib/csv-export';

type Order = { id: string; total: string; created_at: Date };

export async function GET(request: Request) {
  // Check permissions and parameters here: errors after this point cut the download.
  const rows = queryRows<Order>('SELECT id, total, created_at FROM orders WHERE status = $1 ORDER BY id', ['paid']);
  return csvResponse('orders.csv', [
    { header: 'Order', value: (order) => order.id },
    { header: 'Total', value: (order) => order.total },
    { header: 'Date', value: (order) => order.created_at },
  ], rows);
}
```

- `queryRows` reads with a cursor in a read-only transaction and holds one connection until the download ends, is cancelled, or takes more than a minute to read 500 rows (then it is cut). These connections are apart from `pool`, 3 per process (`MAX_EXPORTS`), so slow downloads do not stop the service: more downloads wait their turn. Do not query the database inside `value`: use a JOIN.
- `csvResponse` also takes an array or any async iterable. `csvField` formats one value.
- Dates are written in ISO 8601 (UTC), objects as JSON, null as empty. A phone such as `+34600...` gets the apostrophe; plain negative numbers do not.

It does not include: another separator (Excel in some languages expects `;`), or an error status when the query fails after the start: the browser shows a failed download.
