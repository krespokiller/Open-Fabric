import type { PoolClient } from 'pg';
import { pool } from '@/lib/db';

// Values of properties with these names are never written, at any depth. Add the ones of your project.
const SENSITIVE = /^authorization$|(password|passwd|secret|token|hash|api_?key)$/i;

const SCHEMA = `
  SELECT pg_advisory_xact_lock(727401);
  CREATE TABLE IF NOT EXISTS audit_entries (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at timestamptz NOT NULL DEFAULT clock_timestamp(),
    actor text NOT NULL,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id text NOT NULL,
    before jsonb,
    after jsonb
  );
  CREATE INDEX IF NOT EXISTS audit_entries_entity ON audit_entries (entity_type, entity_id, id);
  CREATE OR REPLACE FUNCTION audit_entries_append_only() RETURNS trigger LANGUAGE plpgsql AS
    $f$ BEGIN RAISE EXCEPTION 'audit_entries is append-only'; END $f$;
  DO $do$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger
                   WHERE tgname = 'audit_entries_append_only' AND tgrelid = 'audit_entries'::regclass) THEN
      CREATE TRIGGER audit_entries_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_entries
        FOR EACH STATEMENT EXECUTE FUNCTION audit_entries_append_only();
    END IF;
  END $do$;`;

let created = false;
let creating: Promise<void> | undefined;

/** Creates the table on first use. Inside a transaction, pass its client. */
export async function ready(client?: PoolClient): Promise<void> {
  if (created) return;
  if (client) {
    // Not remembered: the caller may still roll back.
    const { rows } = await client.query("SELECT to_regclass('audit_entries') AS found");
    if (!rows[0].found) await client.query(SCHEMA);
    return;
  }
  creating ??= pool.query(SCHEMA).then(
    () => { created = true; },
    (error) => { creating = undefined; throw error; },
  );
  return creating;
}

export type AuditEntry = {
  /** Who: a user id, a key id, "admin", "system". Take it from the authentication, never from the body. */
  actor: string;
  /** What: "order.cancel". */
  action: string;
  entityType: string;
  entityId: string;
  /** The entity before and after. Leave out `before` in a creation and `after` in a deletion. */
  before?: unknown;
  after?: unknown;
};

/**
 * Writes an entry in the transaction that makes the change, so that there is never one without the other.
 * Read `before` in the same transaction with SELECT ... FOR UPDATE.
 */
export async function recordAudit(client: PoolClient, entry: AuditEntry): Promise<void> {
  const { actor, action, entityType, entityId } = entry;
  for (const [name, value] of Object.entries({ actor, action, entityType, entityId })) {
    if (typeof value !== 'string' || !value) throw new TypeError(`audit: ${name} must be a non-empty string`);
  }
  await ready(client);
  await client.query(
    `INSERT INTO audit_entries (actor, action, entity_type, entity_id, before, after)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actor, action, entityType, entityId, toJson(entry.before), toJson(entry.after)],
  );
}

function toJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return JSON.stringify(value, (name, inner) => {
    if (SENSITIVE.test(name)) return '[redacted]';
    if (typeof inner === 'bigint') return inner.toString();
    // PostgreSQL does not accept the NUL character or half an emoji in jsonb.
    return typeof inner === 'string' ? inner.replaceAll('\0', '').toWellFormed() : inner;
  });
}

export type StoredAuditEntry = Required<AuditEntry> & { id: string; at: Date };

/** The history of one entity, newest first. For the next page, pass the last id as `beforeId`. */
export async function auditHistory(
  entity: { entityType: string; entityId: string; limit?: number; beforeId?: string },
  client?: PoolClient,
): Promise<StoredAuditEntry[]> {
  await ready(client);
  const { rows } = await (client ?? pool).query<StoredAuditEntry>(
    `SELECT id, at, actor, action, entity_type AS "entityType", entity_id AS "entityId", before, after
     FROM audit_entries
     WHERE entity_type = $1 AND entity_id = $2 AND ($3::bigint IS NULL OR id < $3)
     ORDER BY id DESC LIMIT $4`,
    [entity.entityType, entity.entityId, entity.beforeId ?? null, Math.min(entity.limit ?? 50, 500)],
  );
  return rows;
}
