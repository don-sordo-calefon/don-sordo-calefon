import express, { type Request, type Response, type NextFunction } from 'express'
import { randomBytes, randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { db, ensureSchema, getPricing } from './db'
import { expiresAtFrom, inspectSilentVideo, MIN_CLIENT_VIDEO_SECONDS } from './video-validation'
import { normalizeStoreOrder } from './store-rules'
import { internalMercadoPagoStatus, matchesMercadoPagoOrder, trustedMercadoPagoLink, verifyMercadoPagoSignature, type MercadoPagoPayment } from './mercadopago-rules'
import { parseCommissionPercent, parseReservePercent, splitApprovedAmount } from './finance-rules'
import { supabaseForAdmin, supabaseForUser } from './supabase'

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
    .select('id,email,name,role,role_selected')
    .eq('id', authUser.id)
    .maybeSingle()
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
  return {
    openId: authUser.id,
    email,
    name: String(profile.name || authUser.user_metadata?.full_name || authUser.email || 'Cliente'),
    role,
    roleSelected: Boolean(profile.role_selected),
  } satisfies AppUser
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
async function storedVideoDuration(objectKey: string, expectedBytes: number) {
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
    return await inspectSilentVideo(file)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
function mapRequest(row: any) {
  return {
    id: row.id, clienteId: row.client_id, clienteNombre: row.client_name, creadaEn: Number(row.created_at),
    rutCliente: row.client_rut || '', domicilioCliente: row.client_address || '', banos: row.bathrooms === null ? null : Number(row.bathrooms), llavesAguaCaliente: row.hot_water_taps === null ? null : Number(row.hot_water_taps),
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
  } catch { /* Un JSON histórico inválido no se interpreta como inventario confiable. */ }
}

async function mercadoPagoRequest<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`https://api.mercadopago.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...(init?.headers || {}),
    },
  })
  const result = await response.json().catch(() => ({})) as T & { message?: string; error?: string }
  if (!response.ok) throw new Error(`Mercado Pago respondió HTTP ${response.status}: ${result.message || result.error || 'error'}`)
  return result
}

async function fetchMercadoPagoPayment(paymentId: string, token: string) {
  return mercadoPagoRequest<MercadoPagoPayment & { transaction_details?: { external_resource_url?: string | null } }>(
    `/v1/payments/${encodeURIComponent(paymentId)}`,
    token,
  )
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
      await conn.rollback()
      console.error('Mercado Pago payment does not match a local CLP order', paymentId)
      return false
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
      // Rejected or in-process attempts may be retried within an unexpired Checkout Pro preference.
      await conn.execute('UPDATE payment_orders SET mp_payment_id=?,mp_status=?,mp_receipt_url=? WHERE id=? AND status=?', [paymentId, providerStatus, receiptUrl, orderId, 'pending'])
    }
    await conn.commit()
    return true
  } catch (error) {
    await conn.rollback()
    throw error
  } finally { conn.release() }
}

async function getProfile(openId: string, token: string) {
  const { data, error } = await supabaseForUser(token).from('profiles')
    .select('rut,name,address,bathrooms,hot_water_taps').eq('id', openId).maybeSingle()
  if (error) throw error
  return data ? {
    rut: data.rut || '', nombres: data.name || '', domicilio: data.address || '',
    banos: data.bathrooms === null ? '' : Number(data.bathrooms),
    llavesAguaCaliente: data.hot_water_taps === null ? '' : Number(data.hot_water_taps),
  } : null
}

function monthRange(value: unknown) {
  const month = typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
    ? value
    : new Date().toISOString().slice(0, 7)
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
      const reconciled = await applyMercadoPagoPayment(payment)
      if (!reconciled) return res.sendStatus(200)
      return res.sendStatus(200)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error'
      console.error('Mercado Pago webhook processing failed:', message)
      await logAppError('/api/mercadopago/webhook', 'Dueño · cobros y conciliación', message)
      return res.status(500).json({ error: 'No se pudo conciliar el pago' })
    }
  })

  app.get('/api/profile', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    return res.json(await getProfile(req.user!.openId, req.supabaseToken!))
  })
  app.put('/api/profile', requireUser, async (req: AuthedRequest, res) => {
    await ensureSchema()
    if (req.user!.role !== 'cliente') return res.status(403).json({ error: 'El perfil de cliente no aplica a esta cuenta' })
    const rut = String(req.body?.rut || '').trim().toUpperCase()
    const nombres = String(req.body?.nombres || '').trim().replace(/\s+/g, ' ').slice(0, 191)
    const domicilio = String(req.body?.domicilio || '').trim().slice(0, 500)
    const banos = Math.floor(Number(req.body?.banos))
    const llaves = Math.floor(Number(req.body?.llavesAguaCaliente))
    if (!rutValido(rut)) return res.status(400).json({ error: 'Revisa el RUT ingresado' })
    if (nombres.length < 3 || domicilio.length < 5) return res.status(400).json({ error: 'Completa nombres y domicilio' })
    if (![banos, llaves].every((n) => Number.isSafeInteger(n) && n >= 0 && n <= 30)) return res.status(400).json({ error: 'Indica cantidades válidas de baños y llaves' })
    const rutSinSeparadores = rut.replace(/[.\s-]/g, '')
    const rutLimpio = `${rutSinSeparadores.slice(0, -1)}-${rutSinSeparadores.slice(-1)}`
    const { error } = await supabaseForUser(req.supabaseToken!).from('profiles').update({ name: nombres, rut: rutLimpio, address: domicilio, bathrooms: banos, hot_water_taps: llaves, updated_at: new Date().toISOString() }).eq('id', req.user!.openId)
    if (err
