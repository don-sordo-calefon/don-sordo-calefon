// @ts-nocheck
import express, { type Request, type Response, type NextFunction } from 'express'
import { randomBytes, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { db, ensureSchema, getPricing } from './db.js'
import { expiresAtFrom, inspectSilentVideo, MIN_CLIENT_VIDEO_SECONDS } from './video-validation.js'
import { normalizeStoreOrder } from './store-rules.js'
import { internalMercadoPagoStatus, matchesMercadoPagoOrder, trustedMercadoPagoLink, verifyMercadoPagoSignature, type MercadoPagoPayment } from './mercadopago-rules.js'
import { parseCommissionPercent, parseReservePercent, splitApprovedAmount } from './finance-rules.js'
import { supabaseForAdmin, supabaseForUser } from './supabase.js'

type StaffRole = 'tecnico' | 'admin'
type AppUser = { openId: string; email: string; name: string; role: 'cliente' | StaffRole; roleSelected: boolean }
type AuthedRequest = Request & { user?: AppUser; supabaseToken?: string }
const id = () => randomUUID()
const now = () => Date.now()

const videoBucket = () => process.env.SUPABASE_STORAGE_BUCKET_VIDEOS || 'dsc-videos'
const productBucket = () => process.env.SUPABASE_STORAGE_BUCKET_PRODUCTS || 'dsc-products'
function splitStorageKey(objectKey: string) {
  const slash = objectKey.indexOf('/')
  const bucket = objectKey.slice(0, slash)
  const path = objectKey.slice(slash + 1)
  if (!slash || !path || ![videoBucket(), productBucket()].includes(bucket)) throw new Error('Ruta de almacenamiento no válida')
  return { bucket, path }
}

async function logAppError(area: string, responsibility: string, message: string) {
  try {
    await ensureSchema()
    const safeMessage = message.slice(0, 1500).replace(/\b(Bearer\s+|access[_ -]?token\s*[:=]?\s*|secret\s*[:=]?\s*)\S+/gi, '$1[redactado]')
    await db().execute('INSERT INTO app_error_logs (id,area,responsibility,message,created_at) VALUES (?,?,?,?,?)', [id(), area.slice(0, 80), responsibility.slice(0, 120), safeMessage, now()])
  } catch { console.error('No se pudo persistir el log de error') }
}

const OWNER_EMAIL = 'donsordocalefon@gmail.com'
const DEFAULT_DEVELOPER_EMAIL = 'andreheredia.oficial@gmail.com'
function developerEmail() { return (process.env.DSC_DEVELOPER_EMAIL || DEFAULT_DEVELOPER_EMAIL).trim().toLowerCase() }
function protectedEmails() { return new Set([OWNER_EMAIL, developerEmail()]) }

function rutValido(value: string) {
  const normalized = value.toUpperCase().replace(/[.\s]/g, '')
  const match = normalized.match(/^(\d{7,8})-?([0-9K])$/)
  if (!match) return false
  let total = 0
  let factor = 2
  for (const digit of match[1].split('').reverse()) {
    total += Number(digit) * factor
    factor = factor === 7 ? 2 : factor + 1
  }
  const remainder = 11 - (total % 11)
  const check = remainder === 11 ? '0' : remainder === 10 ? 'K' : String(remainder)
  return match[2] === check
}

async function currentUser(req: Request) {
  const authorization = req.get('authorization') || ''
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return null
  const client = supabaseForUser(token)
  const { data: authData, error: authError } = await client.auth.getUser(token)
  const authUser = authData.user
  if (authError || !authUser) return null
  const { data: profile, error: profileError } = await client.from('profiles')
    .select('id,email,name,role,role_selected').eq('id', authUser.id).maybeSingle()
  if (profileError || !profile) return null
  const email = String(authUser.email || profile.email || '').trim().toLowerCase()
  let role: AppUser['role']
  if (email === developerEmail()) role = 'admin'
  else if (email === OWNER_EMAIL) role = 'tecnico'
  else {
    await ensureSchema()
    const [access] = await db().execute<any[]>('SELECT role FROM team_access WHERE email=? LIMIT 1', [email])
    role = access[0]?.role === 'tecnico' ? 'tecnico' : 'cliente'
  }
  return { openId: authUser.id, email, name: String(profile.name || authUser.user_metadata?.full_name || authUser.email || 'Cliente'), role, roleSelected: Boolean(profile.role_selected) } satisfies AppUser
}

async function requireUser(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ error: 'Inicia sesión para continuar' })
    req.user = user
    req.supabaseToken = req.get('authorization')!.replace(/^Bearer\s+/i, '')
    return next()
  } catch { return res.status(401).json({ error: 'Sesión no válida' }) }
}
function adminOnly(req: AuthedRequest, res: Response, next: NextFunction) {
  const email = req.user?.email.trim().toLowerCase()
  if (req.user?.role !== 'admin' || !email || email !== developerEmail()) return res.status(403).json({ error: 'Acceso reservado al administrador desarrollador' })
  return next()
}
function staffOnly(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== 'tecnico') return res.status(403).json({ error: 'Acceso reservado al equipo técnico' })
  return next()
}
function safeOrigin(value: unknown, req: Request) {
  if (typeof value !== 'string') return null
  try {
    const origin = new URL(value).origin
    const requestOrigin = req.get('origin')
    if (requestOrigin && new URL(requestOrigin).origin !== origin) return null
    if (!['https:', 'http:'].includes(new URL(origin).protocol)) return null
    return origin
  } catch { return null }
}
async function presign(objectKey: string, method: 'put' | 'get', expires = 300) {
  const { bucket, path } = splitStorageKey(objectKey)
  const storage = supabaseForAdmin().storage.from(bucket)
  if (method === 'put') {
    const { data, error } = await storage.createSignedUploadUrl(path, { upsert: false })
    if (error || !data?.signedUrl) throw new Error('No se pudo preparar la carga a Supabase Storage')
    return data.signedUrl
  }
  const { data, error } = await storage.createSignedUrl(path, Math.max(1, expires))
  if (error || !data?.signedUrl) throw new Error('No se pudo preparar la lectura de Supabase Storage')
  return data.signedUrl
}

function fallbackDeclaredVideoDuration(_error: unknown, declaredDuration: number) {
  const value = Math.floor(Number(declaredDuration) || 0)
  return value > 0 ? value : null
}

async function storedVideoDuration(objectKey: string, expectedBytes: number, declaredDuration: number) {
  const dir = await mkdtemp(join(tmpdir(), 'dsc-video-'))
  const file = join(dir, 'upload')
  try {
    const url = await presign(objectKey, 'get', 300)
    const response = await fetch(url)
    if (!response.ok || !response.body) throw new Error('El archivo no está disponible en storage')
    let bytes = 0
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        bytes += chunk.length
        if (bytes > 28 * 1024 * 1024 || bytes > expectedBytes) callback(new Error('Tamaño del video no válido'))
        else callback(null, chunk)
      },
    })
    await pipeline(Readable.fromWeb(response.body as any), limit, createWriteStream(file, { flags: 'wx' }))
    if (bytes !== expectedBytes) throw new Error('La carga no coincide con el tamaño declarado')
    try { return { duration: await inspectSilentVideo(file), audioVerified: true } }
    catch (error) {
      const fallbackDuration = fallbackDeclaredVideoDuration(error, declaredDuration)
      if (fallbackDuration !== null) return { duration: fallbackDuration, audioVerified: false }
      throw error
    }
  } finally { await rm(dir, { recursive: true, force: true }) }
}

function mapRequest(row: any) {
  return {
    id: row.id, clienteId: row.client_id, clienteNombre: row.client_name, creadaEn: Number(row.created_at),
    rutCliente: row.client_rut || '', domicilioCliente: row.client_address || '',
    latCliente: row.client_latitude === null || row.client_latitude === undefined ? null : Number(row.client_latitude),
    lngCliente: row.client_longitude === null || row.client_longitude === undefined ? null : Number(row.client_longitude),
    banos: row.bathrooms === null ? null : Number(row.bathrooms), llavesAguaCaliente: row.hot_water_taps === null ? null : Number(row.hot_water_taps),
    estado: row.status, videoCliente: row.client_video_id, videoTecnico: row.technician_video_id || undefined,
    precio: Number(row.total_price), visitaDomicilio: Number(row.visit_fee), precioReparacion: Number(row.repair_price),
    respondidaEn: row.responded_at ? Number(row.responded_at) : undefined,
    videoVenceEn: row.video_expires_at ? Number(row.video_expires_at) : undefined,
    respuestaVenceEn: row.response_expires_at ? Number(row.response_expires_at) : undefined,
  }
}

async function restoreReservedStock(conn: any, itemsJson: string | null) {
  if (!itemsJson) return
  try {
    const items = JSON.parse(itemsJson) as Array<{ id?: string; cantidad?: number }>
    for (const item of items) {
      const quantity = Math.floor(Number(item.cantidad))
      if (item.id && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 20) {
        await conn.execute('UPDATE products SET stock=stock+? WHERE id=?', [quantity, item.id])
      }
    }
  } catch {}
}

