import mysql, { type Pool } from 'mysql2/promise'
import { parseCommissionPercent } from './finance-rules.js'

let pool: Pool | null = null
let migration: Promise<void> | null = null

export function db() {
  if (!pool) {
    const dsn = process.env.DATABASE_URL
    if (!dsn) throw new Error('DATABASE_URL no está configurada')
    const url = new URL(dsn)
    pool = mysql.createPool({
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, '')),
      charset: 'utf8mb4',
      ssl: { rejectUnauthorized: true },
      waitForConnections: true,
      connectionLimit: 10,
      maxIdle: 5,
      idleTimeout: 240_000,
      queueLimit: 0,
      enableKeepAlive: true,
    })
  }
  return pool
}

export async function ensureSchema() {
  if (!migration) migration = applySchema().catch((error) => { migration = null; throw error })
  return migration
}

async function applySchema() {
  const commission = parseCommissionPercent(process.env.COMISION_PORCENTAJE)
  const conn = await db().getConnection()
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS app_migrations (
      id VARCHAR(100) PRIMARY KEY,
      applied_at BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS users (
      open_id VARCHAR(191) PRIMARY KEY,
      email VARCHAR(320) NOT NULL DEFAULT '',
      name VARCHAR(191) NOT NULL DEFAULT 'Cliente',
      role VARCHAR(20) NOT NULL DEFAULT 'cliente',
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX users_email_idx (email),
      INDEX users_role_idx (role)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS team_access (
      email VARCHAR(320) PRIMARY KEY,
      role VARCHAR(20) NOT NULL,
      created_by VARCHAR(191) NOT NULL,
      created_at BIGINT NOT NULL,
      updated_at BIGINT NOT NULL,
      INDEX team_access_role_idx (role)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS settings (
      setting_key VARCHAR(80) PRIMARY KEY,
      setting_value BIGINT NOT NULL DEFAULT 0,
      updated_at BIGINT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS app_error_logs (
      id VARCHAR(64) PRIMARY KEY,
      area VARCHAR(80) NOT NULL,
      responsibility VARCHAR(120) NOT NULL,
      message TEXT NOT NULL,
      created_at BIGINT NOT NULL,
      INDEX error_logs_created_idx (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS media (
      id VARCHAR(64) PRIMARY KEY,
      owner_id VARCHAR(191) NOT NULL,
      purpose VARCHAR(32) NOT NULL,
      object_key VARCHAR(500) NOT NULL,
      mime VARCHAR(120) NOT NULL,
      bytes BIGINT NOT NULL,
      duration_seconds INT NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      INDEX media_owner_idx (owner_id),
      INDEX media_purpose_idx (purpose)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(191) NOT NULL,
      price BIGINT NOT NULL,
      photo_url TEXT NOT NULL,
      created_at BIGINT NOT NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      brand VARCHAR(191) NOT NULL DEFAULT '',
      stock INT NOT NULL DEFAULT 0,
      INDEX products_active_idx (active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS service_requests (
      id VARCHAR(64) PRIMARY KEY,
      client_id VARCHAR(191) NOT NULL,
      client_name VARCHAR(191) NOT NULL,
      status VARCHAR(24) NOT NULL DEFAULT 'enviada',
      client_video_id VARCHAR(64) NOT NULL,
      technician_video_id VARCHAR(64) NULL,
      visit_fee BIGINT NOT NULL DEFAULT 0,
      repair_price BIGINT NOT NULL DEFAULT 0,
      total_price BIGINT NOT NULL DEFAULT 0,
      created_at BIGINT NOT NULL,
      responded_at BIGINT NULL,
      INDEX requests_client_idx (client_id),
      INDEX requests_status_idx (status),
      INDEX requests_created_idx (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS payment_orders (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(191) NOT NULL,
      request_id VARCHAR(64) NULL,
      kind VARCHAR(20) NOT NULL,
      buy_order VARCHAR(32) NOT NULL UNIQUE,
      session_id VARCHAR(64) NOT NULL,
      tbk_token VARCHAR(128) NULL,
      return_origin VARCHAR(500) NOT NULL,
      items_json TEXT NULL,
      amount BIGINT NOT NULL,
      currency VARCHAR(8) NOT NULL DEFAULT 'CLP',
      status VARCHAR(24) NOT NULL DEFAULT 'pending',
      stock_reserved TINYINT(1) NOT NULL DEFAULT 0,
      response_code INT NULL,
      authorization_code VARCHAR(64) NULL,
      mp_preference_id VARCHAR(191) NULL,
      mp_payment_id VARCHAR(64) NULL,
      mp_status VARCHAR(32) NULL,
      mp_receipt_url TEXT NULL,
      commission_rate_bps INT NULL,
      developer_commission BIGINT NULL,
      reserve_rate_bps INT NULL,
      reserve_amount BIGINT NULL,
      technician_net BIGINT NULL,
      owner_net BIGINT NULL,
      created_at BIGINT NOT NULL,
      paid_at BIGINT NULL,
      INDEX payments_user_idx (user_id),
      INDEX payments_request_idx (request_id),
      INDEX payments_status_idx (status),
      INDEX payments_created_idx (created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS payment_receipts (
      id VARCHAR(64) PRIMARY KEY,
      payment_order_id VARCHAR(64) NOT NULL UNIQUE,
      user_id VARCHAR(191) NOT NULL,
      receipt_code VARCHAR(64) NOT NULL UNIQUE,
      amount BIGINT NOT NULL,
      kind VARCHAR(20) NOT NULL,
      request_id VARCHAR(64) NULL,
      issued_at BIGINT NOT NULL,
      INDEX receipts_user_idx (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
    await conn.query(`CREATE TABLE IF NOT EXISTS mercadopago_payments (
      mp_payment_id VARCHAR(64) PRIMARY KEY,
      order_id VARCHAR(64) NOT NULL,
      status VARCHAR(32) NOT NULL,
      amount BIGINT NOT NULL,
      currency_id VARCHAR(8) NOT NULL,
      receipt_url TEXT NULL,
      updated_at BIGINT NOT NULL,
      INDEX mp_payments_order_idx (order_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)

    const additions: Record<string, Array<[string, string]>> = {
      users: [
        ['rut', 'VARCHAR(12) NULL'],
        ['address', 'VARCHAR(500) NULL'],
        ['bathrooms', 'SMALLINT NULL'],
        ['hot_water_taps', 'SMALLINT NULL'],
      ],
      media: [
        ['expires_at', 'BIGINT NULL'],
        ['downloaded_at', 'BIGINT NULL'],
        ['uploaded_at', 'BIGINT NULL'],
      ],
      service_requests: [
        ['client_rut', 'VARCHAR(12) NULL'],
        ['client_address', 'VARCHAR(500) NULL'],
        ['bathrooms', 'SMALLINT NULL'],
        ['hot_water_taps', 'SMALLINT NULL'],
      ],
      products: [
        ['brand', "VARCHAR(191) NOT NULL DEFAULT ''"],
        ['stock', 'INT NOT NULL DEFAULT 0'],
      ],
      payment_orders: [
        ['stock_reserved', 'TINYINT(1) NOT NULL DEFAULT 0'],
        ['mp_preference_id', 'VARCHAR(191) NULL'],
        ['mp_payment_id', 'VARCHAR(64) NULL'],
        ['mp_status', 'VARCHAR(32) NULL'],
        ['mp_receipt_url', 'TEXT NULL'],
        ['commission_rate_bps', 'INT NULL'],
        ['developer_commission', 'BIGINT NULL'],
        ['reserve_rate_bps', 'INT NULL'],
        ['reserve_amount', 'BIGINT NULL'],
        ['technician_net', 'BIGINT NULL'],
        ['owner_net', 'BIGINT NULL'],
      ],
    }
    for (const [table, columns] of Object.entries(additions)) {
      for (const [column, definition] of columns) {
        const [found] = await conn.execute<mysql.RowDataPacket[]>(
          'SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?',
          [table, column],
        )
        if (!found.length) await conn.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
      }
    }
    await conn.execute(`UPDATE payment_orders SET commission_rate_bps=?,
      developer_commission=FLOOR(amount * ? / 10000), owner_net=amount-FLOOR(amount * ? / 10000)
      WHERE status='authorized' AND developer_commission IS NULL`, [commission.commissionRateBps, commission.commissionRateBps, commission.commissionRateBps])
    // Legacy authorized orders retain their historical two-way split: reserve is zero.
    await conn.execute(`UPDATE payment_orders SET reserve_rate_bps=0,reserve_amount=0,
      technician_net=COALESCE(owner_net,amount-COALESCE(developer_commission,0))
      WHERE status='authorized' AND reserve_rate_bps IS NULL`)
    const [mediaMigration] = await conn.execute<mysql.RowDataPacket[]>('SELECT id FROM app_migrations WHERE id=?', ['2026-12-10-media-upload-completion'])
    if (mediaMigration.length === 0) {
      await conn.query(`UPDATE media SET expires_at=COALESCE(expires_at,created_at+432000000),uploaded_at=created_at
        WHERE purpose IN ('client-video','tech-video') AND uploaded_at IS NULL`)
      await conn.execute('INSERT INTO app_migrations (id,applied_at) VALUES (?,?)', ['2026-12-10-media-upload-completion', Date.now()])
    }
    const now = Date.now()
    const ownerEmail = 'donsordocalefon@gmail.com'
    const developerEmail = 'andreheredia.oficial@gmail.com'
    await conn.execute(
      'INSERT INTO team_access (email,role,created_by,created_at,updated_at) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE role=VALUES(role),updated_at=VALUES(updated_at)',
      [ownerEmail, 'tecnico', 'system', now, now],
    )
    if (developerEmail) await conn.execute('DELETE FROM team_access WHERE email=?', [developerEmail])
    await conn.execute('INSERT IGNORE INTO settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)', ['domicilio', 0, now])
    await conn.execute('INSERT IGNORE INTO settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)', ['reparacion_base', 0, now])

    const [rows] = await conn.execute<mysql.RowDataPacket[]>('SELECT id FROM app_migrations WHERE id = ?', ['2026-12-08-operational-core'])
    if (rows.length === 0) {
      const products = [
        ['termocupla', 'Termocupla universal', 12990, '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-1.webp', '', 0],
        ['valvula', 'Válvula de seguridad', 24990, '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-2.webp', '', 0],
        ['kit', 'Kit de instalación', 18990, '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-3.webp', '', 0],
        ['anodo', 'Ánodo de magnesio', 9990, '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-4.webp', '', 0],
      ] as const
      for (const [id, name, price, photo, brand, stock] of products) {
        await conn.execute(
          'INSERT IGNORE INTO products (id, name, price, photo_url, created_at, active, brand, stock) VALUES (?, ?, ?, ?, ?, 1, ?, ?)',
          [id, name, price, photo, now, brand, stock],
        )
      }
      await conn.execute('INSERT INTO app_migrations (id, applied_at) VALUES (?, ?)', ['2026-12-08-operational-core', now])
    }
  } finally {
    conn.release()
  }
}

export async function getPricing() {
  await ensureSchema()
  const [rows] = await db().query<mysql.RowDataPacket[]>('SELECT setting_key, setting_value FROM settings WHERE setting_key IN (?, ?)', ['domicilio', 'reparacion_base'])
  const values = Object.fromEntries(rows.map((row) => [String(row.setting_key), Number(row.setting_value)]))
  return { domicilio: values.domicilio ?? 0, reparacion: values.reparacion_base ?? 0 }
}
