import { Pool, type PoolClient, type QueryResult } from 'pg'

export type CompatResult = { affectedRows: number; insertId?: string }
type QueryTuple<T> = [T, CompatResult]

let pool: Pool | null = null

function connectionString() {
  const value = process.env.SUPABASE_DB_URL?.trim() || process.env.DATABASE_URL?.trim()
  if (!value) throw new Error('SUPABASE_DB_URL no está configurada. Usa la connection string PostgreSQL de Supabase (pooler recomendado en Vercel).')
  return value
}

function pgPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: connectionString(),
      ssl: process.env.SUPABASE_DB_SSL === 'false' ? false : { rejectUnauthorized: false },
      max: Number(process.env.PG_POOL_MAX || 5),
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    })
    pool.on('error', (error) => console.error('Postgres pool error:', error.message))
  }
  return pool
}

function convertSql(input: string) {
  let sql = input.replace(/`/g, '')
  let out = ''
  let index = 0
  let quote: "'" | '"' | null = null
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i]
    if (quote) {
      out += char
      if (char === quote && sql[i + 1] === quote) out += sql[++i]
      else if (char === quote && sql[i - 1] !== '\\') quote = null
      continue
    }
    if (char === "'" || char === '"') { quote = char; out += char; continue }
    if (char === '?') out += `$${++index}`
    else out += char
  }
  return out
}

async function query<T = any[]>(client: Pool | PoolClient, sql: string, values: unknown[] = []): Promise<QueryTuple<T>> {
  const result: QueryResult = await client.query(convertSql(sql), values)
  const rows = result.rows as unknown as T
  const meta: CompatResult = { affectedRows: result.rowCount || 0 }
  // FIX: MySQL compat — algunos endpoints hacen const [result] = ... y leen result.affectedRows.
  // PostgreSQL entrega rows como array (vacío en UPDATE/DELETE). Añadimos affectedRows al array.
  if (rows && typeof rows === 'object') {
    try { (rows as any).affectedRows = meta.affectedRows } catch {}
  }
  return [rows, meta]
}

function makeConnection(client: PoolClient) {
  return {
    execute: <T = any[]>(sql: string, values: unknown[] = []) => query<T>(client, sql, values),
    query: <T = any[]>(sql: string, values: unknown[] = []) => query<T>(client, sql, values),
    beginTransaction: async () => { await client.query('BEGIN') },
    commit: async () => { await client.query('COMMIT') },
    rollback: async () => { await client.query('ROLLBACK') },
    release: () => client.release(),
  }
}

export function db() {
  const p = pgPool()
  return {
    query: <T = any[]>(sql: string, values: unknown[] = []) => query<T>(p, sql, values),
    execute: <T = any[]>(sql: string, values: unknown[] = []) => query<T>(p, sql, values),
    getConnection: async () => makeConnection(await p.connect()),
    end: () => p.end(),
  }
}

export async function ensureSchema() {
  await pgPool().query('SELECT 1')
}

export async function getPricing() {
  const [rows] = await db().query<Array<{ setting_key: string; setting_value: string | number }>>(
    'SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?, ?)',
    ['domicilio', 'reparacion_base'],
  )
  const values = Object.fromEntries(rows.map((row) => [row.setting_key, Number(row.setting_value)]))
  return { domicilio: values.domicilio ?? 0, reparacion: values.reparacion_base ?? 0 }
}