async function mercadoPagoRequest<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.mercadopago.com${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(init?.headers || {}) },
  })
  const result = await response.json().catch(() => ({})) as T & { message?: string; error?: string }
  if (!response.ok) throw new Error(`Mercado Pago respondió HTTP ${response.status}: ${result.message || result.error || 'error'}`)
  return result
}

async function fetchMercadoPagoPayment(paymentId: string, token: string) {
  return mercadoPagoRequest<MercadoPagoPayment & { transaction_details?: { external_resource_url?: string | null } }>(`/v1/payments/${encodeURIComponent(paymentId)}`, token)
}

async function applyMercadoPagoPayment(payment: MercadoPagoPayment) {
  const paymentId = String(payment.id || '').trim()
  const orderId = String(payment.external_reference || '').trim()
  if (!/^\d{1,64}$/.test(paymentId) || !orderId) return false
  const conn = await db().getConnection()
  try {
    await conn.beginTransaction()
    const [orders] = await conn.execute<any[]>('SELECT * FROM payment_orders WHERE id=? FOR UPDATE', [orderId])
    const order = orders[0]
    if (!order || !matchesMercadoPagoOrder(payment, { id: String(order.id), amount: Number(order.amount) })) {
      await conn.rollback(); console.error('Mercado Pago payment does not match a local CLP order', paymentId); return false
    }
    const providerStatus = String(payment.status || '').slice(0, 32)
    const providerMapped = internalMercadoPagoStatus(providerStatus)
    const amount = Number(payment.transaction_amount)
    const currency = String(payment.currency_id || '')
    const receiptUrl = trustedMercadoPagoLink(payment.transaction_details?.external_resource_url)
    const updatedAt = now()
    await conn.execute(`INSERT INTO mercadopago_payments (mp_payment_id,order_id,status,amount,currency_id,receipt_url,updated_at)
      VALUES (?,?,?,?,?,?,?) ON CONFLICT (mp_payment_id) DO UPDATE SET status=EXCLUDED.status,amount=EXCLUDED.amount,currency_id=EXCLUDED.currency_id,receipt_url=EXCLUDED.receipt_url,updated_at=EXCLUDED.updated_at`,
      [paymentId, orderId, providerStatus, amount, currency, receiptUrl, updatedAt])
    if (providerStatus === 'approved') {
      if (order.status === 'authorized' && String(order.mp_payment_id || '') !== paymentId) {
        await conn.execute(`UPDATE payment_orders SET status='review_required',mp_payment_id=?,mp_status=?,mp_receipt_url=?,paid_at=COALESCE(paid_at,?) WHERE id=?`, [paymentId, providerStatus, receiptUrl, updatedAt, orderId])
      } else if (order.status === 'authorized' && String(order.mp_payment_id || '') === paymentId) {
        await conn.execute(`UPDATE payment_orders SET mp_status=?,mp_receipt_url=?,paid_at=COALESCE(paid_at,?) WHERE id=?`, [providerStatus, receiptUrl, updatedAt, orderId])
      } else if (order.status === 'pending') {
        let eligible = true
        if (order.kind === 'reparacion' && order.request_id) {
          const [requests] = await conn.execute<any[]>('SELECT status FROM service_requests WHERE id=? FOR UPDATE', [order.request_id])
          eligible = requests[0]?.status === 'aceptada'
        }
        const nextStatus = eligible ? 'authorized' : 'review_required'
        const rate = parseCommissionPercent(process.env.COMISION_PORCENTAJE)
        const reserve = parseReservePercent(process.env.RESERVA_PORCENTAJE)
        const split = eligible ? splitApprovedAmount(amount, rate.ratePercent, reserve.ratePercent) : null
        await conn.execute(`UPDATE payment_orders SET status=?,mp_payment_id=?,mp_status=?,mp_receipt_url=?,paid_at=?,stock_reserved=false,
          commission_rate_bps=?,developer_commission=?,reserve_rate_bps=?,reserve_amount=?,technician_net=?,owner_net=? WHERE id=? AND status=?`,
          [nextStatus, paymentId, providerStatus, receiptUrl, updatedAt, split?.commissionRateBps ?? null, split?.developerCommission ?? null, split?.reserveRateBps ?? null, split?.reserveAmount ?? null, split?.technicianNet ?? null, split?.technicianNet ?? null, orderId, 'pending'])
        if (eligible && order.kind === 'reparacion' && order.request_id) await conn.execute('UPDATE service_requests SET status=? WHERE id=? AND status=?', ['pagada', order.request_id, 'aceptada'])
      } else if (order.status === 'review_required') {
        await conn.execute('UPDATE payment_orders SET mp_payment_id=?,mp_status=?,mp_receipt_url=?,paid_at=COALESCE(paid_at,?) WHERE id=?', [paymentId, providerStatus, receiptUrl, updatedAt, orderId])
      } else if (order.status === 'refunded') {
        await conn.execute('UPDATE payment_orders SET mp_status=?,mp_receipt_url=? WHERE id=?', [providerStatus, receiptUrl, orderId])
      } else {
        await conn.execute('UPDATE payment_orders SET status=?,mp_payment_id=?,mp_status=?,mp_receipt_url=?,paid_at=COALESCE(paid_at,?) WHERE id=?', ['review_required', paymentId, providerStatus, receiptUrl, updatedAt, orderId])
      }
    } else if (providerMapped === 'refunded') {
      await conn.execute('UPDATE payment_orders SET status=?,mp_payment_id=?,mp_status=?,mp_receipt_url=? WHERE id=?', ['refunded', paymentId, providerStatus, receiptUrl, orderId])
    } else if (order.status === 'pending') {
      await conn.execute('UPDATE payment_orders SET mp_payment_id=?,mp_status=?,mp_receipt_url=? WHERE id=? AND status=?', [paymentId, providerStatus, receiptUrl, orderId, 'pending'])
    }
    await conn.commit(); return true
  } catch (error) { await conn.rollback(); throw error } finally { conn.release() }
}

async function getProfile(openId: string, token: string) {
  try {
    const { data, error } = await supabaseForUser(token).from('profiles')
      .select('rut,name,address,bathrooms,hot_water_taps,latitude,longitude').eq('id', openId).maybeSingle()
    if (error) { console.error('getProfile error:', error.message); return null }
    return data ? {
      rut: data.rut || '', nombres: data.name || '', domicilio: data.address || '',
      banos: data.bathrooms === null ? '' : Number(data.bathrooms),
      llavesAguaCaliente: data.hot_water_taps === null ? '' : Number(data.hot_water_taps),
      latitude: data.latitude === null || data.latitude === undefined ? null : Number(data.latitude),
      longitude: data.longitude === null || data.longitude === undefined ? null : Number(data.longitude),
    } : null
  } catch (e) { console.error('getProfile exception:', e instanceof Error ? e.message : 'unknown'); return null }
}

function monthRange(value: unknown) {
  const month = typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : new Date().toISOString().slice(0, 7)
  const [year, monthNumber] = month.split('-').map(Number)
  return { month, start: Date.UTC(year, monthNumber - 1, 1), end: Date.UTC(year, monthNumber, 1) }
}

