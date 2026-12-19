import type Database from '../../../sqlite/sync-database'

/** Operation rows with keys read as bytes: node:sqlite truncates TEXT at NUL, which separates the caller and id. */
export function readAgentSessionOperationKeyRows(
  db: Database
): { key: string | null; rowJson: string | null }[] {
  return db
    .prepare(
      'SELECT CAST(operation_key AS BLOB) AS operation_key, row_json FROM agent_session_operations ORDER BY rowid'
    )
    .all()
    .map((row) => ({
      key:
        row.operation_key instanceof Uint8Array
          ? Buffer.from(row.operation_key).toString('utf8')
          : null,
      rowJson: typeof row.row_json === 'string' ? row.row_json : null
    }))
}