function csvField(value: unknown) {
  let text = String(value ?? '')
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

export function createApi() {
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json({ limit: '256kb' }))
  app.use(express.urlencoded({ extended: false, limit: '32kb' }))

  app.get('/api/health', async (_req, res) => {
    try { await ensureSchema(); await db().query('SELECT 1'); return res.status(200).json({ ok: true }) }
    catch { return res.status(503).json({ ok: false }) }
  })

  app.all('/api/auth/start', (_req, res) => res.status(410).json({ error: 'La autenticación de Manus fue retirada; usa Supabase Auth.' }))
  app.all('/api/auth/callback', (_req, res) => res.status(410).json({ error: 'La autenticación de Manus fue retirada; usa Supabase Auth.' }))
  app.get('/api/auth/me', requireUser, (req: AuthedRequest, res) => res.json({ user: req.user }))
  app.post('/api/auth/logout', (_req, res) => res.status(204).end())

  app.get('/api/mercadopago/return', async (req, res) => {
    const orderId = String(req.query.order_id || '')
    if (!orderId) return res.redirect(303, '/')
    const [rows] = await db().execute<any[]>('SELECT return_origin FROM payment_orders WHERE id=? LIMIT 1', [orderId])
    if (!rows[0]) return res.redirect(303, '/')
    const origin = String(rows[0].return_origin || '/')
    return res.redirect(303, `${origin}/?mp_order=${encodeURIComponent(orderId)}`)
  })

  app.post('/api/mercadopago/webhook', async (req, res) => {
    const eventType = String(req.query.type || req.query.topic || req.body?.type || req.body?.topic || '')
    if (eventType && !eventType.toLowerCase().startsWith('payment')) return res.sendStatus(200)
    const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET || ''
    if (!secret) return res.status(503).json({ error: 'Webhook Mercado Pago aún no está configurado' })
    const signatureHeader = req.get('x-signature') || ''
    const requestId = req.get('x-request-id') || ''
    const paymentId = String(req.query['data.id'] || req.body?.data?.id || '')
    if (!verifyMercadoPagoSignature(signatureHeader, requestId, paymentId, secret)) return res.status(401).json({ error: 'Firma de Mercado Pago no válida' })
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || ''
    if (!accessToken) return res.status(503).json({ error: 'Access Token Mercado Pago aún no está configurado' })
    try {
      const payment = await fetchMercadoPagoPayment(paymentId, accessToken)
      await applyMercadoPagoPayment(payment)
      return res.sendStatus(200)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error'
      console.error('Mercado Pago webhook processing failed:', message)
      await logAppError('/api/mercadopago/webhook', 'Dueño · cobros y conciliación', message)
      return res.status(500).json({ error: 'No se pudo conciliar el pago' })
    }
  })

  app.get('/api/profile', requireUser, async (req: AuthedRequest, res) => {
    try { await ensureSchema(); const perfil = await getProfile(req.user!.openId, req.supabaseToken!); return res.json(perfil) }
    catch (e) { console.error('GET /api/profile failed:', e instanceof Error ? e.message : 'unknown'); return res.json(null) }
  })

  app.put('/api/profile', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    if (req.user!.role !== 'cliente') return res.status(403).json({ error: 'El perfil de cliente no aplica a esta cuenta' })
    const rut = String(req.body?.rut || '').trim().toUpperCase()
    const nombres = String(req.body?.nombres || '').trim().replace(/\s+/g, ' ').slice(0, 191)
    const domicilio = String(req.body?.domicilio || '').trim().slice(0, 500)
    const banos = Math.floor(Number(req.body?.banos))
    const llaves = Math.floor(Number(req.body?.llavesAguaCaliente))
    const latitudeRaw = req.body?.latitude
    const longitudeRaw = req.body?.longitude
    const latitude = latitudeRaw === undefined || latitudeRaw === null || latitudeRaw === '' ? null : Number(latitudeRaw)
    const longitude = longitudeRaw === undefined || longitudeRaw === null || longitudeRaw === '' ? null : Number(longitudeRaw)
    if (!rutValido(rut)) return res.status(400).json({ error: 'Revisa el RUT ingresado' })
    if (nombres.length < 3 || domicilio.length < 5) return res.status(400).json({ error: 'Completa nombres y domicilio' })
    if (![banos, llaves].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 30)) return res.status(400).json({ error: 'Indica cantidades válidas de baños y llaves' })
    if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) return res.status(400).json({ error: 'Latitud inválida' })
    if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) return res.status(400).json({ error: 'Longitud inválida' })
    const rutSinSeparadores = rut.replace(/[.\s-]/g, '')
    const rutLimpio = `${rutSinSeparadores.slice(0, -1)}-${rutSinSeparadores.slice(-1)}`
    const updatePayload: any = { name: nombres, rut: rutLimpio, address: domicilio, bathrooms: banos, hot_water_taps: llaves, updated_at: new Date().toISOString() }
    if (latitude !== null) updatePayload.latitude = latitude
    if (longitude !== null) updatePayload.longitude = longitude
    const { error } = await supabaseForUser(req.supabaseToken!).from('profiles').update(updatePayload).eq('id', req.user!.openId)
    if (error) throw error
    return res.json({ rut: rutLimpio, nombres, domicilio, banos, llavesAguaCaliente: llaves, latitude, longitude })
  })

  /* ---------- NUEVAS RUTAS: DIRECCIONES POR RUT ---------- */

  app.get('/api/addresses', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    const rut = String(req.query.rut || '').trim().toUpperCase()
    if (!rut) return res.json([])
    const [rows] = await db().execute<any[]>(
      'SELECT id, rut, address, latitude, longitude, label FROM client_addresses WHERE rut = ? ORDER BY created_at ASC',
      [rut],
    )
    return res.json(rows.map((r) => ({
      id: r.id, rut: r.rut, address: r.address, label: r.label || '',
      latitude: r.latitude === null || r.latitude === undefined ? null : Number(r.latitude),
      longitude: r.longitude === null || r.longitude === undefined ? null : Number(r.longitude),
    })))
  })

  app.post('/api/addresses', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    const rut = String(req.body?.rut || '').trim().toUpperCase()
    const address = String(req.body?.address || '').trim().slice(0, 500)
    const label = String(req.body?.label || '').trim().slice(0, 80)
    const latitude = req.body?.latitude === undefined || req.body?.latitude === null || req.body?.latitude === '' ? null : Number(req.body.latitude)
    const longitude = req.body?.longitude === undefined || req.body?.longitude === null || req.body?.longitude === '' ? null : Number(req.body.longitude)
    if (!rut || address.length < 5) return res.status(400).json({ error: 'RUT y dirección válidos requeridos' })
    const newId = id()
    await db().execute(
      'INSERT INTO client_addresses (id, rut, address, latitude, longitude, label, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
      [newId, rut, address, latitude, longitude, label, now(), now()],
    )
    return res.status(201).json({ id: newId, rut, address, latitude, longitude, label })
  })

  /* ---------- GET /api/data ---------- */

  app.get('/api/data', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    const isStaff = req.user!.role === 'tecnico'
    const [requestRows] = await db().execute<any[]>(
      isStaff
        ? 'SELECT r.*,m.expires_at video_expires_at,tm.expires_at response_expires_at FROM service_requests r LEFT JOIN media m ON m.id=r.client_video_id LEFT JOIN media tm ON tm.id=r.technician_video_id ORDER BY r.created_at DESC LIMIT 300'
        : 'SELECT r.*,m.expires_at video_expires_at,tm.expires_at response_expires_at FROM service_requests r LEFT JOIN media m ON m.id=r.client_video_id LEFT JOIN media tm ON tm.id=r.technician_video_id WHERE r.client_id = ? ORDER BY r.created_at DESC LIMIT 100',
      isStaff ? [] : [req.user!.openId],
    )
    const ids = requestRows.map((r) => r.id)
    let attachMap: Record<string, any[]> = {}
    if (ids.length > 0) {
      const placeholders = ids.map(() => '?').join(',')
      const [attachRows] = await db().execute<any[]>(
        `SELECT a.request_id, a.media_id, a.kind, a.orden, m.mime, m.expires_at
         FROM request_attachments a JOIN media m ON m.id=a.media_id
         WHERE a.request_id IN (${placeholders}) ORDER BY a.request_id, a.orden ASC`,
        ids,
      )
      for (const row of attachRows) {
        if (!attachMap[row.request_id]) attachMap[row.request_id] = []
        attachMap[row.request_id].push({ mediaId: row.media_id, kind: row.kind, mime: row.mime, venceEn: row.expires_at ? Number(row.expires_at) : undefined })
      }
    }
    const [productRows] = await db().query<any[]>('SELECT id,name,brand,price,stock,photo_url,created_at FROM products WHERE active=true ORDER BY created_at ASC')
    const [receiptRows] = req.user!.role === 'cliente' ? await db().execute<any[]>(`SELECT id,buy_order,mp_preference_id,mp_payment_id,mp_status,mp_receipt_url,amount,kind,request_id,status,created_at,paid_at FROM payment_orders WHERE user_id=? ORDER BY created_at DESC LIMIT 50`, [req.user!.openId]) : [[], []]
    const pricing = await getPricing()
    return res.json({
      user: req.user,
      perfil: req.user!.role === 'cliente' ? await getProfile(req.user!.openId, req.supabaseToken!) : null,
      solicitudes: requestRows.map((r) => ({ ...mapRequest(r), adjuntos: attachMap[r.id] || [] })),
      productos: productRows.map((p) => ({ id: p.id, nombre: p.name, marca: p.brand, precio: Number(p.price), stock: Number(p.stock), foto: p.photo_url, creadoEn: Number(p.created_at) })),
      recibos: receiptRows.map((r: any) => ({ id: r.id, codigo: r.mp_payment_id || r.mp_preference_id || r.buy_order, monto: Number(r.amount), tipo: r.kind, solicitudId: r.request_id || '', fecha: Number(r.paid_at || r.created_at), estado: r.status, estadoProveedor: r.mp_status || '', urlComprobante: r.mp_receipt_url || '' })),
      tarifas: pricing,
    })
  })

  app.get('/api/requests', requireUser, async (req: AuthedRequest, res) => {
    const staff = req.user!.role === 'tecnico'
    const [rows] = await db().execute<any[]>(staff ? 'SELECT r.*,m.expires_at video_expires_at,tm.expires_at response_expires_at FROM service_requests r LEFT JOIN media m ON m.id=r.client_video_id LEFT JOIN media tm ON tm.id=r.technician_video_id ORDER BY r.created_at DESC LIMIT 300' : 'SELECT r.*,m.expires_at video_expires_at,tm.expires_at response_expires_at FROM service_requests r LEFT JOIN media m ON m.id=r.client_video_id LEFT JOIN media tm ON tm.id=r.technician_video_id WHERE r.client_id=? ORDER BY r.created_at DESC LIMIT 100', staff ? [] : [req.user!.openId])
    return res.json(rows.map(mapRequest))
  })

  /* ---------- POST /api/requests con addressId opcional ---------- */

  app.post('/api/requests', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    const mediaIdsRaw: string[] = Array.isArray(req.body?.mediaIds) ? req.body.mediaIds.map((x: any) => String(x)).filter(Boolean) : []
    const photoIdsRaw: string[] = Array.isArray(req.body?.photoIds) ? req.body.photoIds.map((x: any) => String(x)).filter(Boolean) : []
    const mediaIds = mediaIdsRaw.slice(0, 3)
    const photoIds = photoIdsRaw.slice(0, 3)
    const addressId = String(req.body?.addressId || '').trim()

    if (mediaIds.length === 0) return res.status(400).json({ error: 'Agrega al menos 1 video' })
    if (mediaIds.length > 3) return res.status(400).json({ error: 'Máximo 3 videos por solicitud' })
    if (photoIds.length > 3) return res.status(400).json({ error: 'Máximo 3 fotos por solicitud' })

    for (const mid of mediaIds) {
      const [rows] = await db().execute<any[]>('SELECT id,duration_seconds,uploaded_at,expires_at,purpose FROM media WHERE id=? AND owner_id=?', [mid, req.user!.openId])
      const m = rows[0]
      if (!m || m.purpose !== 'client-video' || !m.uploaded_at || Number(m.duration_seconds) < 60) return res.status(400).json({ error: 'Cada video debe durar al menos 1 minuto y estar cargado' })
      if (Number(m.expires_at || 0) <= now()) return res.status(410).json({ error: 'Un video expiró; graba uno nuevo' })
    }
    for (const pid of photoIds) {
      const [rows] = await db().execute<any[]>('SELECT id,uploaded_at,expires_at,purpose FROM media WHERE id=? AND owner_id=?', [pid, req.user!.openId])
      const p = rows[0]
      if (!p || p.purpose !== 'client-photo' || !p.uploaded_at) return res.status(400).json({ error: 'Cada foto debe estar cargada' })
    }

    const profile = await getProfile(req.user!.openId, req.supabaseToken!)
    if (!profile || !profile.rut || !profile.domicilio || profile.banos === '' || profile.llavesAguaCaliente === '') return res.status(409).json({ error: 'Completa tu perfil antes de enviar una solicitud' })

    // Dirección a usar: si viene addressId, verificar que exista y pertenezca al RUT del cliente
    let direccionFinal = profile.domicilio
    let latFinal = profile.latitude ?? null
    let lngFinal = profile.longitude ?? null
    if (addressId) {
      const [addrRows] = await db().execute<any[]>('SELECT id, rut, address, latitude, longitude FROM client_addresses WHERE id=? LIMIT 1', [addressId])
      const addr = addrRows[0]
      if (!addr || String(addr.rut).toUpperCase() !== String(profile.rut).toUpperCase()) {
        return res.status(400).json({ error: 'Dirección no válida para tu RUT' })
      }
      direccionFinal = String(addr.address || profile.domicilio)
      latFinal = addr.latitude === null || addr.latitude === undefined ? latFinal : Number(addr.latitude)
      lngFinal = addr.longitude === null || addr.longitude === undefined ? lngFinal : Number(addr.longitude)
    }

    const requestId = id()
    await db().execute(
      'INSERT INTO service_requests (id,client_id,client_name,status,client_video_id,client_rut,client_address,bathrooms,hot_water_taps,client_latitude,client_longitude,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [requestId, req.user!.openId, profile.nombres, 'enviada', mediaIds[0], profile.rut, direccionFinal, profile.banos, profile.llavesAguaCaliente, latFinal, lngFinal, now()],
    )
    let orden = 0
    for (const mid of mediaIds) await db().execute('INSERT INTO request_attachments (id,request_id,media_id,kind,orden) VALUES (?,?,?,?,?)', [id(), requestId, mid, 'video', orden++])
    for (const pid of photoIds) await db().execute('INSERT INTO request_attachments (id,request_id,media_id,kind,orden) VALUES (?,?,?,?,?)', [id(), requestId, pid, 'photo', orden++])
    return res.status(201).json({ id: requestId })
  })

  /* ---------- RESTO DE RUTAS (igual que antes) ---------- */

  app.patch('/api/requests/:id/decision', requireUser, async (req: AuthedRequest, res) => {
    const decision = String(req.body?.estado || '')
    if (!['aceptada', 'rechazada'].includes(decision)) return res.status(400).json({ error: 'Decisión no válida' })
    const [result] = await db().execute<any>('UPDATE service_requests SET status=? WHERE id=? AND client_id=? AND status=?', [decision, req.params.id, req.user!.openId, 'respondida'])
    if (!result.affectedRows) return res.status(404).json({ error: 'Cotización no disponible' })
    return res.json({ ok: true })
  })

  app.post('/api/requests/:id/quote', requireUser, staffOnly, async (req: AuthedRequest, res) => {
    const responseId = String(req.body?.mediaId || '')
    const repairPrice = Math.floor(Number(req.body?.repairPrice))
    if (!Number.isSafeInteger(repairPrice) || repairPrice < 0 || repairPrice > 5_000_000) return res.status(400).json({ error: 'Valor de reparación no válido' })
    const [mediaRows] = await db().execute<any[]>('SELECT id,uploaded_at,expires_at FROM media WHERE id=? AND owner_id=? AND purpose=?', [responseId, req.user!.openId, 'tech-video'])
    if (!mediaRows.length || !mediaRows[0].uploaded_at || Number(mediaRows[0].expires_at || 0) <= now()) return res.status(400).json({ error: 'El video de respuesta no está listo o venció' })
    const pricing = await getPricing()
    const total = pricing.domicilio + repairPrice
    if (!total) return res.status(400).json({ error: 'Configura las tarifas antes de cotizar' })
    const [result] = await db().execute<any>('UPDATE service_requests SET status=?,technician_video_id=?,visit_fee=?,repair_price=?,total_price=?,responded_at=? WHERE id=? AND status IN (?,?)', ['respondida', responseId, pricing.domicilio, repairPrice, total, now(), req.params.id, 'enviada', 'rechazada'])
    if (!result.affectedRows) return res.status(404).json({ error: 'Solicitud no disponible' })
    return res.json({ ok: true })
  })

  app.post('/api/media/ticket', requireUser, async (req: AuthedRequest, res) => {
    const purpose = String(req.body?.purpose || '')
    const mime = String(req.body?.mime || '').toLowerCase()
    const bytes = Math.floor(Number(req.body?.bytes))
    const seconds = Math.floor(Number(req.body?.duration || 0))
    const isVideo = ['client-video', 'tech-video'].includes(purpose)
    const isPhoto = purpose === 'client-photo'
    const adminPurpose = purpose === 'product-image'
    if ((!isVideo && !isPhoto && !adminPurpose) || (purpose === 'tech-video' && req.user!.role !== 'tecnico') || (adminPurpose && req.user!.role !== 'tecnico') || ((purpose === 'client-video' || purpose === 'client-photo') && req.user!.role !== 'cliente')) return res.status(403).json({ error: 'Tipo de archivo no permitido' })
    if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > (adminPurpose || isPhoto ? 8 : 28) * 1024 * 1024) return res.status(413).json({ error: 'Archivo supera el límite permitido' })
    if (isVideo && (!mime.startsWith('video/') || seconds < (purpose === 'client-video' ? 60 : 1))) return res.status(400).json({ error: purpose === 'client-video' ? 'El video de falla debe durar al menos 1 minuto' : 'Video no válido' })
    if (isPhoto && !['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return res.status(400).json({ error: 'La foto debe ser JPG, PNG o WebP' })
    if (adminPurpose && !['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return res.status(400).json({ error: 'La foto debe ser JPG, PNG o WebP' })
    const fileId = id()
    const ext = mime === 'video/mp4' ? 'mp4' : mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'image/jpeg' ? 'jpg' : 'webm'
    const bucket = (adminPurpose || isPhoto) ? productBucket() : videoBucket()
    const key = `${bucket}/${req.user!.openId}/${fileId}.${ext}`
    const putUrl = await presign(key, 'put')
    await db().execute('INSERT INTO media (id,owner_id,purpose,object_key,mime,bytes,duration_seconds,created_at,uploaded_at,expires_at) VALUES (?,?,?,?,?,?,?,?,NULL,NULL)', [fileId, req.user!.openId, purpose, key, mime, bytes, seconds, now()])
    const photoUrl = (adminPurpose || isPhoto) ? supabaseForAdmin().storage.from(bucket).getPublicUrl(key.slice(bucket.length + 1)).data.publicUrl : undefined
    return res.status(201).json({ mediaId: fileId, putUrl, contentType: mime, photoUrl })
  })

  app.post('/api/media/:id/complete', requireUser, async (req: AuthedRequest, res) => {
    const [rows] = await db().execute<any[]>('SELECT id,purpose,object_key,bytes,duration_seconds,uploaded_at,expires_at,audio_verified FROM media WHERE id=? AND owner_id=? LIMIT 1', [req.params.id, req.user!.openId])
    if (!rows.length || !['client-video', 'tech-video', 'product-image', 'client-photo'].includes(String(rows[0].purpose))) return res.status(404).json({ error: 'Carga no encontrada' })
    if (rows[0].purpose === 'product-image' || rows[0].purpose === 'client-photo') {
      if (rows[0].uploaded_at) return res.json({ ok: true, uploadedAt: Number(rows[0].uploaded_at) })
      try {
        const url = await presign(String(rows[0].object_key), 'get', 300)
        const response = await fetch(url)
        if (!response.ok) return res.status(422).json({ error: 'No se pudo confirmar el archivo en Storage. Inténtalo de nuevo.' })
        const image = await response.arrayBuffer()
        if (image.byteLength !== Number(rows[0].bytes) || image.byteLength > 8 * 1024 * 1024) return res.status(422).json({ error: 'El archivo cargado no coincide. Vuelve a subirlo.' })
        const uploadedAt = now()
        await db().execute('UPDATE media SET uploaded_at=? WHERE id=? AND owner_id=? AND uploaded_at IS NULL', [uploadedAt, req.params.id, req.user!.openId])
        return res.json({ ok: true, uploadedAt })
      } catch { return res.status(422).json({ error: 'No se pudo verificar el archivo en Supabase Storage. Revisa la conexión e inténtalo de nuevo.' }) }
    }
    const minimum = rows[0].purpose === 'client-video' ? MIN_CLIENT_VIDEO_SECONDS : 1
    if (rows[0].uploaded_at) {
      if (Number(rows[0].expires_at || 0) <= now()) return res.status(410).json({ error: 'El plazo de carga y uso terminó; crea un video nuevo' })
      if (Number(rows[0].duration_seconds) < minimum) return res.status(400).json({ error: rows[0].purpose === 'client-video' ? 'El video de falla debe durar al menos 1 minuto' : 'El video no tiene duración válida' })
      return res.json({ ok: true, uploadedAt: Number(rows[0].uploaded_at), expiresAt: Number(rows[0].expires_at), durationSeconds: Number(rows[0].duration_seconds), audioVerified: rows[0].audio_verified === true })
    }
    let inspected: { duration: number; audioVerified: boolean }
    try { inspected = await storedVideoDuration(String(rows[0].object_key), Number(rows[0].bytes), Number(rows[0].duration_seconds)) }
    catch (error) { return res.status(422).json({ error: error instanceof Error && error.message.includes('contiene audio') ? error.message : 'No se pudo verificar el video cargado. Revisa el formato e inténtalo de nuevo.' }) }
    const duration = inspected.duration
    if (duration < minimum) return res.status(400).json({ error: rows[0].purpose === 'client-video' ? 'El video de falla debe durar al menos 1 minuto.' : 'El video no tiene duración válida.' })
    const candidateUploadedAt = now()
    const candidateExpiresAt = expiresAtFrom(candidateUploadedAt)
    const [updated] = await db().execute<any>('UPDATE media SET duration_seconds=?,created_at=?,uploaded_at=?,expires_at=?,audio_verified=? WHERE id=? AND owner_id=? AND uploaded_at IS NULL', [Math.floor(duration), candidateUploadedAt, candidateUploadedAt, candidateExpiresAt, inspected.audioVerified, req.params.id, req.user!.openId])
    let uploadedAt = candidateUploadedAt
    let expiresAt = candidateExpiresAt
    let recordedDuration = Math.floor(duration)
    if (!updated.affectedRows) {
      const [current] = await db().execute<any[]>('SELECT duration_seconds,uploaded_at,expires_at,audio_verified FROM media WHERE id=? AND owner_id=? LIMIT 1', [req.params.id, req.user!.openId])
      if (!current.length || !current[0].uploaded_at) return res.status(409).json({ error: 'No se pudo confirmar la carga; inténtalo de nuevo' })
      uploadedAt = Number(current[0].uploaded_at); expiresAt = Number(current[0].expires_at); recordedDuration = Number(current[0].duration_seconds); inspected.audioVerified = current[0].audio_verified === true
    }
    if (recordedDuration < minimum) return res.status(400).json({ error: rows[0].purpose === 'client-video' ? 'El video de falla debe durar al menos 1 minuto' : 'El video no tiene duración válida' })
    if (expiresAt <= now()) return res.status(410).json({ error: 'El plazo de carga y uso terminó; crea un video nuevo' })
    return res.json({ ok: true, uploadedAt, expiresAt, durationSeconds: recordedDuration, audioVerified: inspected.audioVerified })
  })

  app.get('/api/media/:id/url', requireUser, async (req: AuthedRequest, res) => {
    const [rows] = await db().execute<any[]>('SELECT m.object_key,m.expires_at,m.purpose,m.owner_id FROM media m WHERE m.id=? LIMIT 1', [req.params.id])
    if (!rows.length) return res.status(404).json({ error: 'Archivo no disponible' })
    const m = rows[0]
    const [reqRows] = await db().execute<any[]>(`SELECT r.id FROM service_requests r LEFT JOIN request_attachments a ON a.request_id=r.id WHERE (r.client_video_id=? OR r.technician_video_id=? OR a.media_id=?) AND (r.client_id=? OR ?='tecnico') LIMIT 1`, [req.params.id, req.params.id, req.params.id, req.user!.openId, req.user!.role])
    const esDueño = String(m.owner_id) === req.user!.openId
    if (!reqRows.length && !esDueño) return res.status(404).json({ error: 'Archivo no disponible' })
    if (Number(m.expires_at || 0) > 0 && Number(m.expires_at) <= now()) return res.status(410).json({ error: 'Este archivo venció.' })
    const untilExpiry = Number(m.expires_at) ? Math.max(1, Math.floor((Number(m.expires_at) - now()) / 1000)) : 300
    const url = await presign(String(m.object_key), 'get', Math.min(300, untilExpiry))
    res.setHeader('Cache-Control', 'no-store')
    return res.json({ url })
  })

  app.get('/api/media/:id/download', requireUser, async (req: AuthedRequest, res) => {
    const [rows] = await db().execute<any[]>('SELECT m.object_key,m.expires_at,m.mime,m.owner_id FROM media m WHERE m.id=? LIMIT 1', [req.params.id])
    if (!rows.length) return res.status(404).json({ error: 'Archivo no disponible' })
    const m = rows[0]
    const [reqRows] = await db().execute<any[]>(`SELECT r.id FROM service_requests r LEFT JOIN request_attachments a ON a.request_id=r.id WHERE (r.client_video_id=? OR r.technician_video_id=? OR a.media_id=?) AND (r.client_id=? OR ?='tecnico') LIMIT 1`, [req.params.id, req.params.id, req.params.id, req.user!.openId, req.user!.role])
    const esDueño = String(m.owner_id) === req.user!.openId
    if (!reqRows.length && !esDueño) return res.status(404).json({ error: 'Archivo no disponible' })
    if (Number(m.expires_at || 0) > 0 && Number(m.expires_at) <= now()) return res.status(410).json({ error: 'El plazo de descarga terminó' })
    const untilExpiry = Number(m.expires_at) ? Math.max(1, Math.floor((Number(m.expires_at) - now()) / 1000)) : 300
    const url = await presign(String(m.object_key), 'get', Math.min(300, untilExpiry))
    const upstream = await fetch(url)
    if (!upstream.ok || !upstream.body) return res.status(502).json({ error: 'No se pudo recuperar el archivo privado' })
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', String(m.mime))
    const ext = String(m.mime).includes('webm') ? 'webm' : String(m.mime).includes('png') ? 'png' : String(m.mime).includes('webp') ? 'webp' : String(m.mime).includes('jpeg') ? 'jpg' : 'mp4'
    res.setHeader('Content-Disposition', `attachment; filename="donsordo-${req.params.id}.${ext}"`)
    const source = Readable.fromWeb(upstream.body as any)
    source.on('error', () => res.destroy())
    source.pipe(res)
    return undefined
  })

  app.get('/api/admin/media', requireUser, adminOnly, async (_req, res) => {
    const [rows] = await db().query<any[]>(`SELECT m.id,m.purpose,m.duration_seconds,m.created_at,m.expires_at,m.downloaded_at, r.id request_id,r.client_name FROM media m LEFT JOIN service_requests r ON r.client_video_id=m.id OR r.technician_video_id=m.id WHERE m.purpose IN ('client-video','tech-video') AND m.uploaded_at IS NOT NULL ORDER BY m.created_at DESC LIMIT 500`)
    return res.json(rows.map((m) => ({ id: m.id, tipo: m.purpose, duracion: Number(m.duration_seconds), creadoEn: Number(m.created_at), venceEn: Number(m.expires_at || 0), descargadoEn: m.downloaded_at ? Number(m.downloaded_at) : null, solicitudId: m.request_id || '', cliente: m.client_name || '' })))
  })

  app.get('/api/admin/pricing', requireUser, adminOnly, async (_req, res) => res.json(await getPricing()))
  app.put('/api/admin/pricing', requireUser, adminOnly, async (req, res) => {
    const domicilio = Math.floor(Number(req.body?.domicilio))
    const reparacion = Math.floor(Number(req.body?.reparacion))
    if (![domicilio, reparacion].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 5_000_000)) return res.status(400).json({ error: 'Los valores deben estar entre $0 y $5.000.000' })
    const conn = await db().getConnection()
    try {
      await conn.beginTransaction()
      await conn.execute('INSERT INTO settings (setting_key,setting_value,updated_at) VALUES (?,?,?) ON CONFLICT (setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,updated_at=EXCLUDED.updated_at', ['domicilio', domicilio, now()])
      await conn.execute('INSERT INTO settings (setting_key,setting_value,updated_at) VALUES (?,?,?) ON CONFLICT (setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,updated_at=EXCLUDED.updated_at', ['reparacion_base', reparacion, now()])
      await conn.commit()
    } catch (error) { await conn.rollback(); throw error } finally { conn.release() }
    return res.json({ domicilio, reparacion })
  })

  app.get('/api/admin/reports', requireUser, adminOnly, async (_req, res) => {
    const [rows] = await db().query<any[]>(`SELECT COUNT(*) total, COUNT(*) FILTER (WHERE status='enviada') nuevas, COUNT(*) FILTER (WHERE status='respondida') cotizadas, COUNT(*) FILTER (WHERE status='aceptada') aceptadas, COUNT(*) FILTER (WHERE status='pagada') pagadas, COUNT(*) FILTER (WHERE status='rechazada') rechazadas, SUM(CASE WHEN status='pagada' THEN total_price ELSE 0 END) ingresos FROM service_requests`)
    const [orders] = await db().query<any[]>(`SELECT COUNT(*) total, COUNT(*) FILTER (WHERE status='authorized') autorizados, COUNT(*) FILTER (WHERE status='pending') pendientes, COUNT(*) FILTER (WHERE status='failed') fallidos, SUM(CASE WHEN status='authorized' THEN amount ELSE 0 END) ingresos FROM payment_orders`)
    const [recent] = await db().query<any[]>(`SELECT id,client_name,status,total_price,created_at FROM service_requests ORDER BY created_at DESC LIMIT 12`)
    const r = rows[0] || {}; const p = orders[0] || {}
    return res.json({ solicitudes: { total: Number(r.total || 0), nuevas: Number(r.nuevas || 0), cotizadas: Number(r.cotizadas || 0), aceptadas: Number(r.aceptadas || 0), pagadas: Number(r.pagadas || 0), rechazadas: Number(r.rechazadas || 0), ingresos: Number(r.ingresos || 0) }, pagos: { total: Number(p.total || 0), autorizados: Number(p.autorizados || 0), pendientes: Number(p.pendientes || 0), fallidos: Number(p.fallidos || 0), ingresos: Number(p.ingresos || 0) }, recientes: recent.map((x) => ({ id: x.id, cliente: x.client_name, estado: x.status, total: Number(x.total_price), fecha: Number(x.created_at) })) })
  })

  app.get('/api/admin/logs', requireUser, adminOnly, async (_req, res) => {
    const [rows] = await db().query<any[]>('SELECT id,area,responsibility,message,created_at FROM app_error_logs ORDER BY created_at DESC LIMIT 200')
    return res.json(rows.map((row) => ({ id: row.id, area: row.area, responsable: row.responsibility, mensaje: row.message, fecha: Number(row.created_at) })))
  })

  app.get('/api/admin/team', requireUser, adminOnly, async (_req, res) => {
    await ensureSchema()
    const [rows] = await db().query<any[]>(`SELECT a.email,a.role,a.created_at,u.name, CASE WHEN u.open_id IS NULL THEN 0 ELSE 1 END AS registrado FROM team_access a LEFT JOIN users u ON LOWER(u.email)=a.email ORDER BY CASE WHEN a.role='admin' THEN 0 ELSE 1 END,a.email`)
    const privileged = protectedEmails()
    return res.json(rows.map((row) => ({ email: row.email, nombre: row.name || '', role: 'tecnico', registrado: Boolean(row.registrado), principal: privileged.has(String(row.email).toLowerCase()), creadoEn: Number(row.created_at) })))
  })
  app.put('/api/admin/team', requireUser, adminOnly, async (req: AuthedRequest, res) => {
    await ensureSchema()
    const email = String(req.body?.email || '').trim().toLowerCase()
    const role = String(req.body?.role || '')
    const at = email.indexOf('@')
    if (email.length > 320 || email.includes(' ') || at < 1 || at !== email.lastIndexOf('@') || !email.slice(at + 1).includes('.') || role !== 'tecnico') return res.status(400).json({ error: 'Sólo se pueden autorizar cuentas con rol técnico' })
    if (protectedEmails().has(email)) return res.status(409).json({ error: 'El dueño y el desarrollador se autorizan mediante configuración, no desde el equipo' })
    const conn = await db().getConnection()
    try {
      await conn.beginTransaction()
      await conn.execute('SELECT setting_key FROM settings WHERE setting_key=? FOR UPDATE', ['reparacion_base'])
      await conn.execute<any[]>('SELECT role FROM team_access WHERE email=? FOR UPDATE', [email])
      const stamp = now()
      await conn.execute(`INSERT INTO team_access (email,role,created_by,created_at,updated_at) VALUES (?,?,?,?,?) ON CONFLICT (email) DO UPDATE SET role=EXCLUDED.role,updated_at=EXCLUDED.updated_at`, [email, role, req.user!.openId, stamp, stamp])
      await conn.execute('UPDATE users SET role=?,updated_at=? WHERE LOWER(email)=?', [role, stamp, email])
      await conn.commit(); return res.json({ ok: true })
    } catch (error) { await conn.rollback(); throw error } finally { conn.release() }
  })
  app.delete('/api/admin/team', requireUser, adminOnly, async (req: AuthedRequest, res) => {
    await ensureSchema()
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!email) return res.status(400).json({ error: 'Correo no válido' })
    if (protectedEmails().has(email)) return res.status(409).json({ error: 'El dueño y el desarrollador no se pueden retirar del acceso administrativo' })
    const conn = await db().getConnection()
    try {
      await conn.beginTransaction()
      await conn.execute('SELECT setting_key FROM settings WHERE setting_key=? FOR UPDATE', ['reparacion_base'])
      const [members] = await conn.execute<any[]>('SELECT role FROM team_access WHERE email=? FOR UPDATE', [email])
      if (!members.length) { await conn.rollback(); return res.status(404).json({ error: 'Miembro no encontrado' }) }
      await conn.execute('DELETE FROM team_access WHERE email=?', [email])
      await conn.execute('UPDATE users SET role=?,updated_at=? WHERE LOWER(email)=?', ['cliente', now(), email])
      await conn.commit(); return res.json({ ok: true })
    } catch (error) { await conn.rollback(); throw error } finally { conn.release() }
  })

  app.get('/api/products', requireUser, async (_req, res) => {
    const [rows] = await db().query<any[]>('SELECT id,name,brand,price,stock,photo_url,created_at FROM products WHERE active=true ORDER BY created_at ASC')
    return res.json(rows.map((p) => ({ id: p.id, nombre: p.name, marca: p.brand, precio: Number(p.price), stock: Number(p.stock), foto: p.photo_url, creadoEn: Number(p.created_at) })))
  })
  app.post('/api/products', requireUser, staffOnly, async (req: AuthedRequest, res) => {
    const name = String(req.body?.nombre || '').trim().slice(0, 191)
    const brand = String(req.body?.marca || '').trim().slice(0, 191)
    const price = Math.floor(Number(req.body?.precio))
    const stock = Math.floor(Number(req.body?.stock))
    const mediaId = String(req.body?.mediaId || '')
    if (name.length < 2 || brand.length < 2 || !Number.isSafeInteger(price) || price <= 0 || price > 5_000_000 || !Number.isSafeInteger(stock) || stock < 0 || stock > 100_000) return res.status(400).json({ error: 'Marca, nombre, precio o stock no válido' })
    const [mediaRows] = await db().execute<any[]>('SELECT object_key FROM media WHERE id=? AND owner_id=? AND purpose=? AND uploaded_at IS NOT NULL', [mediaId, req.user!.openId, 'product-image'])
    if (!mediaRows.length) return res.status(400).json({ error: 'Sube y confirma la foto antes de publicar' })
    const productId = id()
    const { bucket, path } = splitStorageKey(String(mediaRows[0].object_key))
    const photo = supabaseForAdmin().storage.from(bucket).getPublicUrl(path).data.publicUrl
    await db().execute('INSERT INTO products (id,name,brand,price,stock,photo_url,created_at,active) VALUES (?,?,?,?,?,?,?,true)', [productId, name, brand, price, stock, photo, now()])
    return res.status(201).json({ id: productId })
  })
  app.patch('/api/products/:id', requireUser, staffOnly, async (req, res) => {
    const name = String(req.body?.nombre || '').trim().slice(0, 191)
    const brand = String(req.body?.marca || '').trim().slice(0, 191)
    const price = Math.floor(Number(req.body?.precio))
    const stock = Math.floor(Number(req.body?.stock))
    if (name.length < 2 || brand.length < 2 || !Number.isSafeInteger(price) || price <= 0 || price > 5_000_000 || !Number.isSafeInteger(stock) || stock < 0 || stock > 100_000) return res.status(400).json({ error: 'Marca, nombre, precio o stock no válido' })
    const [result] = await db().execute<any>('UPDATE products SET name=?,brand=?,price=?,stock=? WHERE id=? AND active=true', [name, brand, price, stock, req.params.id])
    if (!result.affectedRows) return res.status(404).json({ error: 'Repuesto no encontrado' })
    return res.json({ ok: true })
  })
  app.delete('/api/products/:id', requireUser, staffOnly, async (req, res) => {
    const [result] = await db().execute<any>('UPDATE products SET active=false WHERE id=?', [req.params.id])
    return result.affectedRows ? res.status(204).end() : res.status(404).json({ error: 'Producto no encontrado' })
  })

  app.get('/api/receipts', requireUser, async (req: AuthedRequest, res) => {
    const [rows] = await db().execute<any[]>(`SELECT id,buy_order,mp_preference_id,mp_payment_id,mp_status,mp_receipt_url,amount,kind,request_id,status,created_at,paid_at FROM payment_orders WHERE user_id=? ORDER BY created_at DESC LIMIT 50`, [req.user!.openId])
    return res.json(rows.map((row) => ({ id: row.id, codigo: row.mp_payment_id || row.mp_preference_id || row.buy_order, monto: Number(row.amount), tipo: row.kind, solicitudId: row.request_id || '', fecha: Number(row.paid_at || row.created_at), estado: row.status, estadoProveedor: row.mp_status || '', urlComprobante: row.mp_receipt_url || '' })))
  })

  app.get('/api/payments', requireUser, async (req: AuthedRequest, res) => {
    const [rows] = await db().execute<any[]>('SELECT id,kind,request_id,amount,status,mp_status,mp_payment_id,mp_receipt_url,created_at,paid_at FROM payment_orders WHERE user_id=? ORDER BY created_at DESC LIMIT 50', [req.user!.openId])
    return res.json(rows.map((p) => ({ id: p.id, tipo: p.kind, solicitudId: p.request_id, monto: Number(p.amount), estado: p.status, estadoProveedor: p.mp_status || '', pagoMercadoPago: p.mp_payment_id || '', urlComprobante: p.mp_receipt_url || '', creadoEn: Number(p.created_at), pagadoEn: p.paid_at ? Number(p.paid_at) : null })))
  })
  app.get('/api/payments/:id/status', requireUser, async (req: AuthedRequest, res) => {
    const [rows] = await db().execute<any[]>('SELECT id,status,mp_status,mp_payment_id,mp_receipt_url,amount,paid_at FROM payment_orders WHERE id=? AND user_id=? LIMIT 1', [req.params.id, req.user!.openId])
    if (!rows.length) return res.status(404).json({ error: 'Pago no encontrado' })
    const p = rows[0]
    return res.json({ id: p.id, estado: p.status, estadoProveedor: p.mp_status || '', pagoMercadoPago: p.mp_payment_id || '', urlComprobante: p.mp_receipt_url || '', monto: Number(p.amount), pagadoEn: p.paid_at ? Number(p.paid_at) : null })
  })
  app.get('/api/admin/payments', requireUser, adminOnly, async (_req, res) => {
    const [rows] = await db().query<any[]>(`SELECT p.id,p.kind,p.request_id,p.amount,p.status,p.buy_order,p.mp_status,p.mp_payment_id,p.mp_receipt_url,p.created_at,p.paid_at, u.name client_name,u.email FROM payment_orders p LEFT JOIN users u ON u.open_id=p.user_id ORDER BY p.created_at DESC LIMIT 500`)
    return res.json(rows.map((p) => ({ id: p.id, tipo: p.kind, solicitudId: p.request_id || '', monto: Number(p.amount), estado: p.status, estadoProveedor: p.mp_status || '', pagoMercadoPago: p.mp_payment_id || '', urlComprobante: p.mp_receipt_url || '', referencia: p.mp_payment_id || p.mp_preference_id || p.buy_order, creadoEn: Number(p.created_at), pagadoEn: p.paid_at ? Number(p.paid_at) : null, cliente: p.client_name || p.email || '' })))
  })

  app.get('/api/admin/finances', requireUser, adminOnly, async (req, res) => {
    await ensureSchema()
    const range = monthRange(req.query.month)
    const [rows] = await db().execute<any[]>(`SELECT p.id,p.kind,p.request_id,p.amount,p.commission_rate_bps,p.developer_commission,p.reserve_rate_bps,p.reserve_amount,p.technician_net,p.owner_net,p.mp_payment_id,p.paid_at, u.name client_name,u.email FROM payment_orders p LEFT JOIN users u ON u.open_id=p.user_id WHERE p.status='authorized' AND p.paid_at>=? AND p.paid_at<? ORDER BY p.paid_at ASC`, [range.start, range.end])
    const orders = rows.map((row) => ({ id: String(row.id), cliente: String(row.client_name || row.email || ''), tipo: String(row.kind), solicitudId: String(row.request_id || ''), monto: Number(row.amount), tasaBps: Number(row.commission_rate_bps || 0), comision: Number(row.developer_commission || 0), reservaTasaBps: Number(row.reserve_rate_bps || 0), reserva: Number(row.reserve_amount || 0), netoTecnico: Number(row.technician_net ?? row.owner_net ?? Number(row.amount) - Number(row.developer_commission || 0) - Number(row.reserve_amount || 0)), fecha: Number(row.paid_at || 0), pagoId: String(row.mp_payment_id || '') }))
    const reserva = orders.reduce((t, o) => t + o.reserva, 0)
    const totalMonto = orders.reduce((t, o) => t + o.monto, 0)
    const totalComision = orders.reduce((t, o) => t + o.comision, 0)
    const totalNeto = orders.reduce((t, o) => t + o.netoTecnico, 0)
    return res.json({ month: range.month, porcentajeConfigurado: parseCommissionPercent(process.env.COMISION_PORCENTAJE).ratePercent, reservaPorcentajeConfigurado: parseReservePercent(process.env.RESERVA_PORCENTAJE).ratePercent, cantidad: orders.length, pagosAprobados: orders.length, montoTotal: totalMonto, totalCobrado: totalMonto, comisionDesarrollador: totalComision, totalComision, reserva, netoTecnicos: totalNeto, netoTecnico: totalNeto, saldoDueno: totalNeto, totalNeto, ordenes: orders })
  })

  app.get('/api/admin/finances.csv', requireUser, adminOnly, async (req, res) => {
    await ensureSchema()
    const range = monthRange(req.query.month)
    const [rows] = await db().execute<any[]>(`SELECT p.id,p.kind,p.request_id,p.amount,p.commission_rate_bps,p.developer_commission,p.reserve_rate_bps,p.reserve_amount,p.technician_net,p.owner_net,p.mp_payment_id,p.paid_at, u.name client_name,u.email FROM payment_orders p LEFT JOIN users u ON u.open_id=p.user_id WHERE p.status='authorized' AND p.paid_at>=? AND p.paid_at<? ORDER BY p.paid_at ASC`, [range.start, range.end])
    const header = ['pedido', 'fecha_pago', 'cliente', 'tipo', 'solicitud', 'pago_mercadopago', 'monto_total_clp', 'comision_porcentaje', 'comision_desarrollador_clp', 'reserva_porcentaje', 'reserva_impuestos_permisos_clp', 'neto_tecnico_clp']
    const technicianNet = (row: any) => Number(row.technician_net ?? row.owner_net ?? Number(row.amount) - Number(row.developer_commission || 0) - Number(row.reserve_amount || 0))
    const reserveAmount = (row: any) => Number(row.reserve_amount || 0)
    const lines = rows.map((row) => [row.id, new Date(Number(row.paid_at || 0)).toISOString(), row.client_name || row.email || '', row.kind, row.request_id || '', row.mp_payment_id || '', Number(row.amount), (Number(row.commission_rate_bps || 0) / 100).toFixed(2), Number(row.developer_commission || 0), (Number(row.reserve_rate_bps || 0) / 100).toFixed(2), reserveAmount(row), technicianNet(row)].map(csvField).join(','))
    const totalAmount = rows.reduce((t, r) => t + Number(r.amount), 0)
    const totalCommission = rows.reduce((t, r) => t + Number(r.developer_commission || 0), 0)
    const totalReserve = rows.reduce((t, r) => t + reserveAmount(r), 0)
    const totalTechnicianNet = rows.reduce((t, r) => t + technicianNet(r), 0)
    lines.push(['TOTAL_MES', '', '', '', '', '', totalAmount, '', totalCommission, '', totalReserve, totalTechnicianNet].map(csvField).join(','))
    const csv = `\uFEFF${header.map(csvField).join(',')}\r\n${lines.join('\r\n')}\r\n`
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="donsordo-finanzas-${range.month}.csv"`)
    res.setHeader('Cache-Control', 'no-store')
    return res.send(csv)
  })

  app.get('/api/tech/earnings', requireUser, staffOnly, async (_req, res) => {
    await ensureSchema()
    const rateBps = parseCommissionPercent(process.env.COMISION_PORCENTAJE).commissionRateBps
    const [rows] = await db().execute<any[]>(`SELECT COUNT(*) cantidad,COALESCE(SUM(amount),0) bruto, COALESCE(SUM(COALESCE(developer_commission,FLOOR(amount * ? / 10000))),0) comision, COALESCE(SUM(COALESCE(reserve_amount,0)),0) reserva, COALESCE(SUM(COALESCE(technician_net,owner_net,amount-COALESCE(developer_commission,FLOOR(amount * ? / 10000))-COALESCE(reserve_amount,0))),0) neto FROM payment_orders WHERE status='authorized'`, [rateBps, rateBps])
    const item = rows[0] || {}
    const cantidad = Number(item.cantidad || 0), bruto = Number(item.bruto || 0), comision = Number(item.comision || 0), reserva = Number(item.reserva || 0), neto = Number(item.neto || 0)
    return res.json({ cantidad, pagosAprobados: cantidad, bruto, montoTotal: bruto, totalCobrado: bruto, comision, comisionDesarrollador: comision, totalComision: comision, reserva, neto, netoTecnico: neto, netoTecnicos: neto, saldoDueno: neto, netoDueno: neto })
  })

  app.post('/api/payments/checkout', requireUser, async (req: AuthedRequest, res) => {
    const origin = safeOrigin(req.body?.origin, req)
    const type = String(req.body?.tipo || '')
    if (!origin || !['reparacion', 'tienda'].includes(type)) return res.status(400).json({ error: 'Checkout no válido' })
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN || ''
    if (!accessToken || !process.env.MERCADOPAGO_WEBHOOK_SECRET) return res.status(503).json({ error: 'Configuración pendiente: falta el Access Token de Mercado Pago o el secreto del Webhook.' })
    if (/^TEST-/i.test(accessToken)) return res.status(503).json({ error: 'Checkout deshabilitado: configure el Access Token de producción de Mercado Pago' })
    await ensureSchema()
    const orderId = id()
    let amount = 0
    let requestId: string | null = null
    let itemsJson: string | null = null
    let buyOrder = ''
    let sessionId = ''
    let checkoutLines: Array<{ title: string; quantity: number; unit_price: number; currency_id: string }> = []
    if (type === 'reparacion') {
      requestId = String(req.body?.solicitudId || '')
      const conn = await db().getConnection()
      try {
        await conn.beginTransaction()
        const [rows] = await conn.execute<any[]>('SELECT total_price,status FROM service_requests WHERE id=? AND client_id=? FOR UPDATE', [requestId, req.user!.openId])
        if (!rows.length || rows[0].status !== 'aceptada') { await conn.rollback(); return res.status(409).json({ error: 'La reparación no está lista para pago' }) }
        const [existingOrders] = await conn.execute<any[]>(`SELECT id,status,created_at FROM payment_orders WHERE request_id=? AND kind='reparacion' AND status IN ('pending','authorized','review_required') ORDER BY created_at DESC FOR UPDATE`, [requestId])
        if (existingOrders.some((order) => ['authorized', 'review_required'].includes(order.status))) { await conn.rollback(); return res.status(409).json({ error: 'Esta reparación ya tiene un pago confirmado o en revisión' }) }
        const pending = existingOrders.filter((order) => order.status === 'pending')
        if (pending.some((order) => now() - Number(order.created_at) < 15 * 60 * 1000)) { await conn.rollback(); return res.status(409).json({ error: 'Ya existe un pago en curso para esta reparación' }) }
        if (pending.length) await conn.execute(`UPDATE payment_orders SET status='failed' WHERE request_id=? AND kind='reparacion' AND status='pending'`, [requestId])
        amount = Number(rows[0].total_price)
        if (!Number.isSafeInteger(amount) || amount < 50 || amount > 50_000_000) { await conn.rollback(); return res.status(400).json({ error: 'Monto CLP no válido' }) }
        checkoutLines = [{ title: 'Servicio técnico de calefón', quantity: 1, unit_price: amount, currency_id: 'CLP' }]
        buyOrder = `DSC${Date.now().toString(36)}${randomBytes(4).toString('hex')}`.slice(0, 26)
        sessionId = randomBytes(16).toString('hex')
        await conn.execute('INSERT INTO payment_orders (id,user_id,request_id,kind,buy_order,session_id,return_origin,items_json,amount,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [orderId, req.user!.openId, requestId, type, buyOrder, sessionId, origin, null, amount, 'pending', now()])
        await conn.commit()
      } catch (error) { await conn.rollback(); throw error } finally { conn.release() }
    } else {
      const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 30) : []
      const ids = [...new Set(items.map((it: any) => String(it.id || '')).filter(Boolean))]
      if (!ids.length) return res.status(400).json({ error: 'Carrito vacío' })
      const conn = await db().getConnection()
      try {
        await conn.beginTransaction()
        const cutoff = now() - 15 * 60 * 1000
        const [stale] = await conn.execute<any[]>(`SELECT id,items_json FROM payment_orders WHERE kind='tienda' AND status='pending' AND stock_reserved=true AND created_at<? FOR UPDATE`, [cutoff])
        for (const order of stale) { await restoreReservedStock(conn, order.items_json); await conn.execute("UPDATE payment_orders SET status='failed',stock_reserved=false WHERE id=?", [order.id]) }
        const [productRows] = await conn.query<any[]>(`SELECT id,name,price,stock FROM products WHERE active=true AND id IN (${ids.map(() => '?').join(',')}) FOR UPDATE`, ids)
        let normalized: ReturnType<typeof normalizeStoreOrder>
        try { normalized = normalizeStoreOrder(items.map((it: any) => ({ id: String(it.id || ''), cantidad: Number(it.cantidad) })), productRows) }
        catch (error) { await conn.rollback(); const message = error instanceof Error ? error.message : 'Pedido no válido'; return res.status(message.includes('Stock insuficiente') ? 409 : 400).json({ error: message }) }
        for (const [productId, quantity] of normalized.quantities) await conn.execute('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?', [quantity, productId, quantity])
        amount = normalized.amount; itemsJson = JSON.stringify(normalized.lines)
        checkoutLines = normalized.lines.map((line) => ({ title: line.nombre, quantity: line.cantidad, unit_price: line.precio, currency_id: 'CLP' }))
        buyOrder = `DSC${Date.now().toString(36)}${randomBytes(4).toString('hex')}`.slice(0, 26)
        sessionId = randomBytes(16).toString('hex')
        await conn.execute('INSERT INTO payment_orders (id,user_id,request_id,kind,buy_order,session_id,return_origin,items_json,amount,status,stock_reserved,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,true,?)', [orderId, req.user!.openId, null, type, buyOrder, sessionId, origin, itemsJson, amount, 'pending', now()])
        await conn.commit()
      } catch (error) { await conn.rollback(); throw error } finally { conn.release() }
    }
    try {
      const returnUrl = `${origin}/api/mercadopago/return?order_id=${encodeURIComponent(orderId)}`
      const preferenceBody = {
        items: checkoutLines,
        ...(req.user!.email ? { payer: { email: req.user!.email } } : {}),
        external_reference: orderId,
        back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl },
        auto_return: 'approved',
        notification_url: `${origin}/api/mercadopago/webhook`,
        expires: true,
        expiration_date_to: new Date(now() + 15 * 60 * 1000).toISOString(),
        payment_methods: { excluded_payment_types: [{ id: 'ticket' }] },
      }
      const preference = await mercadoPagoRequest<{ id?: string; init_point?: string }>('/checkout/preferences', accessToken, {
        method: 'POST', headers: { 'X-Idempotency-Key': orderId }, body: JSON.stringify(preferenceBody),
      })
      const checkoutUrl = trustedMercadoPagoLink(preference.init_point)
      if (!preference.id || !checkoutUrl) throw new Error('Mercado Pago no devolvió una preferencia válida')
      await db().execute('UPDATE payment_orders SET mp_preference_id=?,mp_status=? WHERE id=?', [preference.id, 'preference_created', orderId])
      return res.json({ url: checkoutUrl, preferenceId: preference.id })
    } catch (error) {
      const conn = await db().getConnection()
      try {
        await conn.beginTransaction()
        const [orders] = await conn.execute<any[]>('SELECT * FROM payment_orders WHERE id=? FOR UPDATE', [orderId])
        if (orders[0]?.stock_reserved) await restoreReservedStock(conn, orders[0].items_json)
        await conn.execute("UPDATE payment_orders SET status='failed',stock_reserved=false WHERE id=? AND status='pending'", [orderId])
        await conn.commit()
      } catch (rollbackError) { await conn.rollback(); throw rollbackError } finally { conn.release() }
      const message = error instanceof Error ? error.message : 'unknown error'
      console.error('Mercado Pago preference creation failed:', message)
      await logAppError('/api/payments/checkout', 'Dueño · cobros y conciliación', message)
      return res.status(502).json({ error: 'Mercado Pago no pudo iniciar el pago' })
    }
  })

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta API no encontrada' }))
  app.use(async (error: unknown, req: Request, res: Response, _next: NextFunction) => {
    const message = error instanceof Error ? error.message : 'unknown error'
    const financial = req.path.startsWith('/api/payments') || req.path.startsWith('/api/mercadopago')
    const responsibility = financial ? 'Dueño · cobros y conciliación' : 'Desarrollador · plataforma y accesos'
    console.error('API request failed:', req.path, message)
    await logAppError(req.path, responsibility, message)
    return res.status(500).json({ error: 'No se pudo completar la operación' })
  })
  return app
}
